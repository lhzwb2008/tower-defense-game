// One level in play: fixed-step simulation + presentation (views, effects, sound, HUD, camera, tutorial).
import { mark } from './milestones.js';
import * as THREE from 'three';
import { Sim, DT } from './core/sim.js';
import { buildLayout } from './core/layout.js';
import { TOWERS, ENEMIES, AFFIXES, BUFFS, ITEMS, REPAIR_DWELL, DEMOLISH } from './core/defs.js';
import { LEVELS } from './core/levels.js';
import { DIFFS, nextChallenge } from './core/difficulty.js';
import { World } from './gfx/world.js';
import { FX } from './gfx/fx.js';
import { EndingScene, ENDING } from './gfx/ending.js';
import { EnemyLayer, HealthBars, CoinLayer, ProjectileLayer, AuraLayer, ChestLayer, HeroView, TowerViews, RangeRing } from './gfx/layers.js';
import { U } from './gfx/materials.js';
import { levelNews } from './ui/ui.js';
import { checkpoint, restore } from './core/checkpoint.js';
import { WalkTo } from './core/walk.js';
import { Bot } from './core/bot.js';
import { t, joinList, foeName, foeKey, foeLabel, foeDesc, setSkin } from './i18n.js';

const NOOP = () => {};
const NULL_UI = new Proxy({}, { get: () => NOOP });
const NULL_AUDIO = { play: NOOP, music: NOOP };

const ENEMY_COLOR = { slime: '#7cf06a', goblin: '#9ad05a', beetle: '#e8574a', wolf: '#b4b8c0', knight: '#d8e0ea', bat: '#a07ad0', shaman: '#6dff7a', warden: '#7aa8ff', splitter: '#c792ff', ogre: '#a6b86c', golem: '#c8b8a0', dragon: '#ff4ad8', bomber: '#ff8a3a',
  hopper: '#f3ebe0', mole: '#8a6448', crow: '#3a3c4a', yeti: '#eef4fb', sprite: '#ff8a3a', mummy: '#d8cba8', hawk: '#8a9ac0', boulder: '#b88a66',
  wraith: '#d8e0ea', toad: '#7ac85a', snake: '#4aa86a', imp: '#ffa020', assassin: '#8a5ac8', skeleton: '#eee8d8',
  slimeQueen: '#ff9af0', goblinChief: '#6aa848', beetleQueen: '#3a9a6a', scarecrow: '#e8c860', alphaWolf: '#e8ecf2', frostGiant: '#b0d8ff',
  general: '#c8d0dc', ram: '#8a5a32', sorcerer: '#ffd23a', harpy: '#b88ac8', eagle: '#7ae0ff', twoHead: '#a6b86c', twin: '#d8805a',
  bigToad: '#6aa84a', hydra: '#3faa82', lavaGiant: '#ff6a1a', lavaLord: '#ff8a2a', deathKnight: '#b06aff',
  gingerbread: '#d8843a', elf: '#3ac85a', snowfoe: '#ffffff', snowball: '#ffffff', reindeer: '#a87a4a', gift: '#ff3a4a', nutcracker: '#ff4a4a', krampus: '#ffd03a' };
const _v = new THREE.Vector3();
const CIRCLES_NEAR = 7; // tower-choice circles show around spots this close to Tinker
const TUT_FIRST_WAVE = 1.5; // time to see the new tower before its first wave

export class Game {
  constructor(app, L, opts = {}) {
    this.app = app;
    this.L = L;
    this.demo = !!opts.demo;
    this.ui = this.demo ? NULL_UI : app.ui;
    this.audio = this.demo ? NULL_AUDIO : app.audio;
    this.lay = buildLayout(L);
    setSkin(L.skin);
    this.sim = new Sim(L, { perks: L.daily ? {} : app.save.d.perks, layout: this.lay, seed: L.daily?.day ?? (Date.now() % 100000) + L.id });
    this.resumed = !!opts.checkpoint && restore(this.sim, opts.checkpoint);
    this.waiting = this.resumed;
    this.opening = !!(opts.opening && L.tutorial && !this.resumed && !this.demo);
    const q = app.gfx.q;
    this.world = new World(app.gfx, this.lay, q, { portraits: app.ui?.portraits?.tower });
    this.world.buildShop(this.sim.shop);
    this.syncShop();
    this.trapViews = new Map();
    const sc = this.world.scene;
    this.fx = new FX(sc, q);
    this.enemyL = new EnemyLayer(sc, this.lay, L.skin);
    this.bars = new HealthBars(sc, 300, L.skin);
    this.coinL = new CoinLayer(sc);
    this.projL = new ProjectileLayer(sc);
    this.auras = new AuraLayer(sc);
    this.chestL = new ChestLayer(sc);
    this.hero = new HeroView(sc);
    this.towers = new TowerViews(sc, this.lay);
    if (this.resumed) for (const p of this.sim.pads) if (p.tower) this.towers.set(p, this.fx, false).born = 1;
    this.range = new RangeRing(sc);
    this.rig = app.rig;
    this.speed = 1;
    this.acc = 0;
    this.state = 'intro';
    this.slowmo = 0;
    this.hurt = 0;
    this.goldAcc = 0; this.goldT = 0;
    this.leaksBy = {};
    this.dwellTick = 0;
    this.frame = 0;
    this.D = L.diff || DIFFS.easy;
    this.seenEnemy = new Set();
    for (const P of LEVELS.slice(0, L.id - 1)) for (const w of P.waves) for (const g of w.groups) this.seenEnemy.add(g.e);
    this.news = levelNews(L.orig || L, LEVELS.slice(0, L.id - 1));
    // a special level can come early (December: straight after the tutorial): towers new to this player count too
    if (L.special && !this.demo) this.news.towers = levelNews(L.orig || L, LEVELS.slice(0, Math.max(1, app.save.d.unlocked - 1))).towers;
    // bombers only exist in normal / hard: introduce them on the first such level the player sees
    const hasBomber = L.waves.some((w) => w.groups.some((g) => g.e === 'bomber'));
    if (hasBomber && !this.demo) {
      if (app.save.d.seen['intro:bomber']) this.seenEnemy.add('bomber');
      else { this.news.enemies.unshift('bomber'); app.save.seen('intro:bomber'); }
    }
    this.seenAffix = new Set();
    this.once = new Set();
    const W = this.lay.W, H = this.lay.H;
    this.rig.bounds = { x0: Math.min(W / 2, 7), z0: Math.min(H / 2, 4), x1: Math.max(W / 2, W - 7), z1: Math.max(H / 2, H - 3) };
    this.rig.zoom = 1;
    this.tut = L.tutorial && !this.demo ? new Tutorial(this) : null;
    if (this.demo) {
      this.bot = new Bot(this.sim, 'good');
      this.state = 'play';
      this.orbit = Math.random() * 6;
      return;
    }
    app.ui.setupLevel(this.sim);
    if (opts.bot) this.bot = new Bot(this.sim, opts.bot);
    if (this.resumed || L.daily || (this.tut && document.documentElement.classList.contains('is-touch'))) {
      this.audio.music(this.track('calm'));
      this.endIntro();
    } else this.startIntro();
  }

  // ---------------------------------------------------------------- intro fly-over
  startIntro() {
    const path = this.lay.paths[0];
    this.introT = 0;
    this.introDur = 3.6;
    this.introPath = path;
    this.audio.music(this.track('calm'));
    // the tutorial introduces its towers and enemies in play, so a first-time player is not held on a card.
    // New towers on spots that open later are shown when their spot opens (level 2 brings several).
    const open = new Set(this.sim.pads.filter((p) => p.open).map((p) => p.t));
    this.laterTowers = new Set(this.news.towers.filter((k) => !open.has(k)));
    // the level where the tower choice / the shop first shows (3 / 4) explains it on a card, then guides to it
    const seen = this.app.save.d.seen, feats = [];
    if (!seen['guide:choose'] && this.sim.pads.some((p) => p.opts.length > 1)) feats.push('choose');
    if (this.sim.shop && !seen['guide:shop']) feats.push('shop');
    const news = this.tut ? { towers: [], enemies: [] } : { ...this.news, towers: this.news.towers.filter((k) => open.has(k)), feats };
    this.closeIntro = this.ui.intro(this.L, news, () => this.endIntro());
  }
  endIntro() {
    if (this.state !== 'intro') return;
    this.state = 'play';
    this.ui.set('speed', '×' + this.speed);
    const b = this.sim.builder;
    this.rig.snap(b.x, b.z);
    this.ui.hudShow(true);
    this.app.input.enabled = true;
    // Give newcomers time to find the first pad. They can also call a wave by hand.
    if (this.resumed) {
      if (this.tut) this.tut.go(this.sim.wave === 1 ? 5 : 6);
      this.ui.hint(t('run.ready', { n: this.sim.wave + 1 }));
    } else if (this.L.daily) this.dailyGuide();
    else if (this.tut) this.tut.start();
    else this.ui.toast(t('g.firstToast'), 'gold');
  }

  // ---------------------------------------------------------------- controls
  wake() {
    if (!this.waiting) return;
    this.waiting = false;
    this.ui.hint(null);
  }
  callWave() {
    if (this.demo || this.paused || this.over || this.state !== 'play' || this.app.inBreak || this.sim.phase !== 'prep') return;
    if (this.opening && this.sim.wave === 0 && !this.sim.stats.built) {
      const pad = this.sim.pads.find(p => p.id === 'a');
      this.walkTo(pad, pad);
      return;
    }
    this.wake();
    this.app.sawInput = true;
    this.sim.startWave();
    this.handleEvents();
  }
  walkTo(target, pad = null) {
    if (!target || this.demo || this.paused || this.over || this.state !== 'play' || this.bot || this.app.inBreak) return;
    this.wake();
    this.spot = null;
    this.walk = new WalkTo(this.sim, target, pad);
    this.sim.walkTarget = this.walk;
    this.app.sawInput = true;
    this.fx.rings.add({ x: target.x, y: 0.32, z: target.z, s0: 0.4, s1: 2.5, life: 0.6, c: [1, 0.82, 0.15, 1], ease: 1 });
  }
  tap(x, y) {
    if (this.demo || this.paused || this.over || this.state !== 'play' || this.bot) return;
    this.wake();
    // Hit-test both the world models and their floating price tags, in CSS pixels.
    const s = this.sim, b = s.builder;
    let best, dist = 34;
    const point = (target, pad, h, dz = 0, r = 34) => {
      const a = this.screen(target.x, h, target.z + dz), d = Math.hypot(a.x - x, a.y - y);
      if (a.on && d < Math.min(r, dist)) { best = { target, pad }; dist = d; }
    };
    for (const p of s.pads) if (p.open) {
      point(p, p, 0.2);
      if (p.tower) { point(p, p, 1.7); point(p, p, 3.4 + p.tower.lv * .35); }
      else if (p.cells.length > 1) {
        if (Math.hypot(p.x - b.x, p.z - b.z) < CIRCLES_NEAR) for (const c of p.cells) {
          point(c, p, 0, 0, 25); point(c, p, 0, c.r + 0.15, 23);
        }
      } else point(p, p, 1.6);
    }
    for (const c of s.shop?.cells || []) { point(c, null, 0, 0, 23); point(c, null, 0, c.r + 0.15, 22); }
    for (const c of s.chests) { point(c, null, 0.4, 0, 26); point(c, null, 1.9, 0, 22); }
    if (best) this.walkTo(best.target, best.pad);
    else { this.walk = null; s.walkTarget = null; }
  }
  // the nearest empty spot with a tower choice within reach (for the one-time tip)
  choicePad() {
    const sim = this.sim, b = sim.builder;
    let best = null, bd = 4.5;
    for (const p of sim.pads) {
      if (!p.open || p.tower || p.opts.length < 2) continue;
      const d = p === b.onPad ? -1 : Math.hypot(p.x - b.x, p.z - b.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  // Show two affordable opening moves in a raid, including on narrow screens where
  // the recommended second pad can be off camera. The wave button still works at any time.
  dailyGuide() {
    const sim = this.sim, ui = this.ui;
    if (this.dailyReady) return;
    if (sim.wave) {
      ui.hint(null); ui.marker(0, 0, false);
      this.dailyReady = true;
      return;
    }
    const p = sim.pads.slice(0, 2).find(q => !q.tower && sim.padAction(q)?.cost <= sim.gold);
    if (!p) { ui.hint(t('daily.go')); ui.marker(0, 0, false); return; }
    const s = this.screen(p.x, 2.6, p.z);
    ui.marker(s.x, s.y, true, p);
    ui.hint(this.walk?.pad === p ? t('tut.walking') : sim.builder.onPad === p ? t('tut.building') :
      t('daily.opening', { tower: p.def.name, n: p.i + 1 }));
  }

  // First-time guides (once per player, finished = saved as seen): the tower-choice circles the first time
  // Tinker is near a spot that has them, then the shop the first time he walks up to it. A hint bubble that
  // stays up, an arrow over the spot / shop, and the badges pulse, until the player has done it.
  // Before that, once per level, a 'go' guide flies the camera over and points the way there from afar: to the
  // nearest spot with a choice right away, to the shop once the first wave is cleared (gold to spend).
  updateGuide(dt) {
    const sim = this.sim, b = sim.builder, seen = this.app.save.d.seen, ui = this.ui;
    const shopD = sim.shop ? Math.hypot(sim.shop.x - b.x, sim.shop.z - b.z) : Infinity;
    let G = this.guide;
    if (!G && !this.L.tutorial) {
      const p = !seen['guide:choose'] && this.choicePad();
      const called = (this.called = this.called || {});
      if (this.guideOff && (!p || p === this.guideOff)) { if (!p || Math.hypot(p.x - b.x, p.z - b.z) > 6) this.guideOff = null; return; }
      if (p) G = this.guide = { kind: 'choose', pad: p, t: 0 };
      else if (sim.shop && !seen['guide:shop'] && shopD < 5) G = this.guide = { kind: 'shop', t: 0 };
      else if (!seen['guide:choose'] && !called.choose) {
        called.choose = true;
        let best = null, bd = Infinity;
        for (const q of sim.pads) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (q.open && !q.tower && q.opts.length > 1 && d < bd) { bd = d; best = q; } }
        if (best) { G = this.guide = { kind: 'go', what: 'choose', pad: best, t: 0 }; this.showSpot(best.x, best.z); }
      } else if (sim.shop && !seen['guide:shop'] && !called.shop && sim.wave >= 1 && sim.phase === 'prep') {
        called.shop = true;
        G = this.guide = { kind: 'go', what: 'shop', t: 0 };
        this.showSpot(sim.shop.x, sim.shop.z);
      }
    }
    if (!G) return;
    G.t += dt;
    let done = false, text, tx, tz, ty = 2.4;
    if (G.kind === 'go') {
      // arrived (the regular guide takes over next frame), built it elsewhere, or ignored for a while
      const p = G.pad;
      if (G.what === 'choose') { done = !!p.tower || Math.hypot(p.x - b.x, p.z - b.z) < 4.5; tx = p.x; tz = p.z; text = t('guide.chooseGo'); }
      else { done = shopD < 5 || sim.phase === 'wave' && G.t > 20; tx = sim.shop.x; tz = sim.shop.z; ty = 2.9; text = t('guide.shopGo'); }
      if (done || G.t > 30) { this.guide = null; ui.hint(null); ui.marker(0, 0, false); return; }
    } else if (G.kind === 'choose') {
      const p = G.pad;
      done = !!p.tower;
      if (b.onPad === p) text = t('guide.chooseIn', { n: p.def.name, s: Math.round(sim.dwellTime) });
      else text = t('guide.choose', { d: TOWERS[p.opts[0]].name });
      const top = p.cells.reduce((a, c) => (c.z < a.z ? c : a), p.cells[0]);
      tx = (p.cells[0].x + p.cells.at(-1).x) / 2; tz = top.z; ty = 2.2;
      // walked off (or ignored it): end for now, it comes back at the next spot with a choice
      if ((G.t > 40 && !b.onPad) || Math.hypot(p.x - b.x, p.z - b.z) > 8) done = true;
    } else {
      const S = sim.shop;
      done = sim.stats.bought > 0 || (G.t > 25 && !b.shopCell);
      text = b.shopCell ? t('guide.shopIn') : t('guide.shop');
      tx = S.x; tz = S.z; ty = 2.9;
    }
    if (done) {
      // learned = built from a circle (not the default) or bought something; else it shows again at the
      // next spot, up to three spots in all
      const n = G.kind === 'choose' ? (seen['guide:choose:n'] || 0) + 1 : 0;
      if (G.kind === 'choose') { seen['guide:choose:n'] = n; this.app.save.write(); }
      const learned = G.kind === 'choose' ? (G.pad.tower && G.pad.t !== G.pad.opts[0]) || n >= 3 : sim.stats.bought > 0;
      if (learned) this.app.save.seen('guide:' + G.kind);
      this.guideOff = G.kind === 'choose' ? G.pad : null; // not straight back onto the spot just left
      this.guide = null; ui.hint(null); ui.marker(0, 0, false);
      return;
    }
    ui.hint(text);
    const s = this.screen(tx, ty, tz);
    ui.marker(s.x, s.y, true, G.pad || sim.shop?.cells[1]);
  }
  toggleSpeed() { this.speed = this.speed === 1 ? 2 : 1; this.ui.set('speed', '×' + this.speed); }
  // the Christmas challenge (and the tutorial dressed for December) has its own music
  track(name) { return this.L.special === 'xmas' || this.L.music === 'xmas' ? 'xmas' + name[0].toUpperCase() + name.slice(1) : name; }
  useItem(i) { if (this.state === 'play' && !this.sim.result) { this.sim.useItem(i); this.handleEvents(); } }
  // demolish from the card: the first press arms it, a second press within DEMOLISH.confirm s tears it down
  demolishNow() {
    const sim = this.sim, p = sim.builder.onPad;
    if (this.state !== 'play' || sim.result || this.L.tutorial || !p || !p.tower) return;
    if (this.demoArm && this.demoArm.pad === p) { this.demoArm = null; sim.demolish(p); this.handleEvents(); }
    else { this.demoArm = { pad: p, t: DEMOLISH.confirm }; this.audio.play('deny', { vol: 0.5 }); }
  }
  shopNow() { if (this.state === 'play' && !this.sim.result) { this.sim.shopNow(); this.handleEvents(); } }
  // shop circles show what is for sale
  syncShop() {
    const v = this.world.shopView, S = this.sim.shop;
    if (!v || !S) return;
    for (const cv of v.cells) if (cv.c.kind === 'item' && cv.id !== S.stock[cv.c.i]) this.world.setShopItem(cv, S.stock[cv.c.i]);
  }

  // ---------------------------------------------------------------- helpers
  screen(x, y, z) {
    _v.set(x, y, z).project(this.rig.cam);
    const g = this.app.gfx;
    return { x: (_v.x * 0.5 + 0.5) * g.cssW, y: (-_v.y * 0.5 + 0.5) * g.cssH, on: _v.z < 1 && Math.abs(_v.x) < 1.15 && Math.abs(_v.y) < 1.15 };
  }
  float(text, x, y, z, cls) { const s = this.screen(x, y, z); if (s.on) this.ui.float(text, s.x, s.y, cls); }
  // briefly point the camera at a spot (tutorial); skipped when the spot is already well inside the view
  showSpot(x, z) {
    const s = this.screen(x, 0, z), g = this.app.gfx;
    if (s.on && s.x > g.cssW * 0.15 && s.x < g.cssW * 0.85 && s.y > g.cssH * 0.2 && s.y < g.cssH * 0.8) return;
    this.spot = { x, z, t: 0, dur: 2.4 };
  }
  sfx(name, x, z, o = {}) {
    if (this.demo) return;
    if (x != null) {
      const s = this.screen(x, 0, z);
      const dx = (s.x / this.app.gfx.cssW) * 2 - 1;
      const d = Math.hypot(x - this.rig.target.x, z - this.rig.target.z);
      const vol = (o.vol ?? 1) * Math.max(0.15, 1 - Math.max(0, d - 8) / 22);
      this.audio.play(name, { ...o, vol, pan: dx * 0.6 });
    } else this.audio.play(name, o);
  }
  shake(a) { if (this.app.save.settings.shake) this.rig.shake(a); }

  // ---------------------------------------------------------------- simulation events -> presentation
  handleEvents() {
    const sim = this.sim, fx = this.fx, ui = this.ui;
    for (const ev of sim.events) {
      switch (ev.type) {
        case 'spawn': {
          const e = ev.e;
          if (e.big) {
            ui.banner(t(e.chief === 'mini' ? 'g.chiefIn' : 'g.bossIn'), foeName(e), 'boss');
            this.audio.play('bossHorn');
            this.shake(0.5);
            fx.summon(e.x, 2, e.z);
          } else if (Math.random() < 0.3) this.sfx('spawn', e.x, e.z, { vol: 0.5 });
          if (!this.seenEnemy.has(e.type)) { this.seenEnemy.add(e.type); ui.toast(t('g.newEnemy', { n: foeLabel(e.type), d: foeDesc(e.type) }), 'warn'); }
          if (e.affix) {
            // explain each affix the first three levels it shows up in, then rely on the HUD icons
            const seen = this.app.save.d.seen;
            const fresh = e.affix.filter((a) => !this.seenAffix.has(a) && (seen['ax:' + a] || 0) < 3);
            e.affix.forEach((a) => this.seenAffix.add(a));
            if (fresh.length) {
              fresh.forEach((a) => { seen['ax:' + a] = (seen['ax:' + a] || 0) + 1; });
              this.app.save.write();
              ui.toast(t('g.affixes', { list: fresh.map((a) => t('g.affix', { n: AFFIXES[a].name, d: AFFIXES[a].desc })).join(t('g.affixSep')) }), 'warn');
            }
          }
          break;
        }
        case 'bombWindup': this.sfx('fuse', ev.e.x, ev.e.z, { vol: 0.8 }); this.fx.sparks(ev.e.x, 1.1, ev.e.z); break;
        case 'bombThrow': this.sfx('whoosh', ev.e.x, ev.e.z, { rate: 0.7 }); break;
        case 'breath': this.sfx('flame', ev.e.x, ev.e.z, { vol: 1, rate: 0.6 }); fx.fireTrail(ev.e.x, ev.e.y, ev.e.z); break;
        case 'bombHit': fx.bombBlast(ev.x, ev.y, ev.z); this.shake(0.25); break;
        case 'towerBroken': {
          const p = ev.pad;
          this.sfx('crash', p.x, p.z);
          this.shake(0.3);
          fx.dust(p.x, p.z, 1.1);
          this.float(t('g.broken'), p.x, 3.6, p.z, 'bad');
          if (!this.once.has('broken')) { this.once.add('broken'); ui.toast(t('g.brokenToast', { t: TOWERS[p.t].name, s: REPAIR_DWELL }), 'warn'); }
          break;
        }
        case 'repair': {
          const p = ev.pad;
          fx.repair(p.x, p.z, 2.6 + p.tower.lv * 0.35);
          this.sfx('repair', p.x, p.z);
          this.float(t('g.fixed'), p.x, 3.4, p.z, 'big');
          break;
        }
        case 'chest': {
          const c = ev.c;
          fx.chestDrop(c.x, c.z);
          this.sfx('unlock', c.x, c.z, { vol: 0.7 });
          if (!this.once.has('chest')) { this.once.add('chest'); ui.toast(t('g.chest'), 'gold'); }
          break;
        }
        case 'chestGone': fx.sparkleUp(ev.c.x, ev.c.z, '#ffffff', 10); break;
        case 'chestOpen': {
          const c = ev.c, B = BUFFS[ev.buff];
          fx.chestOpen(c.x, c.z, B.color);
          this.audio.play('chest');
          setTimeout(() => this.audio.play('powerup'), 180);
          ui.banner(B.name, B.desc, 'buff');
          if (ev.buff === 'freeze') for (const t of ev.hits.slice(0, 40)) fx.frost(t.x, (t.flying ? t.y : 0) + t.h * 0.5, t.z, 1.1, true);
          if (ev.buff === 'meteor') { ev.hits.slice(0, 40).forEach((t) => fx.meteor(t.x, t.flying ? t.y : 0.2, t.z)); this.shake(0.7); this.sfx('cannon'); }
          if (ev.buff === 'rage') for (const p of sim.pads) if (p.tower) fx.sparkleUp(p.x, p.z, B.color, 10);
          break;
        }
        case 'shieldBreak': { const e = ev.e; fx.shieldPop(e.x, (e.flying ? e.y : 0) + e.def.h * 0.6, e.z); this.sfx('hitMetal', e.x, e.z, { rate: 0.6 }); break; }
        case 'buffEnd': break;
        case 'kill': {
          const e = ev.e;
          this.enemyL.kill(e);
          const y = e.flying ? e.y : this.lay.heightAt(e.x, e.z);
          const big = e.big ? 4 : e.def.r > 0.6 ? 2 : 1;
          fx.death(e.x, y, e.z, ENEMY_COLOR[foeKey(e.type)] || '#fff', big);
          this.sfx(big > 1 ? 'popBig' : 'pop', e.x, e.z, { rate: 1.25 - Math.min(0.5, e.def.r * 0.5) });
          if (e.big) { this.slowmo = 1.1; this.shake(0.9); fx.explosion(e.x, e.z, 3); this.sfx('cannon', e.x, e.z); ui.banner(t(e.chief === 'mini' ? 'g.chiefDown' : 'g.bossDown'), '', 'clear'); }
          break;
        }
        case 'leak': {
          const e = ev.e;
          this.leaksBy[e.type] = (this.leaksBy[e.type] || 0) + ev.lives;
          this.world.coreFlash = 1;
          fx.leak(this.lay.base.x, 2.5, this.lay.base.z);
          this.hurt = Math.min(1, this.hurt + 0.55);
          this.shake(0.35);
          this.sfx('leak');
          this.float(`-${ev.lives}`, this.lay.base.x, 4.2, this.lay.base.z, 'bad');
          if (ev.stole) this.float(t('g.stole', { n: ev.stole }), this.lay.base.x, 5, this.lay.base.z, 'bad');
          if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) try { navigator.vibrate(40); } catch { /* ignore */ }
          break;
        }
        case 'hit': {
          const e = ev.e;
          if (ev.kind === 'arrow') fx.arrowHit(ev.x, ev.y, ev.z);
          else if (ev.kind === 'bolt') { fx.hit(ev.x, ev.y, ev.z, '#ffd27a'); if (ev.crit && this.app.save.settings.numbers) this.float(t('g.crit', { n: Math.round(ev.dmg) }), ev.x, ev.y + 0.8, ev.z, 'crit'); }
          else fx.hit(ev.x, ev.y, ev.z);
          this.sfx(e && e.armor > 0.4 ? 'hitMetal' : 'hit', ev.x, ev.z, { vol: 0.5 });
          if (this.app.save.settings.numbers && ev.kind === 'bolt' && !ev.crit) this.float(String(Math.round(ev.dmg)), ev.x, ev.y + 0.6, ev.z, 'dmg');
          break;
        }
        case 'shoot': {
          this.towers.shoot(ev.pad);
          const m = this.towers.muzzle(ev.pad);
          if (ev.kind === 'shell') { fx.muzzle(m.x, m.y, m.z, '#ffb060'); this.sfx('cannon', ev.pad.x, ev.pad.z, { vol: 0.55 }); fx.alpha.spawn({ x: m.x, y: m.y, z: m.z, vy: 0.8, life: 0.8, s0: 0.4, s1: 1.1, c0: [0.85, 0.82, 0.78, 0.6], tile: 3, g: -0.5 }); }
          else if (ev.kind === 'arrow') this.sfx('bow', ev.pad.x, ev.pad.z, { vol: 0.5 });
          else if (ev.kind === 'frost') { fx.muzzle(m.x, m.y, m.z, '#9fefff'); this.sfx('frost', ev.pad.x, ev.pad.z, { vol: 0.45 }); }
          else if (ev.kind === 'bolt') this.sfx('ballista', ev.pad.x, ev.pad.z, { vol: 0.7 });
          break;
        }
        case 'zap': fx.zap(ev.pts); this.towers.shoot(ev.pad); this.sfx('zap', ev.pad.x, ev.pad.z, { vol: 0.55 }); break;
        case 'explode': fx.explosion(ev.x, ev.z, ev.r); this.shake(0.12); break;
        case 'frost': fx.frost(ev.x, ev.y, ev.z, ev.r, ev.freeze); if (ev.freeze) this.sfx('frost', ev.x, ev.z, { rate: 0.7 }); break;
        case 'throw': this.hero.throw(); this.sfx('whoosh', ev.x, ev.z, { vol: 0.5 }); break;
        case 'miss': fx.arrowHit(ev.x, ev.y, ev.z); break;
        case 'coin': {
          this.goldAcc += ev.v;
          const b = sim.builder;
          fx.coinGet(b.x, 1.1, b.z);
          this.coinCombo = (this.coinCombo || 0) + 1;
          this.audio.play('coin', { vol: 0.5, rate: 1 + Math.min(0.6, (this.coinCombo % 12) * 0.05), jitter: false });
          break;
        }
        case 'mine': { const p = ev.pad; fx.mineCoin(p.x, 1.3, p.z); if (Math.hypot(p.x - this.rig.target.x, p.z - this.rig.target.z) < 12) this.sfx('mine', p.x, p.z, { vol: 0.5 }); break; }
        case 'build': {
          if (!this.demo) mark('first-tower');
          const p = ev.pad;
          this.towers.set(p, fx, false);
          fx.dust(p.x, p.z);
          fx.sparkleUp(p.x, p.z, TOWERS[p.t].color, 26);
          this.sfx('build', p.x, p.z);
          this.shake(0.15);
          this.float(t('g.built', { t: TOWERS[p.t].name }), p.x, 3.2, p.z, 'big');
          if (this.tut) {
            this.tut.on('build', p);
            if (sim.wave === 0 && sim.phase === 'prep') sim.prepT = TUT_FIRST_WAVE;
          }
          break;
        }
        case 'upgrade': {
          const p = ev.pad;
          this.towers.set(p, fx, true);
          fx.sparkleUp(p.x, p.z, '#ffd23a', 34);
          fx.rings.add({ x: p.x, y: 0.2, z: p.z, s0: 0.6, s1: 4, life: 0.5, c: [1.6, 1.3, 0.4, 1], ease: 1 });
          this.sfx('upgrade', p.x, p.z);
          this.float(`Lv${p.tower.lv + 1}!`, p.x, 3.4, p.z, 'big');
          if (this.tut) this.tut.on('upgrade', p);
          break;
        }
        case 'unlock': {
          const p = ev.pad;
          fx.sparkleUp(p.x, p.z, '#ffffff', 20);
          fx.rings.add({ x: p.x, y: 0.2, z: p.z, s0: 0.5, s1: 3.2, life: 0.6, c: [1.2, 1.2, 1.4, 1], ease: 1 });
          const pv = this.world.padViews.find((v) => v.id === p.id);
          if (pv) pv.pop = 0;
          this.sfx('unlock');
          if (this.laterTowers?.delete(p.t)) {
            ui.toast(t('g.newTower', { t: TOWERS[p.t].name, r: TOWERS[p.t].role }), 'gold', 4500);
            this.showSpot(p.x, p.z);
          } else ui.toast(t('g.padOpen', { t: TOWERS[p.t].name }), 'good');
          break;
        }
        case 'wave': {
          if (!this.demo) mark('first-wave');
          const W = this.L.waves[ev.n - 1];
          const fresh = [...new Set(W.groups.map((g) => g.e))].filter((t) => this.news.enemies.includes(t) && !this.introduced?.has(t));
          this.introduced = this.introduced || new Set();
          fresh.forEach((t) => this.introduced.add(t));
          ui.banner(t('g.wave', { n: ev.n }), fresh.length ? t('g.newEnemies', { list: joinList(fresh.map(foeLabel)) }) : ev.n === sim.waves ? t('g.lastWave') : '', ev.boss ? 'boss' : '');
          if (!ev.boss) this.audio.play('horn');
          this.audio.music(this.track('battle'));
          for (const pt of this.world.portals) fx.summon(pt.x, 1.2, pt.z);
          if (this.tut) this.tut.on('wave');
          break;
        }
        case 'waveClear': {
          if (!this.demo) mark('first-clear');
          const cp = !this.demo && !this.bot && checkpoint(sim);
          const saved = cp && this.app.save.saveRun(cp);
          const lines = [ev.bonus && t('g.bonus', { n: ev.bonus }), cp && t(saved ? 'run.saved' : 'run.memory')];
          ui.banner(t('g.clear'), lines.filter(Boolean).join(' · '), 'clear');
          this.audio.play('clear');
          this.audio.music(this.track('calm'));
          if (this.tut) this.tut.on('clear');
          break;
        }
        case 'early': ui.toast(t('g.early', { n: ev.bonus }), 'gold'); break;
        case 'stomp':
          fx.stomp(ev.x, ev.z, ev.r); this.shake(0.6); this.sfx('stomp', ev.x, ev.z);
          if (ev.broke && ev.broke.length) ui.toast(t('g.stompBreak', { boss: ENEMIES.golem.name, list: joinList(ev.broke.map((p) => TOWERS[p.t].name)) }), 'warn');
          else if (ev.hit.length) ui.toast(t('g.stompStun', { boss: ENEMIES.golem.name, n: ev.hit.length }), 'warn');
          break;
        case 'summon': fx.summon(ev.e.x, ev.e.y, ev.e.z); this.sfx('summon', ev.e.x, ev.e.z); break;
        case 'heal': if (Math.random() < 0.5) for (const t of ev.tg) fx.heal(t.x, (t.flying ? t.y : 0) + t.def.h, t.z); break;
        case 'dwellStart': this.dwellTick = 0; break;
        case 'shopBuy': {
          const c = ev.cell, I = ITEMS[ev.item];
          this.syncShop();
          fx.sparkleUp(c.x, c.z, I.color, 22);
          this.audio.play('chest');
          this.float(t('shop.got', { n: I.name }), c.x, 2.2, c.z, 'big');
          if (!this.once.has('item')) { this.once.add('item'); ui.toast(t(document.documentElement.classList.contains('is-touch') ? 'shop.useTouch' : 'shop.useKeys'), 'gold'); }
          break;
        }
        case 'shopRefresh': {
          this.syncShop();
          const S = sim.shop;
          if (!ev.free) { this.audio.play('unlock'); for (const c of S.cells) if (c.kind === 'item') fx.sparkleUp(c.x, c.z, '#ffffff', 10); }
          break;
        }
        case 'itemNo': ui.toast(t('item.no.' + ev.why), 'warn'); break;
        case 'item': {
          const I = ITEMS[ev.item];
          this.audio.play('powerup');
          ui.banner(I.name, I.desc, 'buff');
          if (ev.item === 'freeze') { for (const h of ev.hits.slice(0, 40)) fx.frost(h.x, (h.flying ? h.y : 0) + h.h * 0.5, h.z, 1.1, true); this.sfx('frost'); }
          else if (ev.item === 'meteor') { fx.meteor(ev.x, 0.2, ev.z); ev.hits.slice(0, 16).forEach((h) => fx.meteor(h.x, h.flying ? h.y : 0.2, h.z)); fx.explosion(ev.x, ev.z, ev.r); this.shake(0.8); this.sfx('cannon', ev.x, ev.z); }
          else if (ev.item === 'rage') for (const p of sim.pads) if (p.tower) fx.sparkleUp(p.x, p.z, I.color, 10);
          else if (ev.item === 'repair') { const B = this.lay.base; fx.repair(B.x, B.z, 4); this.float('+' + ev.n, B.x, 4.2, B.z, 'big'); }
          else if (ev.item === 'dynamite') this.sfx('fuse', ev.trap.x, ev.trap.z);
          break;
        }
        case 'demolish': {
          const p = ev.pad;
          this.towers.remove(p);
          fx.dust(p.x, p.z, 1.3);
          this.sfx('crash', p.x, p.z);
          this.shake(0.25);
          this.float(t('g.demolished', { n: ev.refund }), p.x, 2.6, p.z, 'big');
          break;
        }
        // ---- level abilities (defs.js)
        case 'dash': this.fx.haste(ev.e.x, ev.e.z); break;
        case 'burrow': case 'surface': fx.dust(ev.e.x, ev.e.z, 0.6); if (ev.type === 'burrow') this.sfx('whoosh', ev.e.x, ev.e.z, { vol: 0.3, rate: 0.6 }); break;
        case 'blink': fx.summon(ev.x0, 0.6, ev.z0); fx.sparkleUp(ev.e.x, ev.e.z, ENEMY_COLOR[ev.e.type] || '#ffffff', 10); this.sfx('whoosh', ev.e.x, ev.e.z, { vol: 0.5, rate: 1.4 }); break;
        case 'rally': {
          const e = ev.e;
          fx.rings.add({ x: e.x, y: 0.3, z: e.z, s0: 0.5, s1: ev.r * 2, life: 0.7, c: [1.6, 0.6, 0.3, 1], ease: 1 });
          this.sfx('horn', e.x, e.z, { vol: 0.7, rate: 0.8 });
          for (const o of ev.tg.slice(0, 20)) this.fx.haste(o.x, o.z);
          if (!this.once.has('rally:' + e.type)) { this.once.add('rally:' + e.type); ui.toast(t('g.rally', { n: foeName(e) }), 'warn'); }
          break;
        }
        case 'shieldCast': for (const o of ev.tg.slice(0, 20)) fx.shieldPop(o.x, (o.flying ? o.y : 0) + o.def.h * 0.6, o.z); fx.rings.add({ x: ev.e.x, y: 0.3, z: ev.e.z, s0: 0.5, s1: ev.r * 2, life: 0.6, c: [1.4, 1.2, 0.4, 1], ease: 1 }); this.sfx('frost', ev.e.x, ev.e.z, { vol: 0.5, rate: 1.4 }); break;
        case 'strike': {
          const p = ev.pad, e = ev.e, top = 2.6 + p.tower.lv * 0.35;
          if (ev.kind === 'frost') { fx.frost(p.x, top * 0.6, p.z, 1.6, true); this.sfx('frost', p.x, p.z); }
          else if (ev.kind === 'zap') { fx.zap([{ x: e.x, y: (e.flying ? e.y : 0) + 1, z: e.z }, { x: p.x, y: top, z: p.z }]); this.sfx('zap', p.x, p.z); }
          else { fx.fireTrail(e.x, 2, e.z); fx.explosion(p.x, p.z, 1.4); this.sfx('cannon', p.x, p.z); }
          this.float(t('g.struck'), p.x, top + 0.8, p.z, 'bad');
          if (!this.once.has('strike')) { this.once.add('strike'); ui.toast(t('g.strikeTip', { n: foeName(e) }), 'warn'); }
          break;
        }
        case 'revive': fx.sparkleUp(ev.e.x, ev.e.z, '#9aff9a', 16); this.float(t('g.revive'), ev.e.x, 1.8, ev.e.z, 'bad'); this.sfx('summon', ev.e.x, ev.e.z, { vol: 0.5 }); break;
        case 'enrage': fx.rings.add({ x: ev.e.x, y: 0.3, z: ev.e.z, s0: 0.5, s1: 6, life: 0.8, c: [2, 0.4, 0.2, 1], ease: 1 }); ui.banner(t('g.enrage'), foeName(ev.e), 'boss'); this.audio.play('bossHorn'); break;
        case 'dodge': if (this.app.save.settings.numbers) this.float(t('g.dodge'), ev.x, ev.y + 0.5, ev.z, 'dmg'); break;
        case 'trapBoom': fx.explosion(ev.x, ev.z, ev.r); fx.bombBlast(ev.x, 0.4, ev.z); this.shake(0.5); this.sfx('cannon', ev.x, ev.z); break;
        case 'win': case 'lose': break;
      }
    }
    sim.events.length = 0;
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    const app = this.app, sim = this.sim, rig = this.rig, ui = this.ui;
    this.frame++;
    const zd = this.demo ? 0 : app.input.update();
    if (zd) rig.zoom = Math.max(0.7, Math.min(1.7, rig.zoom + zd));
    if (!this.demo && !this.paused && this.state === 'play' && !app.inBreak && (app.input.move.x || app.input.move.z)) {
      this.wake();
      app.sawInput = true;
    }
    const simDt = this.state === 'play' && !this.paused && !this.waiting && (!this.opening || app.sawInput) ? dt : 0;
    if (simDt > 0 && !sim.result) {
      if (this.bot) this.bot.update(simDt);
      else {
        const { x, z } = app.input.move;
        if (x || z || app.input.pinch) { this.walk = null; sim.walkTarget = null; }
        sim.input.x = x; sim.input.z = z;
      }
      if (this.slowmo > 0) this.slowmo -= dt;
      this.acc += simDt * this.speed * (this.slowmo > 0 ? 0.3 : 1);
      let steps = 0;
      while (this.acc >= DT && steps < 10) {
        if (this.walk && !this.walk.move(sim, DT)) this.walk = null;
        sim.step(DT); this.handleEvents(); this.acc -= DT; steps++;
      }
      if (steps >= 10) this.acc = 0;
    }
    if (sim.result && !this.over && !this.demo) this.finish();
    const vdt = this.paused ? 0 : dt;
    const sdt = vdt * this.speed * (this.slowmo > 0 ? 0.3 : 1);
    const t = U.time.value;
    // views
    this.enemyL.update(sdt, sim.enemies, t);
    this.bars.update(sim.enemies, this.lay);
    this.coinL.update(sim.coins, t);
    this.projL.update(sim.projectiles, t, vdt > 0 ? this.fx : null);
    this.auras.update(sim.enemies, this.lay, t);
    this.chestL.update(sim.chests, this.lay, t);
    this.updateTraps(t);
    const b = sim.builder;
    if (vdt > 0) {
      if (sim.buffs.rage > 0) for (const p of sim.pads) if (p.tower && !p.tower.broken && Math.random() < vdt * 6) this.fx.rage(p.x, 2.2 + p.tower.lv * 0.35, p.z);
      if (sim.buffs.haste > 0 && Math.hypot(b.vx, b.vz) > 1 && Math.random() < vdt * 30) this.fx.haste(b.x, b.z);
    }
    this.hero.update(sdt, b, this.lay, this.fx, () => {
      const p = b.onPad;
      if (!p) return;
      const a = Math.atan2(p.x - b.x, p.z - b.z);
      this.fx.hammer(b.x + Math.sin(a) * 0.55, 0.45, b.z + Math.cos(a) * 0.55);
      this.sfx('tink', b.x, b.z, { vol: 0.6, rate: 0.9 + b.dwell * 0.5 });
    });
    if (vdt > 0) this.towers.update(sdt, t, this.fx);
    this.updatePads(vdt);
    if (this.ending) this.world.hideMarkers();
    // status particles on enemies
    if (vdt > 0) for (const e of sim.enemies) {
      if (!e.alive) continue;
      const y = (e.flying ? e.y : 0) + e.def.h * 0.5;
      if (e.burnT > 0 && Math.random() < vdt * 10) this.fx.burn(e.x, y, e.z);
      if (e.frozen > 0 && Math.random() < vdt * 8) this.fx.frostMist(e.x, y, e.z);
      else if (e.slowT > 0 && Math.random() < vdt * 3) this.fx.frostMist(e.x, y, e.z);
      if (e.stunT > 0 && !e.frozen && Math.random() < vdt * 4) this.fx.stunStars(e.x, y + e.def.h * 0.6, e.z);
      if (e.regen && e.hp < e.maxHp && e.burnT <= 0 && Math.random() < vdt * 5) this.fx.heal(e.x, y + e.def.h * 0.4, e.z);
      if (e.dashT > 0 && Math.random() < vdt * 12) this.fx.haste(e.x, e.z);
      if (e.guardT > 0 && Math.random() < vdt * 2) this.fx.sparkleUp(e.x, e.z, '#c8d0ff', 2);
      if (e.def.stealth && Math.random() < vdt * 3) this.fx.frostMist(e.x, y, e.z);
      if (e.def.bomb && e.bombs > 0 && Math.random() < vdt * (e.windup > 0 ? 30 : 4)) this.fx.fuse(e.x - e.dx * 0.35, y + 0.75, e.z - e.dz * 0.35);
    }
    if (vdt > 0) {
      for (const pt of this.world.portals) if (Math.random() < vdt * 9) this.fx.portal(pt.x, 0.2, pt.z);
      this.fx.ambient(this.world.theme.ambient, rig.target.x, rig.target.z, vdt, rig.viewHalf() * 0.8);
    }
    // camera
    if (this.demo) this.orbitCam(dt);
    else if (this.state === 'intro') this.introCam(dt);
    else if (this.ending) this.updateEnding(dt);
    else {
      if (this.camLock) rig.target.set(this.camLock[0], 0, this.camLock[1]);
      else if (this.spot) {
        // showSpot: glide to the spot, hold it, then follow Tinker again (moving cuts the hold short)
        const sp = this.spot;
        sp.t += dt;
        if (sp.t > 0.9 && Math.hypot(b.vx, b.vz) > 0.5) sp.t = Math.max(sp.t, sp.dur);
        rig.follow(dt * 0.8, sp.x, sp.z, 0, 0);
        if (sp.t >= sp.dur) this.spot = null;
      } else rig.follow(dt, b.x, b.z, b.vx, b.vz);
      rig.update(dt);
    }
    this.world.update(vdt, t, rig.target, rig.viewHalf());
    this.fx.update(vdt, rig.cam);
    // hurt vignette
    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    if (!this.demo) app.gfx.grade.uHurt.value = this.hurt * 0.6;
    // gold popups (aggregated)
    this.goldT += dt;
    if (this.goldAcc > 0 && this.goldT > 0.22) { this.float(`+${this.goldAcc}`, b.x, 2.2, b.z, ''); this.goldAcc = 0; this.goldT = 0; }
    if (this.goldT > 1) this.coinCombo = 0;
    // dwell ticks
    if (b.dwell > 0) { const k = Math.floor(b.dwell * 6); if (k > this.dwellTick) { this.dwellTick = k; this.audio.play('tick', { rate: 0.8 + k * 0.12, vol: 0.6, jitter: false }); } } else this.dwellTick = 0;
    // HUD
    if (this.state === 'play' && !this.demo) {
      let near = null, nd = 3.2;
      for (const p of sim.pads) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < nd) { nd = d; near = p; } }
      if (this.demoArm && ((this.demoArm.t -= dt) <= 0 || b.onPad !== this.demoArm.pad)) this.demoArm = null;
      b.hold = !!this.demoArm;
      ui.hudFrame({ nearPad: near, demoArm: this.demoArm });
      if (this.L.daily) this.dailyGuide();
      else if (!this.waiting) this.updateGuide(dt);
      const items = sim.pads.map((p) => { const s = this.screen(p.x, p.tower ? 3.4 + p.tower.lv * 0.35 : 1.6, p.z); return { pad: p, x: s.x, y: s.y, on: s.on, cells: p.cells.length > 1 && !p.tower && Math.hypot(p.x - b.x, p.z - b.z) < CIRCLES_NEAR ? p.cells.map((c) => this.screen(c.x, 0, c.z + c.r + 0.15)) : null }; });
      ui.padTags(items);
      if (sim.shop) ui.shopTags(sim.shop.cells.map((c) => this.screen(c.x, 0, c.z + c.r + 0.15)), this.screen(sim.shop.x, 2.6, sim.shop.z));
      ui.itemBar(sim);
      ui.chestMarks(sim.chests.map((c) => { const s = this.screen(c.x, 1.9, c.z); return { x: s.x, y: s.y, on: s.on, left: c.life - c.t }; }));
      if (this.frame % 3 === 0) {
        const hw = rig.viewHalf() * rig.cam.aspect * 0.55, hh = rig.viewHalf() * 0.62;
        ui.minimap(sim, this.lay, { x: rig.target.x, z: rig.target.z, hw: Math.min(hw, this.lay.W / 2), hh: Math.min(hh, this.lay.H / 2) });
      }
      if (this.tut && !this.waiting) this.tut.update(dt);
    }
  }

  // dynamite on the road: one mesh per trap, bobbing a little, fuse sparks once armed
  updateTraps(time) {
    const live = new Set();
    for (const tr of this.sim.traps) {
      live.add(tr.id);
      let m = this.trapViews.get(tr.id);
      if (!m) { m = this.world.trapMesh(); m.position.set(tr.x, this.lay.heightAt(tr.x, tr.z) + 0.25, tr.z); this.trapViews.set(tr.id, m); }
      m.rotation.y = time * 0.8;
      if (Math.random() < 0.25) this.fx.fuse(tr.x + 0.05, m.position.y + 0.4, tr.z);
    }
    for (const [id, m] of this.trapViews) if (!live.has(id)) { this.world.scene.remove(m); this.trapViews.delete(id); }
  }
  updateShop(dt) {
    const v = this.world.shopView, S = this.sim.shop, b = this.sim.builder;
    if (!v || !S) return;
    for (const cv of v.cells) {
      const here = b.shopCell === cv.c, u = cv.ringMat.uniforms;
      const act = this.sim.shopAction(cv.c);
      u.uOn.value = here ? 1 : 0;
      u.uProg.value = here ? b.dwell : 0;
      u.uBlocked.value = here && (b.blocked || act.kind === 'full') ? 1 : 0;
      u.uLocked.value = act.kind === 'sold' ? 1 : 0;
      cv.m.position.y = 1.05 + Math.sin(U.time.value * 2 + cv.c.i) * 0.06;
      cv.m.scale.setScalar(cv.m.userData.size * (here ? 1.3 : (this.guide?.kind === 'shop' || this.guide?.what === 'shop') ? 1 + 0.12 * Math.sin(U.time.value * 6) : 1));
      cv.m.material.opacity = act.kind === 'sold' || (act.cost != null && this.sim.gold < act.cost) ? 0.5 : 1;
    }
  }
  updatePads(dt) {
    this.updateShop(dt);
    const sim = this.sim, b = sim.builder;
    for (const pv of this.world.padViews) {
      const p = sim.pads.find((q) => q.id === pv.id);
      if (pv.t !== p.t) this.world.setPadType(pv, p.t);
      const u = pv.ringMat.uniforms;
      u.uLocked.value = p.open ? 0 : 1;
      u.uBuilt.value = p.tower ? 1 : 0;
      const on = b.onPad === p;
      u.uOn.value = on ? 1 : 0;
      u.uProg.value = on ? b.dwell : 0;
      // broken towers pulse red at the base until repaired (the green fill shows repair progress)
      u.uBlocked.value = (on && b.blocked) || (p.tower && p.tower.broken && !(on && b.dwell > 0)) ? 1 : 0;
      const act = sim.padAction(p);
      // empty spot with a tower choice: the circles around it pick the tower; the spot shows the one picked
      // the spot always previews the tower it builds (its default unless Tinker stands in a circle); the
      // choice circles only show near Tinker, so the map stays calm
      const split = pv.cells.length > 1 && !p.tower && p.open && Math.hypot(p.x - b.x, p.z - b.z) < CIRCLES_NEAR;
      pv.holo.visible = p.open && !p.tower;
      for (const c of pv.cells) {
        c.g.visible = split;
        if (!split) continue;
        const cu = c.ringMat.uniforms, here = on && p.t === c.t;
        cu.uLocked.value = p.open ? 0 : 1;
        cu.uOn.value = here ? 1 : 0;
        cu.uProg.value = here ? b.dwell : 0;
        cu.uBlocked.value = here && b.blocked ? 1 : 0;
        c.holo.material.opacity = p.open && sim.gold >= TOWERS[c.t].levels[0].cost ? 1 : 0.45;
        c.holo.scale.setScalar(c.s * (here ? 1.2 : 1) * (this.guide?.pad === p ? 1 + 0.12 * Math.sin(U.time.value * 6) : 1));
        c.holo.position.y = 1.05 + Math.sin(U.time.value * 2 + c.g.position.x) * 0.06;
        c.tileMat.opacity = !p.open ? 0.12 : here ? 0.5 : 0.3;
      }
      if (pv.holo.visible) {
        pv.holo.rotation.y += dt * 0.6;
        const afford = act && sim.gold >= act.cost;
        pv.holoMat.uniforms.uAlpha.value = afford ? 1 : 0.45;
        const s = on ? 0.68 + b.dwell * 0.32 : 0.62;
        pv.holo.scale.setScalar(s);
      }
      if (pv.pop != null) {
        pv.pop += dt;
        const k = Math.min(1, pv.pop / 0.6);
        pv.g.position.y = this.lay.heightAt(p.x, p.z) + Math.sin(k * Math.PI) * 0.5;
        if (k >= 1) pv.pop = null;
      }
      pv.base.visible = true;
    }
    // range preview
    const pad = b.onPad;
    let r = 0, col = '#ffffff';
    if (pad && pad.def.kind !== 'mine') {
      const act = sim.padAction(pad);
      const lv = act ? act.lv : pad.tower ? pad.tower.lv : 0;
      r = pad.def.levels[lv].range;
      col = pad.def.color;
    }
    this.range.update(dt || 0.016, r ? pad : null, r, col);
  }

  orbitCam(dt) {
    this.orbit += dt * 0.045;
    const cx = this.lay.W / 2, cz = this.lay.H / 2, R = Math.max(this.lay.W, this.lay.H) * 0.95;
    const tx = cx + Math.sin(this.orbit * 0.7) * 3, tz = cz + 1.5;
    this.rig.target.set(tx, 0, tz);
    this.rig.place(tx + Math.sin(this.orbit) * R, R * 0.62, tz + Math.cos(this.orbit) * R, tx, -1.5, tz);
  }

  introCam(dt) {
    this.introT += dt;
    const k = Math.min(1, this.introT / this.introDur);
    const e = k * k * (3 - 2 * k);
    const path = this.introPath, o = {};
    const s = path.length * (0.08 + e * 0.88);
    path.at(s, o);
    const b = this.sim.builder;
    const tx = o.x + (b.x - o.x) * Math.max(0, e - 0.6) / 0.4 * (e > 0.6 ? 1 : 0);
    const tz = o.z + (b.z - o.z) * Math.max(0, e - 0.6) / 0.4 * (e > 0.6 ? 1 : 0);
    const d = 16 + (1 - e) * 8;
    const ang = -0.6 + e * 0.6;
    this.rig.target.set(tx, 0, tz);
    this.rig.place(tx + Math.sin(ang) * d * 0.55, 8 + (1 - e) * 6 + e * 9, tz + Math.cos(ang) * d * 0.9, tx, 0, tz);
    if (k >= 1 && this.closeIntro) { this.closeIntro(); this.closeIntro = null; }
  }

  finish() {
    this.over = true;
    const sim = this.sim, r = sim.result, app = this.app;
    this.app.input.enabled = false;
    const time = Math.round(sim.time);
    let newBest = false, award = null;
    let nextDiff = null;
    if (r.win) {
      if (this.L.daily) {
        award = app.save.finishDaily(this.L.daily.day, sim.lives, time);
        newBest = award.improved;
      } else newBest = app.save.finish(this.L.id, r.stars, LEVELS.length, this.D.id, !!this.L.special);
      // nudge toward the next difficulty after a clean clear, once the same invitation shows on the menu
      if (r.stars === 3 && app.save.diff === this.D.id && !this.L.special) nextDiff = nextChallenge(app.save.d, LEVELS.length)?.id || null;
      this.hero.cheer = 3; this.audio.music(null);
      if (!this.endingKind()) setTimeout(() => this.audio.play('victory'), 300);
    }
    else { this.audio.music(null); this.audio.play('defeat'); }
    const worst = Object.entries(this.leaksBy).sort((a, b) => b[1] - a[1])[0]?.[0];
    const TIPS = ['knight', 'warden', 'wolf', 'bat', 'beetle', 'ogre', 'golem', 'dragon', 'shaman', 'splitter', 'bomber'];
    let tip = t(TIPS.includes(worst) ? 'tip.' + worst : 'tip.default');
    if (!r.win && sim.stats.broken >= 4 && sim.stats.repairs < sim.stats.broken * 0.7) tip = t('tip.repair');
    const show = () => {
      if (this.disposed) return;
      app.ui.hudShow(false);
      app.ui.result({ win: r.win, stars: r.stars, level: this.L, stats: sim.stats, lives: sim.lives, maxLives: sim.maxLives, time: `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`, newBest, tip, nextDiff, award });
    };
    const kind = r.win && this.endingKind();
    if (kind) setTimeout(() => this.startEnding(kind, show), 1300);
    else setTimeout(show, r.win ? 1800 : 1400);
  }

  // ---------------------------------------------------------------- story endings (gfx/ending.js)
  // the campaign's last level and the Christmas level close the story, then show the result panel
  endingKind() {
    if (this.demo || this.L.tutorial) return null;
    if (this.L.special === 'xmas') return 'xmas';
    return !this.L.special && this.L.id === LEVELS.length ? 'main' : null;
  }
  startEnding(kind, show) {
    if (this.disposed) return;
    const ui = this.ui;
    ui.hudShow(false); ui.hint(null); ui.marker(0, 0, false);
    this.audio.music(kind === 'xmas' ? 'xmasEnding' : 'ending');
    this.ending = new EndingScene({ world: this.world, fx: this.fx, rig: this.rig, grade: this.app.gfx.grade, hero: this.hero, builder: this.sim.builder, kind,
      sound: (name, vol) => this.audio.play(name, { vol }) });
    this.endShow = show;
    this.endLine = -1;
    this.cine = ui.cinema(kind, () => this.skipEnding());
  }
  skipEnding() { if (this.ending && !this.ending.done) this.ending.skip(); }
  updateEnding(dt) {
    const E = this.ending;
    E.update(dt);
    if (!this.cine) return;
    while (this.endLine + 1 < ENDING.lines.length && E.t >= ENDING.lines[this.endLine + 1] && E.t < ENDING.fin) this.cine.line(++this.endLine);
    if (E.t >= ENDING.fin && !this.endFin) { this.endFin = true; this.cine.fin(); }
    if (E.done) { this.cine.close(); this.cine = null; this.endShow(); }
  }

  dispose() {
    this.disposed = true;
    if (this.cine) { this.cine.close(); this.cine = null; }
    if (this.ending) { this.ending.dispose(); this.ending = null; }
    // torn down mid-intro: drop the overlay now, and keep its late onDone from showing the HUD
    if (this.closeIntro) { const close = this.closeIntro; this.closeIntro = null; this.state = 'disposed'; close(); }
    this.world.dispose();
    this.fx.dispose();
    this.enemyL.dispose();
    this.ui.hint(null);
    this.ui.marker(0, 0, false);
  }
}

// ---------------------------------------------------------------- level-1 tutorial
class Tutorial {
  constructor(g) { this.g = g; this.step = -1; this.t = 0; this.moved = 0; this.shown = new Set(); }
  start() { this.go(0); }
  go(n) { this.step = n; this.t = 0; }
  on(ev, pad) {
    if (ev === 'build' && this.step <= 1) this.go(this.g.sim.phase === 'wave' ? 3 : 2);
    else if (ev === 'wave' && this.step === 2) this.go(3);
    else if (ev === 'clear' && this.step <= 4) this.go(5);
    else if (ev === 'upgrade' && this.step === 5) this.go(6);
  }
  update(dt) {
    const g = this.g, sim = g.sim, ui = g.app.ui, b = sim.builder;
    this.t += dt;
    let text = null, target = null;
    const touch = document.documentElement.classList.contains('is-touch');
    switch (this.step) {
      // the first build spot is pointed at from the start: on a phone in portrait it is usually off screen,
      // and new players took the glowing castle for it
      case 0:
      case 1: {
        const p = sim.pads.find((q) => q.id === 'a');
        target = p;
        this.moved += Math.hypot(b.vx, b.vz) * dt;
        if (this.step === 0 && this.moved > 2.5) this.go(1);
        const base = g.L.base;
        if (g.walk?.pad === p) text = t('tut.walking');
        else if (b.onPad === p) text = b.blocked ? t('tut.poor') : t('tut.building');
        else if (Math.hypot(b.x - base[0], b.z - base[1]) < 3.2) text = t('tut.castle');
        else text = this.step === 0 ? t(touch ? 'tut.moveTouch' : 'tut.moveKeys', { f: t(g.L.skin ? 'tut.foesX' : 'tut.foes') }) : t('tut.build');
        break;
      }
      case 2: text = t('tut.call'); if (this.t > 12) text = null; break;
      case 3:
        text = sim.coins.length ? t('tut.coins') : t('tut.auto');
        if (this.t > (g.opening ? 5 : 9)) this.go(4);
        break;
      case 4: {
        const p = sim.pads.find((q) => q.id === 'b');
        if (p.open && !p.tower && sim.gold >= sim.padAction(p)?.cost) {
          target = p;
          text = t(g.walk?.pad === p ? 'tut.walking' : b.onPad === p ? 'tut.building' : 'tut.second');
        }
        if (this.t > 20) this.go(5);
        break;
      }
      case 5: {
        const p = sim.pads.find((q) => q.id === 'a');
        if (p.tower && p.tower.lv === 0 && sim.gold >= sim.padAction(p)?.cost) { target = p; text = t('tut.upgrade'); }
        if (this.t > 25) this.go(6);
        break;
      }
      case 6: {
        const m = sim.pads.find((q) => q.id === 'm');
        if (m.open && !m.tower) { target = m; text = t('tut.mine'); }
        if (this.t > 18 || (m.tower)) this.go(7);
        break;
      }
      default: break;
    }
    ui.hint(text);
    if (target) {
      // the first time a spot is pointed at, the camera flies over to show it, then back to Tinker
      if (!this.shown.has(target.id)) { this.shown.add(target.id); g.showSpot(target.x, target.z); }
      const s = g.screen(target.x, 2.6, target.z);
      ui.marker(s.x, s.y, true, target);
    } else ui.marker(0, 0, false);
  }
}
