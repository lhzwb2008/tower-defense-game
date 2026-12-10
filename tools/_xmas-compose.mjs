// scratch: lay the Cloudhold title over generated Christmas covers
// usage: node tools/_xmas-compose.mjs <jobs.json>
// jobs: [{ src, out, w, h, title: fraction of min(w,h), x, y, anchor: start|middle|end, zone: 'landscape'|'square'|'portrait'|null }]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--allow-file-access-from-files'] });
const ZONE = { landscape: [0.4, 0.19], square: [0.35, 0.29], portrait: [0.4, 0.09] };

for (const j of jobs) {
  const page = await browser.newPage();
  await page.setViewport({ width: j.w, height: j.h, deviceScaleFactor: 1 });
  const fs_ = Math.round(Math.min(j.w, j.h) * j.title);
  const sw = Math.round(fs_ * 0.16), dy = Math.round(fs_ * 0.07);
  const x = Math.round(j.w * j.x), y = Math.round(j.h * j.y + fs_ * 0.95);
  const font = `font-family="Arial Rounded MT Bold, Avenir Next, sans-serif" font-weight="900" font-size="${fs_}" letter-spacing="${-fs_ * 0.01}"`;
  const txt = (a, b, attrs = '') => `<text x="${x}" y="${y}" text-anchor="${j.anchor}" ${font} ${attrs}><tspan ${a}>Cloud</tspan><tspan ${b}>hold</tspan></text>`;
  const ink = (c) => `fill="${c}" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"`;
  const z = j.zone && ZONE[j.zone];
  const html = `<!doctype html><html><body style="margin:0;width:${j.w}px;height:${j.h}px;overflow:hidden;background:#000">
  <img src="data:image/${j.src.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(j.src).toString('base64')}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${j.pos || 'center'}">
  <svg width="${j.w}" height="${j.h}" style="position:absolute;inset:0;filter:drop-shadow(0 ${Math.round(fs_ * 0.06)}px ${Math.round(fs_ * 0.09)}px rgba(0,0,0,.5))">
    <defs><linearGradient id="ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dcecff"/><stop offset="1" stop-color="#8cc0ff"/></linearGradient>
    <linearGradient id="tb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c8"/><stop offset=".5" stop-color="#ffcf33"/><stop offset="1" stop-color="#ff8a12"/></linearGradient></defs>
    ${j.title ? `<g transform="translate(0 ${dy})">${txt('', '', ink('#0b1430'))}</g>${txt('', '', ink('#13204a'))}${txt('fill="url(#ta)"', 'fill="url(#tb)"')}` : ''}
  </svg>
  ${j.showZone && z ? `<div style="position:absolute;left:0;top:0;width:${z[0] * 100}%;height:${z[1] * 100}%;background:rgba(120,90,255,.55);border-bottom-right-radius:18px"></div>` : ''}
  </body></html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: j.out, type: j.out.endsWith('.jpg') ? 'jpeg' : 'png', ...(j.out.endsWith('.jpg') ? { quality: 90 } : {}) });
  await page.close();
  console.log(j.out);
}
await browser.close();
