// Store art for every portal, rendered in-engine from the self-hosted build (debug params and window.__app):
// a staged key-art scene (Tinker raising a tower, a goblin horde, a boss) with the stylised title, and
// silent preview videos that open on that exact frame and then cut through real play.
//   crazygames/submission  cover-landscape.png 1920x1080, cover-portrait.png 800x1200, cover-square.png 800x800,
//                          preview-landscape.mp4 1920x1080, preview-portrait.mp4 1080x1620
//   playgama/submission    cover-landscape.png 1920x1080, cover-portrait.png 1080x1920, cover-square.png 800x800
//   gamepix/submission     cover.jpg 1360x850, icon.jpg 256x256
// The clock is stepped by hand (1/60 s a tick, every 2nd tick a 30 fps frame), so the videos play at real
// speed however slow the capture is: CrazyGames asks for no fast-forwarding, they speed it up a bit themselves.
// usage: npm run build && node tools/store-art.mjs [covers | covers-cg | covers-other] [videos | video-landscape | video-portrait]
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FILE = 'file://' + path.resolve('dist/index.html');
const CG = 'platforms/crazygames/submission', PG = 'platforms/playgama/submission', GP = 'platforms/gamepix/submission';
const FPS = 30;
const only = new Set(process.argv.slice(2));
const want = (k) => !only.size || only.has(k);

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'],
});

// the title as on the boot screen (Cloud white-blue, hold gold), with a heavy outline so it reads small
function titleSvg(W, fs, right = false) {
  const sw = Math.round(fs * 0.16), dy = Math.round(fs * 0.07), H = Math.round(fs * 1.5), y = Math.round(fs * 1.05);
  const font = `font-family="Arial Rounded MT Bold, Avenir Next, sans-serif" font-weight="900" font-size="${fs}" letter-spacing="${-fs * 0.01}"`;
  const at = right ? `x="${Math.round(W * 0.96)}" text-anchor="end"` : `x="${W / 2}" text-anchor="middle"`;
  const txt = (a, b, attrs = '') => `<text ${at} y="${y}" ${font} ${attrs}><tspan ${a}>Cloud</tspan><tspan ${b}>hold</tspan></text>`;
  const ink = (c) => `fill="${c}" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="width:${W}px;height:${H}px;display:block;overflow:visible">
    <defs><linearGradient id="ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dcecff"/><stop offset="1" stop-color="#8cc0ff"/></linearGradient>
    <linearGradient id="tb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c8"/><stop offset=".5" stop-color="#ffcf33"/><stop offset="1" stop-color="#ff8a12"/></linearGradient></defs>
    <g transform="translate(0 ${dy})">${txt('', '', ink('#0b1430'))}</g>${txt('', '', ink('#13204a'))}${txt('fill="url(#ta)"', 'fill="url(#tb)"')}</svg>`;
}

// a page with the clock under our control: requestAnimationFrame callbacks only run on tick()
async function open(w, h, level) {
  const page = await browser.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let q = [], now = 0;
    window.__manual = false;
    window.requestAnimationFrame = (cb) => (window.__manual ? (q.push(cb), 0) : raf(cb));
    window.__tick = (n) => {
      for (let i = 0; i < n; i++) {
        now += 1000 / 60;
        const cbs = q; q = [];
        for (const cb of cbs) cb(now);
      }
    };
    window.__startManual = () => { now = performance.now(); window.__manual = true; };
  });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(`${FILE}?lang=en&level=${level}&diff=normal&skipIntro=1&q=high`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 });
  await page.evaluate(() => {
    __startManual();
    __app.gfx.autoScale = false; __app.gfx.scale = 1; __app.gfx.resize(true);
    document.getElementById('boot').style.display = 'none';
    const css = document.createElement('style');
    css.textContent = '#ui{display:none !important} html,body,*{cursor:none !important}';
    document.head.append(css);
  });
  await page.evaluate(() => __tick(30));
  page.tick = (n) => page.evaluate((n) => __tick(n), n);
  return page;
}

// shared staging helpers, installed into the page
const HELPERS = () => {
  const g = __app.game, s = g.sim;
  window.__S = {
    g, s,
    // build every open spot up to maxLv (all the way when null), except the ones listed
    build(skip = [], maxLv = null) {
      s.gold = 1e6;
      for (const p of s.pads) p.open = true;
      for (const p of s.pads) {
        if (skip.includes(p.id)) continue;
        let a;
        while ((a = s.padAction(p)) && a.kind !== 'repair' && (maxLv == null || a.lv <= maxLv)) s.doAction(p, a);
      }
      g.handleEvents();
    },
    wave(n) { s.wave = n - 1; s.phase = 'prep'; s.startWave(); g.handleEvents(); },
    spawn(type, at, o = {}) { const P = s.lay.paths[o.p || 0]; const e = s.spawn(type, { s: P.length * at, p: o.p || 0, ...o }); g.handleEvents(); return e; },
    hero(x, z, dir) { const b = s.builder; b.x = x; b.z = z; b.dir = dir; b.vx = b.vz = 0; },
    // a stand-in for the bot: steer Tinker with fn(dt) -> {x, z}
    steer(fn) { g.bot = { update: (dt) => { const v = fn(dt) || { x: 0, z: 0 }; s.input.x = v.x; s.input.z = v.z; } }; },
    // bosses drawn bigger, without the white hit flash (a cover catches it half the time)
    bigBoss(k) {
      const L = g.enemyL, so = L.scaleOf.bind(L), up = L.update.bind(L);
      L.scaleOf = (e) => so(e) * (e.big ? k : 1);
      L.update = (dt, en, t) => { for (const e of en) if (e.big) e.flash = 0; return up(dt, en, t); };
    },
    noMarkers() { const up = g.updatePads.bind(g); g.updatePads = (dt) => { up(dt); g.world.hideMarkers(); }; },
    cam(px, py, pz, lx, ly, lz, fov) {
      const rig = __app.rig;
      rig.target.set(lx, 0, lz);
      if (fov) { rig.cam.fov = fov; rig.cam.updateProjectionMatrix(); }
      rig.update = function () { this.cam.position.set(px, py, pz); this.cam.lookAt(lx, ly, lz); };
    },
  };
};

// ---------------------------------------------------------------- the key-art scene
// level 2 (sunny farm): Tinker on the cannon spot by the road, hammering; goblins and beetles on the road
// behind him, a maxed arrow tower, and the Lava Lord (level 9's boss) coming round the bend
// CrazyGames badges its tiles in a top-left label zone (16:9 40%x19%, 1:1 35%x29%, 2:3 40%x9%):
// on its covers the title sits to the right of it, or below it
const FRAMING = {
  landscape: { cam: [10.2, 3.0, 31, 10.6, 2.4, 19.5], fov: 38, title: 0.17 },
  cgLandscape: { cam: [10.2, 3.0, 31, 10.6, 2.4, 19.5], fov: 38, title: 0.15, right: true },
  wide: { cam: [10.2, 3.0, 31, 10.6, 2.4, 19.5], fov: 40, title: 0.17 },
  square: { cam: [6.5, 3.0, 30.5, 11.2, 2.7, 19.5], fov: 44, title: 0.15 },
  cgSquare: { cam: [6.5, 3.0, 30.5, 11.2, 2.7, 19.5], fov: 44, title: 0.12, right: true },
  portrait: { cam: [5.6, 2.8, 30.2, 11.6, 3.4, 19.2], fov: 50, title: 0.135, top: '10%' },
  tall: { cam: [6.0, 3.2, 30.0, 11.6, 1.6, 19.2], fov: 58, title: 0.16 },
};
async function keyArt(page, kind) {
  const F = FRAMING[kind];
  await page.evaluate(HELPERS);
  await page.evaluate(() => {
    const { g, s } = __S;
    __S.build(['d']);
    __S.wave(5);
    g.speed = 4;
  });
  await page.tick(300); // 20 s of the wave at 4x, so the field is busy
  await page.evaluate((F) => {
    const { g, s } = __S;
    g.speed = 1;
    s.gold = 1e6;
    __S.spawn('lavaLord', 0.57, { chief: 'king', hpX: 60 });
    for (let i = 0; i < 4; i++) __S.spawn('goblin', 0.43 + i * 0.012);
    for (let i = 0; i < 4; i++) __S.spawn('beetle', 0.46 + i * 0.008);
    __S.hero(9.5, 23.4, -0.6);
    g.hero.h.root.scale.setScalar(2.0);
    __S.bigBoss(1.7);
    __S.noMarkers();
    __S.cam(...F.cam, F.fov);
  }, F);
  await page.tick(40);
  // the hammer at the top of its swing (HeroView: swing phase = t * 2.6)
  await page.evaluate(() => { const h = __S.g.hero; h.t = Math.ceil(h.t * 2.6) / 2.6 + 0.02; });
  await page.tick(1);
  const [w, h] = await page.evaluate(() => [innerWidth, innerHeight]);
  await page.evaluate((svg, top) => {
    const el = document.createElement('div');
    el.id = 'cover-title';
    el.style.cssText = `position:absolute;left:0;right:0;top:${top};z-index:90;pointer-events:none;filter:drop-shadow(0 8px 14px rgba(0,0,0,.45))`;
    el.innerHTML = svg;
    document.getElementById('app').append(el);
  }, titleSvg(w, Math.round(Math.min(w, h) * F.title), F.right), F.top || (h > w ? '4%' : '3%'));
}

async function cover(kind, w, h, outs) {
  const page = await open(w, h, 2);
  await keyArt(page, kind);
  for (const [file, rw, rh] of outs) {
    const tmp = path.join(os.tmpdir(), 'cloudhold-cover.png');
    await page.screenshot({ path: tmp });
    if (rw && (rw !== w || rh !== h)) execFileSync('sips', ['-z', String(rh), String(rw), tmp], { stdio: 'ignore' });
    if (file.endsWith('.jpg')) execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', tmp, '--out', file], { stdio: 'ignore' });
    else fs.copyFileSync(tmp, file);
    console.log(file, page.errs.length ? 'errors: ' + page.errs.slice(0, 3).join(' | ') : '');
  }
  return page;
}

// ---------------------------------------------------------------- video
class Reel {
  constructor() { this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudhold-reel-')); this.n = 0; }
  async grab(page) { await page.screenshot({ path: path.join(this.dir, String(this.n++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 }); }
  // secs of play at 30 fps; each() runs before every frame with the time into the clip
  async run(page, secs, each) {
    const n = Math.round(secs * FPS);
    for (let i = 0; i < n; i++) {
      if (each) await each(i / FPS);
      await page.tick(2);
      await this.grab(page);
    }
  }
  encode(file) {
    execFileSync('swift', [path.resolve('tools/cg-mp4.swift'), path.resolve(file), String(FPS), this.dir], { stdio: 'inherit' });
    fs.rmSync(this.dir, { recursive: true, force: true });
  }
}

// a level in progress under the game's own follow camera
async function playScene(w, h, level, setup, zoom) {
  const page = await open(w, h, level);
  await page.evaluate(HELPERS);
  await page.evaluate(setup);
  await page.evaluate((z) => { __app.rig.zoom = z; }, zoom);
  return page;
}

async function video(kind, w, h, file) {
  const reel = new Reel();
  // 1. the cover, coming to life: the cannon finishes, the title fades out
  let page = await open(w, h, 2);
  await keyArt(page, kind);
  await reel.grab(page);
  await reel.run(page, 3.2, async (t) => {
    if (t > 1.0) await page.evaluate((o) => { document.getElementById('cover-title').style.opacity = String(o); }, Math.max(0, 1 - (t - 1.0) / 0.35));
  });
  await page.close();

  // 2. the core loop: run to an empty spot while the wave comes, stand, a tower rises and opens fire
  page = await playScene(w, h, 4, () => {
    const { g, s } = __S;
    __S.build(['a', 'b'], 1);
    __S.wave(4);
    g.speed = 3;
  }, 0.55);
  await page.tick(240);
  await page.evaluate(() => {
    const { g, s } = __S;
    g.speed = 1;
    s.gold = 1e6;
    const p = s.pads.find((q) => q.id === 'a');
    __S.hero(p.x + 2.2, p.z + 1.6, -2);
    g.rig.snap(p.x + 1, p.z + 0.8);
    __S.steer(() => { const b = s.builder; if (b.onPad === p) return null; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); return d < 0.25 ? null : { x: dx / d, z: dz / d }; });
    for (let i = 0; i < 6; i++) __S.spawn('knight', 0.16 + i * 0.012);
  });
  await reel.run(page, 4.8);
  await page.close();

  // 3. the big fight: the snow level's last wave against maxed towers, a meteor on the front, then a freeze
  page = await playScene(w, h, 3, () => {
    const { g, s } = __S;
    __S.build([]);
    __S.wave(8);
    g.speed = 3;
  }, 0.85);
  await page.tick(150);
  await page.evaluate(() => {
    const { g, s } = __S;
    g.speed = 1;
    // the meteor falls on the enemy closest to the castle by route left: frame that one
    const e = s.enemies.filter((q) => q.alive).reduce((a, b) => (!a || b.path.length - b.s < a.path.length - a.s ? b : a), null);
    const tx = e ? e.x : s.lay.W / 2, tz = e ? e.z : s.lay.H / 2;
    __S.hero(tx + 2.2, tz + 2.2, Math.PI);
    g.rig.snap(tx, tz);
    s.items[0] = 'meteor'; s.items[1] = 'freeze';
  });
  await reel.run(page, 4.6, async (t) => {
    if (Math.abs(t - 1.0) < 0.01) await page.evaluate(() => __S.g.useItem(0));
    if (Math.abs(t - 2.8) < 0.01) await page.evaluate(() => __S.g.useItem(1));
  });
  await page.close();

  // 4. the boss: the Shadow Dragon over the throne, brought down by maxed towers, Tinker cheering
  page = await playScene(w, h, 10, () => {
    const { g, s } = __S;
    __S.build([]);
    g.speed = 1;
  }, 0.9);
  await page.evaluate(() => {
    const { g, s } = __S;
    __S.wave(6);
    __S.bigBoss(1.25);
    const d = __S.spawn('dragon', 0);
    d.s = d.path.length * 0.42;
    s.placeEnemy(d);
    __S.dragon = d;
    __S.hero(d.x + 1.5, d.z + 3.2, Math.PI);
    g.rig.snap(d.x + 1, d.z + 1);
    g.camLock = [d.x + 1.5, d.z + 1];
  });
  await reel.run(page, 4.0, async (t) => {
    if (Math.abs(t - 2.0) < 0.01) await page.evaluate(() => { const d = __S.dragon; if (d.alive) d.hp = Math.min(d.hp, 1); });
    if (Math.abs(t - 2.3) < 0.01) await page.evaluate(() => { __S.g.hero.cheer = 1.6; });
  });
  await page.close();

  reel.encode(file);
}

for (const d of [CG, PG, GP]) fs.mkdirSync(d, { recursive: true });
if (want('covers') || want('covers-cg')) {
  await (await cover('cgLandscape', 1920, 1080, [[path.join(CG, 'cover-landscape.png')]])).close();
  await (await cover('cgSquare', 800, 800, [[path.join(CG, 'cover-square.png')]])).close();
  await (await cover('portrait', 1080, 1620, [[path.join(CG, 'cover-portrait.png'), 800, 1200]])).close();
}
if (want('covers') || want('covers-other')) {
  await (await cover('landscape', 1920, 1080, [[path.join(PG, 'cover-landscape.png')]])).close();
  await (await cover('wide', 1360, 850, [[path.join(GP, 'cover.jpg')]])).close();
  await (await cover('square', 800, 800, [[path.join(PG, 'cover-square.png')], [path.join(GP, 'icon.jpg'), 256, 256]])).close();
  await (await cover('tall', 1080, 1920, [[path.join(PG, 'cover-portrait.png')]])).close();
}
if (want('videos') || want('video-landscape')) await video('cgLandscape', 1920, 1080, path.join(CG, 'preview-landscape.mp4'));
if (want('videos') || want('video-portrait')) await video('portrait', 1080, 1620, path.join(CG, 'preview-portrait.mp4'));
await browser.close();
