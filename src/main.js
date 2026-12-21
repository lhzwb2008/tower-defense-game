// App bootstrap: boot sequence, menu (with a bot-played demo level behind it), level flow, settings, fullscreen,
// and the platform hooks (gameplay events, ad breaks) that portal builds plug into via ./platform.js.
import { Gfx, detectQuality, QUALITY, isMobile } from './gfx/renderer.js';
import { CameraRig } from './gfx/camera.js';
import { U } from './gfx/materials.js';
import { THEMES } from './gfx/themes.js';
import { renderPortraits } from './gfx/portraits.js';
import { AudioSys } from './audio/audio.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import { Save } from './save.js';
import { Cloud } from './cloud.js';
import { Game } from './game.js';
import { LEVELS, levelById } from './core/levels.js';
import { applyDifficulty, DIFFS } from './core/difficulty.js';
import { modelViewer } from './viewer.js';
import { dailyLevel, localDay } from './core/daily.js';
import { hasProgress } from './core/progress.js';
import { platform } from './platform.js';
import { t, setLang, pickLang } from './i18n.js';
import { season, dress } from './season.js';

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
const query = new URLSearchParams(location.search);
// developer switches (?level=, ?bot=, ?view=models ...) only exist in the self-hosted build; ?lang= works everywhere
const params = { get: (k) => (platform.features.debugParams || k === 'lang' ? query.get(k) : null) };
const bootMsg = document.getElementById('boot-msg'), bootFill = document.getElementById('boot-fill');
const step = async (msg, p) => {
  if (bootMsg) bootMsg.textContent = msg;
  if (bootFill) bootFill.style.width = Math.round(p * 100) + '%';
  try { platform.loadingProgress?.(Math.round(p * 100)); } catch { /* a portal's progress report never blocks boot */ }
  await new Promise((r) => setTimeout(r, 0));
};
function fatal(msg) {
  console.error('[game] fatal', msg);
  let el = document.getElementById('fatal');
  if (!el) { el = document.createElement('div'); el.id = 'fatal'; document.getElementById('app').append(el); }
  el.textContent = t('boot.fail') + msg;
}

class App {
  async boot() {
    this.platform = platform;
    const bootText = () => {
      const logo = document.querySelectorAll('.boot-logo span');
      if (logo.length === 2) { logo[0].textContent = t('logo.1'); logo[1].textContent = t('logo.2'); }
      if (bootMsg) bootMsg.textContent = t('boot.0');
    };
    // URL or the browser while the SDK answers. Init runs before Save: Playgama has to install its
    // storage first, and a portal locale is only known after init.
    setLang(pickLang({ url: params.get('lang') }));
    bootText();
    // a platform SDK that never answers must not keep the game from starting
    const pinfo = (await Promise.race([platform.init().catch(() => null), new Promise((r) => setTimeout(r, 6000))])) || {};
    this.save = new Save();
    this.season = season(params.get('season'));
    const s = this.save.settings;
    setLang(pickLang({ url: params.get('lang'), saved: s.lang, platform: pinfo.lang }));
    bootText();
    if (!platform.features.fullscreen) document.documentElement.classList.add('no-fs');
    this.portalDevice = pinfo.device || '';
    this.cloud = new Cloud(this.save, platform.features.cloud);
    await step(t('boot.1'), 0.1);
    this.autoQuality = (params.get('q') || s.quality) === 'auto';
    const qn = params.get('q') && params.get('q') !== 'auto' ? params.get('q') : s.quality === 'auto' ? detectQuality() : s.quality;
    this.gfx = new Gfx(document.getElementById('view'), QUALITY[qn] ? qn : 'medium');
    this.rig = new CameraRig();
    this.audio = new AudioSys();
    this.audio.setVolume(s.music, s.sfx);
    this.applyMute();
    this.audio.ensure();
    const audioDone = this.audio.generate((p) => { this.audioP = p; });
    await step(t('boot.2'), 0.3);
    const ui = (this.ui = new UI(document.getElementById('ui'), this));
    ui.portraits = renderPortraits(this.gfx.renderer);
    // logged in: upload anything made offline and pick up progress from other devices
    this.cloud.onState = (st) => ui.syncState(st);
    this.cloud.onRemote = () => ui.refreshMenu(this.save);
    const synced = this.cloud.start();
    await step(t('boot.3'), 0.55);
    this.input = new Input(document.getElementById('view'), ui.stick);
    this.input.onAny = () => this.audio.unlock();
    this.input.onTap = (x, y) => this.game?.tap(x, y);
    window.addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
    // a portal that knows the device (CrazyGames) keeps keyboard hints on touchscreen laptops
    const device = this.portalDevice;
    if (device === 'mobile' || device === 'tablet') document.documentElement.classList.add('is-touch');
    else if (device !== 'desktop') {
      window.addEventListener('touchstart', () => document.documentElement.classList.add('is-touch'), { capture: true, passive: true, once: true });
      if (isMobile()) document.documentElement.classList.add('is-touch');
    }
    // Space or Enter starts the next wave; right after a wave is cleared that also pays the biggest early bonus
    const call = () => this.game && this.game.state === 'play' && !this.paused && this.callWave();
    this.input.bind('Space', call);
    this.input.bind('Enter', call);
    this.input.bind('NumpadEnter', call);
    // 1 / 2 / 3 use the item in that slot
    for (let i = 0; i < 3; i++) for (const k of ['Digit' + (i + 1), 'Numpad' + (i + 1)]) this.input.bind(k, () => this.game && this.game.state === 'play' && !this.paused && this.useItem(i));
    this.input.bind('KeyE', () => this.game && this.game.state === 'play' && !this.paused && this.shopNow()); // buy in the shop
    this.input.bind('KeyX', () => this.game && this.game.state === 'play' && !this.paused && this.demolishNow()); // demolish (press twice)
    this.input.bind('KeyP', () => this.togglePause());
    this.input.bind('Escape', () => this.togglePause());
    this.input.bind('KeyF', () => this.game && !this.paused && this.toggleSpeed());
    this.input.bind('KeyM', () => this.toggleMute());
    // gameplayStart waits for the player's first input in a level (see trackPlay)
    const saw = () => { this.sawInput = true; };
    window.addEventListener('pointerdown', saw, { capture: true });
    window.addEventListener('keydown', saw, { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (platform.features.pauseOnHide === false) return; // CrazyGames already stops the page when it loses focus
      if (document.hidden && this.game && !this.game.over && !this.paused) this.pause();
    });
    window.addEventListener('resize', () => this.gfx.resize());
    const fsChange = () => this.ui.fullscreenState(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', fsChange);
    document.addEventListener('webkitfullscreenchange', fsChange);
    await step(t('boot.4'), 0.75);
    if (params.get('waitAudio')) await audioDone;
    // usually done by now; waiting a little lets the menu open with progress from other devices
    await Promise.race([synced, new Promise((r) => setTimeout(r, 1500))]);
    if (params.get('view') === 'models') { this.viewer = modelViewer(this.gfx, this.rig); }
    else if (params.get('level')) this.startLevel(+params.get('level'));
    else if (platform.features.quickStart && !hasProgress(this.save.d) && !this.save.runFor()) this.startLevel(1); // first visit: straight into play
    else this.menu();
    await step(t('boot.5'), 1);
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    setTimeout(() => document.getElementById('boot').classList.add('done'), 120);
    window.__ready = true;
    window.__app = this;
    platform.loadingFinished();
  }

  // ---------------------------------------------------------------- flow
  clearGame() {
    if (this.game) { this.game.dispose(); this.game = null; }
    this.paused = false;
    this.ui.hudShow(false);
    this.gfx.grade.uHurt.value = 0;
  }
  menu() {
    this.clearGame();
    const k = Math.min(LEVELS.length, Math.max(1, this.save.d.unlocked)) - 1;
    const L = dress(LEVELS[k], this.season);
    this.game = new Game(this, L, { demo: true });
    this.applyGrade(L.theme);
    this.input.enabled = false;
    this.ui.menu(this.save);
    this.audio.music(this.season === 'xmas' ? 'xmasCalm' : 'calm');
  }
  startLevel(id, diff, options = {}) {
    const L0 = dress(levelById(id), this.season);
    if (!L0) return this.menu();
    diff = DIFFS[diff] ? diff : DIFFS[params.get('diff')] ? params.get('diff') : this.save.diff;
    const L = options.daily ? dailyLevel(options.daily.day) : applyDifficulty(L0, diff);
    if (!L.special && !options.checkpoint && this.save.dailyBest(localDay())) L.gold += 20;
    this.ui.hide();
    this.clearGame();
    this.sawInput = false;
    this.input.enabled = false;
    this.input.reset();
    this.applyGrade(L.theme);
    this.game = new Game(this, L, { ...options, bot: params.get('bot') ? (params.get('bot') === 'casual' ? 'casual' : 'good') : null });
    this.levelId = id;
    this.levelDiff = diff;
    if (params.get('speed')) this.game.speed = +params.get('speed');
    if (params.get('cam')) this.game.camLock = params.get('cam').split(',').map(Number);
    if (params.get('zoom')) this.rig.zoom = +params.get('zoom');
    if (params.get('skipIntro')) { this.game.closeIntro && this.game.closeIntro(); this.game.closeIntro = null; this.game.endIntro(); }
  }
  // start a level the player asked for (menu, level select, next / retry). Portals may show an ad first.
  play(id, diff, options = {}) {
    if (this.inBreak) return;
    if (!platform.features.ads || !this.hadPlay) { this.startLevel(id, diff, options); return; }
    this.adBreak().then(() => { if (!this.inBreak) this.startLevel(id, diff, options); });
  }
  playDaily(daily) { this.play(daily.level, 'easy', { daily }); }
  continueRun(cp) {
    if (cp) this.play(cp.id, cp.diff, { checkpoint: cp });
  }
  restart() {
    if (this.game?.L.daily) return this.playDaily(this.game.L.daily);
    this.play(this.levelId || this.game?.L.id || 1, this.levelDiff);
  }
  quit() { this.menu(); }
  callWave() { if (this.game && !this.game.demo) this.game.callWave(); }
  toggleSpeed() { if (this.game && !this.game.demo) this.game.toggleSpeed(); }
  useItem(i) { if (this.game && !this.game.demo && !this.paused) this.game.useItem(i); }
  shopNow() { if (this.game && !this.game.demo && !this.paused) this.game.shopNow(); }
  demolishNow() { if (this.game && !this.game.demo && !this.paused) this.game.demolishNow(); }
  pause() {
    if (this.inBreak || !this.game || this.game.demo || this.game.over || this.game.state !== 'play') return;
    this.paused = this.game.paused = true;
    this.input.enabled = false;
    this.input.reset();
    this.ui.pause(this.save);
  }
  resume() {
    if (!this.game || this.inBreak) return;
    const go = () => {
      if (!this.game || !this.paused) return;
      this.paused = this.game.paused = false;
      this.input.enabled = true;
    };
    this.ui.hide();
    if (this.hadPlay && platform.features.ads && platform.features.adOnResume !== false) this.adBreak().then(go); else go();
  }
  togglePause() { if (this.inBreak) return; if (this.paused) this.resume(); else this.pause(); }

  // ---------------------------------------------------------------- platform: gameplay events, ad breaks
  // Called every frame: tells the platform when real play starts and stops. Playing = a level (not the menu demo)
  // in progress, not paused, not over, no ad showing, page visible, and the player has touched a key or the
  // screen since the level started. Only changes are reported, so start/stop never repeat.
  trackPlay() {
    const g = this.game;
    const on = !!(g && !g.demo && !g.waiting && g.state === 'play' && !this.paused && !g.over && !this.inBreak && this.sawInput
      && (platform.features.pauseOnHide === false || !document.hidden));
    if (on === !!this.playing) return;
    this.playing = on;
    if (on) { this.hadPlay = true; platform.gameplayStart(); } else platform.gameplayStop();
  }
  // a natural break: the platform may show an ad. Audio is muted and input frozen while it runs.
  async adBreak() {
    if (this.inBreak) return;
    this.inBreak = true;
    document.documentElement.classList.add('in-ad');
    const wasPaused = !!this.paused;
    this.paused = true;
    if (this.game) this.game.paused = true;
    this.trackPlay();
    const inputWas = this.input.enabled;
    this.input.enabled = false;
    this.input.reset();
    try {
      // onAd runs only once an ad actually starts; a miss (cooldown, Basic Launch) must not mute
      await platform.commercialBreak(() => { this.adMuted = true; this.applyMute(); });
    } catch { /* an ad error never blocks the game */ } finally {
      this.adMuted = false;
      this.applyMute();
      this.paused = wasPaused;
      if (this.game) this.game.paused = wasPaused;
      this.inBreak = false;
      this.input.enabled = inputWas;
      document.documentElement.classList.remove('in-ad');
    }
  }

  // ---------------------------------------------------------------- language / mute
  setLanguage(l) {
    this.save.settings.lang = l;
    this.save.write();
    setLang(l);
    this.ui.relabel();
  }
  get muted() { return !!this.save.settings.muted; }
  // the in-game button, or the portal forcing silence (that one cannot be undone from the game)
  soundOff() { return this.muted || !!platform.forcedMute?.(); }
  toggleMute() {
    if (this.inBreak) return;
    if (platform.forcedMute?.()) { this.applyMute(); this.ui.muteState(true); return; }
    this.save.settings.muted = !this.muted;
    this.save.write();
    this.applyMute();
    this.audio.unlock();
    this.ui.muteState(this.soundOff());
  }
  applyMute() {
    if (!this.audio) return;
    this.audio.muted = this.soundOff() || !!this.adMuted;
    this.audio.applyVolume();
  }
  sound(name, o) { this.audio.play(name, o); }

  applyGrade(theme) {
    const T = THEMES[theme] || THEMES.meadow;
    const g = this.gfx.grade;
    g.uExposure.value = 0.9 * (T.exposure || 1);
    g.uBloom.value = T.bloom ?? 0.45;
  }

  // ---------------------------------------------------------------- settings / fullscreen
  applySettings(k) {
    const s = this.save.settings;
    if (k === 'music' || k === 'sfx') this.audio.setVolume(s.music, s.sfx);
    if (k === 'quality') {
      this.autoQuality = s.quality === 'auto';
      const qn = this.autoQuality ? detectQuality() : s.quality;
      this.gfx.setQuality(qn);
      if (this.game && this.game.world) {
        const sun = this.game.world.sun;
        sun.shadow.mapSize.set(this.gfx.q.shadow, this.gfx.q.shadow);
        sun.shadow.map?.dispose(); sun.shadow.map = null;
        this.game.world.q = this.gfx.q;
      }
    }
  }
  qualityLabel() { return (this.autoQuality ? t('set.auto') : '') + t('q.' + this.gfx.q.name); }
  resInfo() { const g = this.gfx; return `${Math.round(g.cssW * g.dpr * g.scale)}×${Math.round(g.cssH * g.dpr * g.scale)}`; }
  fullscreenSupported() { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && document.fullscreenEnabled !== false; }
  fullscreen() {
    const d = document.documentElement;
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (cur) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      if (!this.fullscreenSupported()) { this.ui.toast(t('fs.unsupported'), 'warn'); return; }
      const p = (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' });
      const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch { /* ignore */ } };
      if (p && p.then) p.then(lock).catch(() => this.ui.toast(t('fs.failed'), 'warn')); else lock();
    } catch { this.ui.toast(t('fs.failed'), 'warn'); }
  }

  // ---------------------------------------------------------------- loop
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) dt = 1 / 60;
    if (dt > 0.1) dt = 0.1;
    const g = this.gfx;
    g.resize();
    this.rig.setAspect(g.cssW / g.cssH);
    U.time.value += this.paused ? 0 : dt;
    try {
      if (this.viewer) { this.viewer.update(dt); g.render(this.viewer.scene, this.rig.cam, dt); }
      else if (this.game) {
        this.game.update(dt);
        if (this.game.demo && this.game.sim.result) { const L = this.game.L; this.game.dispose(); this.game = new Game(this, L, { demo: true }); }
        g.render(this.game.world.scene, this.rig.cam, dt);
      }
    } catch (e) {
      if (!this._errShown) { this._errShown = true; fatal(e && e.message ? e.message : String(e)); }
      console.error(e);
    }
    g.track(dt * 1000);
    this.autoTier(dt);
    this.trackPlay();
    if (this.ui.screen?.refreshDay && !(window.__frames % 40) && this.ui.screen.day !== localDay()) this.ui.screen.refreshDay();
    window.__frames = (window.__frames || 0) + 1;
  }

  // drop a quality tier if frames stay slow even at minimum render scale
  autoTier(dt) {
    if (!this.autoQuality) return;
    const g = this.gfx;
    this.slow = (this.slow || 0) + (dt > 0.034 && g.scale <= g.q.minScale + 0.01 ? dt : -dt * 0.5);
    this.slow = Math.max(0, this.slow);
    if (this.slow > 4) {
      this.slow = 0;
      const order = ['high', 'medium', 'low'];
      const i = order.indexOf(g.q.name);
      if (i >= 0 && i < order.length - 1) { g.setQuality(order[i + 1]); if (this.game) { const sun = this.game.world.sun; sun.shadow.mapSize.set(g.q.shadow, g.q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; } }
    }
  }
}

new App().boot().catch((e) => { fatal(e && e.message ? e.message : String(e)); console.error(e); });
