// Renders Poki submission images from the self-hosted build (dist/index.html, English UI) with a bot playing:
//   platforms/poki/submission/thumbnail.png         1024x1024 square, no UI or text (Poki: >= 628x628, text-free)
//   platforms/poki/submission/screenshot-<n>.png    1280x720 gameplay with the HUD (for the "Share your game" form)
// usage: npm run build && node tools/poki-assets.mjs [thumbnail screenshot-1 ...]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'platforms/poki/submission';
const FILE = 'file://' + path.resolve('dist/index.html');
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// [file, query, width, height, seconds of bot play, hide the UI]
const SHOTS = [
  ['thumbnail', 'level=2&bot=1&speed=3&skipIntro=1&q=high&zoom=0.5', 1024, 1024, 40, true],
  ['screenshot-1', 'level=2&bot=1&speed=3&skipIntro=1&q=high', 1280, 720, 40, false],
  ['screenshot-2', 'level=6&diff=normal&bot=1&speed=3&skipIntro=1&q=high', 1280, 720, 55, false],
  ['screenshot-3', 'level=5&bot=1&speed=4&skipIntro=1&q=high&zoom=0.9', 1280, 720, 70, false],
];
const only = process.argv.slice(2);
for (const [name, query, w, h, secs, bare] of SHOTS.filter((x) => !only.length || only.includes(x[0]))) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(`${FILE}?lang=en&${query}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await sleep(secs * 1000);
  if (bare) await page.addStyleTag({ content: '#ui { display: none !important; }' });
  await sleep(200);
  const file = path.join(OUT, name + '.png');
  await page.screenshot({ path: file });
  console.log(file, errs.length ? 'errors: ' + errs.join(' | ') : '');
  await page.close();
}
await browser.close();
