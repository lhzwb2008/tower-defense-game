// Plays a level to the result screen in the real page with the bot at high speed; reports errors and frame stats.
// usage: node tools/soak.mjs <level> <diff> [speed=9] [maxSeconds=300]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
const [lv = '5', diff = 'hard', speed = '9', maxS = '300'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.setViewport({ width: 1280, height: 720 });
await page.goto('file://' + path.resolve('dist/index.html') + `?level=${lv}&diff=${diff}&skipIntro=1&bot=1&speed=${speed}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true');
const t0 = Date.now();
let res = null;
while (Date.now() - t0 < +maxS * 1000) {
  await new Promise((r) => setTimeout(r, 2000));
  res = await page.evaluate(() => { const g = __app.game, s = g.sim; return { over: !!g.over, result: s.result, wave: s.wave, waves: s.waves, lives: s.lives, stats: s.stats, screen: !!document.querySelector('.result.in'), frames: window.__frames, errors: window.__errors }; });
  if (res.screen) break;
}
await page.screenshot({ path: `shots/soak_${lv}_${diff}.png` });
const secs = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ level: +lv, diff, secs: +secs.toFixed(0), fps: +(res.frames / secs).toFixed(1), ...res }));
console.log(errs.length ? errs.join('\n') : 'no page errors');
await browser.close();
process.exit(res && res.screen && !errs.length && !res.errors.length ? 0 : 1);
