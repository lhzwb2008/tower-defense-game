// Several screenshots from one headless session (e.g. a bot-played level over time).
// usage: node tools/seq.mjs <name> "<query>" [w h dpr mobile] --at 8,16,30 [--eval js] [--when js]
//   --when: a JS predicate polled every 250 ms; one extra shot "<name>_when" is taken the first time it is true
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const at = opt('--at', '10').split(',').map(Number);
const ev = opt('--eval', null);
const when = opt('--when', null);
const [name = 'seq', query = '', w = 1280, h = 720, dpr = 1, mobile = '0'] = args;
const url = 'file://' + path.resolve('dist/index.html') + (query ? '?' + query : '');
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mobile === '1', hasTouch: mobile === '1' });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 30000 });
if (ev) await page.evaluate(ev);
fs.mkdirSync('shots', { recursive: true });
const t0 = Date.now();
let whenDone = !when;
for (const sec of at) {
  while (Date.now() - t0 < sec * 1000) {
    if (!whenDone && await page.evaluate(when)) { whenDone = true; await page.screenshot({ path: `shots/${name}_when.png` }); console.log(`when-shot at ${((Date.now() - t0) / 1000).toFixed(1)}s`); }
    await new Promise((r) => setTimeout(r, 250));
  }
  await page.screenshot({ path: `shots/${name}_${sec}.png` });
  const s = await page.evaluate(() => { const g = window.__app.game; const s = g && g.sim; return s ? { wave: s.wave, phase: s.phase, lives: s.lives, gold: Math.floor(s.gold), broken: s.pads.filter((p) => p.tower && p.tower.broken).length, chests: s.chests.length, buffs: s.buffs, stats: s.stats } : null; });
  console.log(`${sec}s`, JSON.stringify(s));
}
console.log(logs.slice(0, 30).join('\n') || 'no console errors', JSON.stringify(await page.evaluate(() => window.__errors)));
await browser.close();
