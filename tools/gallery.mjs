// Screenshots every level (wide view) in one browser session -> shots/gallery_N.png
import puppeteer from 'puppeteer-core';
import path from 'node:path';
const levels = process.argv[2] ? process.argv[2].split(',').map(Number) : [1,2,3,4,5,6,7,8,9,10];
const extra = process.argv[3] || 'zoom=2.1';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.setViewport({ width: 960, height: 540 });
for (const id of levels) {
  await page.goto('file://' + path.resolve('dist/index.html') + `?level=${id}&skipIntro=1&q=high&${extra}`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 3500));
  await page.screenshot({ path: `shots/gallery_${id}.png` });
}
console.log(errs.length ? errs.slice(0, 10).join('\n') : 'no errors');
await browser.close();
