// App bootstrap: boot sequence, menu (with a bot-played demo level behind it), level flow, settings, fullscreen.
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
import { LEVELS } from './core/levels.js';
import { applyDifficulty, DIFFS } from './core/difficulty.js';
import { modelViewer } from './viewer.js';

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
const params = new URLSearchParams(location.search);
const bootMsg = document.getElementById('boot-msg'), bootFill = document.getElementById('boot-fill');
const step = async (msg, p) => { if (bootMsg) bootMsg.textContent = msg; if (bootFill) bootFill.style.width = Math.round(p * 100) + '%'; await new Promise((r) => setTimeout(r, 0)); };
function fatal(msg) {
  console.error('[game] fatal', msg);
  let el = document.getElementById('fatal');
  if (!el) { el = document.createElement('div'); el.id = 'fatal'; document.getElementById('app').append(el); }
  el.textContent = '启动失败：' + msg;
}

class App {
  async boot() {
    this.save = new Save();
    this.cloud = new Cloud(this.save);
    const s = this.save.settings;
    await step('正在点亮画布…', 0.1);
    this.autoQuality = (params.get('q') || s.quality) === 'auto';
    const qn = params.get('q') && params.get('q') !== 'auto' ? params.get('q') : s.quality === 'auto' ? detectQuality() : s.quality;
    this.gfx = new Gfx(document.getElementById('view'), QUALITY[qn] ? qn : 'medium');
    this.rig = new CameraRig();
    this.audio = new AudioSys();
    this.audio.setVolume(s.music, s.sfx);
    this.audio.ensure();
    const audioDone = this.audio.generate((p) => { this.audioP = p; });
    await step('正在雕刻小匠和他的敌人…', 0.3);
    const ui = (this.ui = new UI(document.getElementById('ui'), this));
    ui.portraits = renderPortraits(this.gfx.renderer);
    // logged in: upload anything made offline and pick up progress from other devices
    this.cloud.onState = (st) => ui.syncState(st);
    this.cloud.onRemote = () => ui.refreshMenu(this.save);
    const synced = this.cloud.start();
    await step('正在搭建浮空岛…', 0.55);
    this.input = new Input(document.getElementById('view'), ui.stick);
    this.input.onAny = () => this.audio.unlock();
    window.addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
    window.addEventListener('touchstart', () => document.documentElement.classList.add('is-touch'), { capture: true, passive: true, once: true });
    if (isMobile()) document.documentElement.classList.add('is-touch');
    this.input.bind('Space', () => this.game && this.game.state === 'play' && !this.paused && this.callWave());
    this.input.bind('KeyP', () => this.togglePause());
    this.input.bind('Escape', () => this.togglePause());
    this.input.bind('KeyF', () => this.game && !this.paused && this.toggleSpeed());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.game && !this.game.over && !this.paused) this.pause(); });
    window.addEventListener('resize', () => this.gfx.resize());
    const fsChange = () => this.ui.fullscreenState(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', fsChange);
    document.addEventListener('webkitfullscreenchange', fsChange);
    await step('正在调制音效…', 0.75);
    if (params.get('waitAudio')) await audioDone;
    // usually done by now; waiting a little lets the menu open with progress from other devices
    await Promise.race([synced, new Promise((r) => setTimeout(r, 1500))]);
    if (params.get('view') === 'models') { this.viewer = modelViewer(this.gfx, this.rig); }
    else if (params.get('level')) this.startLevel(+params.get('level'));
    else this.menu();
    await step('准备就绪', 1);
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    setTimeout(() => document.getElementById('boot').classList.add('done'), 120);
    window.__ready = true;
    window.__app = this;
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
    this.game = new Game(this, LEVELS[k], { demo: true });
    this.applyGrade(LEVELS[k].theme);
    this.input.enabled = false;
    this.ui.menu(this.save);
    this.audio.music('calm');
  }
  startLevel(id, diff) {
    const L0 = LEVELS[id - 1];
    if (!L0) return this.menu();
    diff = DIFFS[diff] ? diff : DIFFS[params.get('diff')] ? params.get('diff') : this.save.diff;
    const L = applyDifficulty(L0, diff);
    this.ui.hide();
    this.clearGame();
    this.input.enabled = false;
    this.input.release();
    this.applyGrade(L.theme);
    this.game = new Game(this, L, { bot: params.get('bot') ? (params.get('bot') === 'casual' ? 'casual' : 'good') : null });
    this.levelId = id;
    this.levelDiff = diff;
    if (params.get('speed')) this.game.speed = +params.get('speed');
    if (params.get('cam')) this.game.camLock = params.get('cam').split(',').map(Number);
    if (params.get('zoom')) this.rig.zoom = +params.get('zoom');
    if (params.get('skipIntro')) { this.game.closeIntro && this.game.closeIntro(); this.game.closeIntro = null; this.game.endIntro(); }
  }
  restart() { this.startLevel(this.levelId || this.game?.L.id || 1, this.levelDiff); }
  quit() { this.menu(); }
  callWave() { if (this.game && !this.game.demo) this.game.callWave(); }
  toggleSpeed() { if (this.game && !this.game.demo) this.game.toggleSpeed(); }
  pause() {
    if (!this.game || this.game.demo || this.game.over || this.game.state !== 'play') return;
    this.paused = this.game.paused = true;
    this.input.enabled = false;
    this.input.release();
    this.ui.pause(this.save);
  }
  resume() {
    if (!this.game) return;
    this.paused = this.game.paused = false;
    this.input.enabled = true;
    this.ui.hide();
  }
  togglePause() { if (this.paused) this.resume(); else this.pause(); }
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
  qualityLabel() { return (this.autoQuality ? '自动 · ' : '') + this.gfx.q.label; }
  resInfo() { const g = this.gfx; return `${Math.round(g.cssW * g.dpr * g.scale)}×${Math.round(g.cssH * g.dpr * g.scale)}`; }
  fullscreenSupported() { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && document.fullscreenEnabled !== false; }
  fullscreen() {
    const d = document.documentElement;
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (cur) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      if (!this.fullscreenSupported()) { this.ui.toast('此浏览器不支持全屏。iPhone 请用 Safari「分享 → 添加到主屏幕」', 'warn'); return; }
      const p = (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' });
      const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch { /* ignore */ } };
      if (p && p.then) p.then(lock).catch(() => this.ui.toast('无法进入全屏', 'warn')); else lock();
    } catch { this.ui.toast('无法进入全屏', 'warn'); }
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
