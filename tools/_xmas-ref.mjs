// scratch: reference shots of the Christmas level's characters for cover concepts
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('dist/index.html');
const OUT = process.argv[2] || '/tmp/xmas-ref';
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'],
});

async function open(w, h, level) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let q = [], now = 0;
    window.__manual = false;
    window.requestAnimationFrame = (cb) => (window.__manual ? (q.push(cb), 0) : raf(cb));
    window.__tick = (n) => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cbs = q; q = []; for (const cb of cbs) cb(now); } };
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
  return page;
}

const page = await open(1600, 900, 11);
await page.evaluate(() => {
  const g = __app.game, s = g.sim;
  s.gold = 1e6;
  for (const p of s.pads) p.open = true;
  for (const p of s.pads) { let a; while ((a = s.padAction(p)) && a.kind !== 'repair') s.doAction(p, a); }
  g.handleEvents();
  s.wave = 3; s.phase = 'prep'; s.startWave(); g.handleEvents();
  g.speed = 3;
});
await page.evaluate(() => __tick(200));
await page.evaluate(() => {
  const g = __app.game, s = g.sim;
  g.speed = 1;
  const P = s.lay.paths[0];
  const sp = (type, at, o = {}) => { const e = s.spawn(type, { s: P.length * at, p: 0, ...o }); g.handleEvents(); return e; };
  sp('krampus', 0.3, { chief: 'king', hpX: 80 });
  for (let i = 0; i < 3; i++) sp('gingerbread', 0.22 + i * 0.012);
  for (let i = 0; i < 3; i++) sp('elf', 0.25 + i * 0.012);
  sp('snowfoe', 0.2); sp('gift', 0.27); sp('reindeer', 0.24); sp('nutcracker', 0.33, { chief: 'mini', hpX: 50 });
  window.__k = s.enemies.find((e) => e.type === 'krampus');
});
await page.evaluate(() => __tick(20));
// close-up on Krampus with Tinker in front
await page.evaluate(() => {
  const g = __app.game, s = g.sim, k = window.__k;
  const b = s.builder; b.x = k.x + 2.4; b.z = k.z + 2.6; b.dir = Math.PI + 0.6; b.vx = b.vz = 0;
  g.hero.h.root.scale.setScalar(1.6);
  const rig = __app.rig;
  rig.update = function () { this.cam.position.set(k.x + 6, 3.2, k.z + 8); this.cam.lookAt(k.x + 0.6, 1.2, k.z + 0.8); };
  rig.cam.fov = 40; rig.cam.updateProjectionMatrix();
});
await page.evaluate(() => __tick(2));
await page.screenshot({ path: OUT + '-closeup.png' });
// the workshop from above
await page.evaluate(() => {
  const rig = __app.rig, s = __app.game.sim;
  rig.update = function () { this.cam.position.set(s.lay.W * 0.5, 22, s.lay.H + 16); this.cam.lookAt(s.lay.W * 0.5, 0, s.lay.H * 0.45); };
  rig.cam.fov = 45; rig.cam.updateProjectionMatrix();
});
await page.evaluate(() => __tick(2));
await page.screenshot({ path: OUT + '-wide.png' });
// Tinker portrait
await page.evaluate(() => {
  const g = __app.game, s = g.sim, b = s.builder;
  b.dir = 0;
  g.hero.h.root.scale.setScalar(1);
  const rig = __app.rig;
  rig.update = function () { this.cam.position.set(b.x, 1.4, b.z + 3.2); this.cam.lookAt(b.x, 0.7, b.z); };
  rig.cam.fov = 35; rig.cam.updateProjectionMatrix();
});
await page.evaluate(() => __tick(2));
await page.screenshot({ path: OUT + '-tinker.png' });
await browser.close();
console.log('done');
