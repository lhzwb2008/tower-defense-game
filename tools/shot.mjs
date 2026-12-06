// Headless Chrome screenshots of dist/index.html with console error capture.
// usage: node tools/shot.mjs <name> "<query>" [width height dpr mobile] [--wait ms] [--eval js]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const wait = +opt('--wait', 2500);
const evals = [];
for (let i = args.indexOf('--eval'); i >= 0; i = args.indexOf('--eval')) { evals.push(args[i + 1]); args.splice(i, 2); }
const [name = 'shot', query = '', w = 1280, h = 720, dpr = 1, mobile = '0'] = args;
const url = 'file://' + path.resolve('dist/index.html') + (query ? '?' + query : '');
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) || /\[game\]/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mobile === '1', hasTouch: mobile === '1' });
await page.goto(url, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, wait));
for (const e of evals) {
  try { const r = await page.evaluate(e); if (r !== undefined) console.log('eval:', JSON.stringify(r).slice(0, 2000)); } catch (err) { logs.push('[eval] ' + err.message); }
  await new Promise((r) => setTimeout(r, 600));
}
const info = await page.evaluate(() => ({ frames: window.__frames, ready: window.__ready, gl: (() => { try { const c = document.createElement('canvas').getContext('webgl2'); const e = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch { return '?'; } })() }));
fs.mkdirSync('shots', { recursive: true });
await page.screenshot({ path: `shots/${name}.png` });
console.log(JSON.stringify(info));
console.log(logs.slice(0, 30).join('\n') || 'no console errors');
await browser.close();
