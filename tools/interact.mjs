// Drives the real input path: drag-joystick to pad 'a' on level 1, stand to build, press HUD buttons.
import puppeteer from 'puppeteer-core';
import path from 'node:path';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.setViewport({ width: 1280, height: 720 });
await page.goto('file://' + path.resolve('dist/index.html') + '?level=1&skipIntro=1', { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 2500));
const st = () => page.evaluate(() => { const s = __app.game.sim, b = s.builder; return { x: +b.x.toFixed(2), z: +b.z.toFixed(2), gold: s.gold, phase: s.phase, wave: s.wave, built: s.pads.filter((p) => p.tower).map((p) => p.id + p.tower.lv), dwell: +b.dwell.toFixed(2), onPad: b.onPad && b.onPad.id }; });
console.log('start', await st());
// steer with a held mouse drag (virtual joystick) toward pad a
const target = await page.evaluate(() => { const p = __app.game.sim.pads.find((q) => q.id === 'a'); return { x: p.x, z: p.z }; });
await page.mouse.move(640, 500);
await page.mouse.down();
for (let i = 0; i < 80; i++) {
  const s = await st();
  const dx = target.x - s.x, dz = target.z - s.z, d = Math.hypot(dx, dz);
  if (d < 0.35) break;
  const k = Math.min(1, d / 1.2) * 60;
  await page.mouse.move(640 + (dx / d) * k, 500 + (dz / d) * k);
  await new Promise((r) => setTimeout(r, 80));
}
await page.mouse.up();
console.log('arrived', await st());
await new Promise((r) => setTimeout(r, 1500));
console.log('dwelling', await st());
await page.screenshot({ path: 'shots/interact_dwell.png' });
await new Promise((r) => setTimeout(r, 2500));
console.log('after 4s', await st());
// press the HUD call button
const call = await page.$('.hud .call');
const vis = await page.evaluate((el) => getComputedStyle(el).display !== 'none', call);
console.log('call button visible', vis);
await call.click();
await new Promise((r) => setTimeout(r, 1500));
console.log('after call', await st());
await page.click('.hud [data-a=speed]');
console.log('speed', await page.evaluate(() => __app.game.speed));
await page.click('.hud [data-a=pause]');
await new Promise((r) => setTimeout(r, 400));
console.log('paused', await page.evaluate(() => __app.paused), await page.evaluate(() => !!document.querySelector('.scr.in .panel')));
await page.screenshot({ path: 'shots/interact_pause.png' });
await page.click('[data-a=resume]');
await new Promise((r) => setTimeout(r, 400));
console.log('resumed', await page.evaluate(() => !__app.paused));
const info = await page.evaluate(() => { const i = __app.gfx.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, programs: i.programs.length }; });
console.log('render info', info);
console.log(errs.length ? errs.join('\n') : 'no errors');
await browser.close();
