// CrazyGames covers and silent preview videos, from the self-hosted build (debug params stay available).
//   cover-landscape.png  1920x1080     preview-landscape.mp4  same frame, then ~14s of play
//   cover-portrait.png   1080x1620     preview-portrait.mp4   (2:3, 1080 wide)
//   cover-square.png     800x800
// The video's first frame is the cover, so the hover preview starts on the thumbnail.
// usage: npm run build && node tools/crazygames-assets.mjs
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = 'platforms/crazygames/submission';
const FILE = 'file://' + path.resolve('dist/index.html');
const QUERY = 'lang=en&level=4&diff=normal&bot=1&speed=3&skipIntro=1&q=high&zoom=0.82';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// title only, no tagline: CrazyGames allows the game name and nothing else on a cover
async function dress(page, paused) {
  await page.evaluate((paused) => {
    document.getElementById('ui').style.display = 'none';
    document.getElementById('boot').style.display = 'none';
    document.documentElement.classList.add('in-ad');
    const css = document.createElement('style');
    css.textContent = 'html,body,*{cursor:none !important}';
    document.head.append(css);
    if (paused && window.__app?.game) { __app.paused = true; __app.game.paused = true; __app.game.speed = 1; }
    let title = document.getElementById('cover-title');
    if (!title) {
      title = document.createElement('div');
      title.id = 'cover-title';
      title.textContent = 'Cloudhold';
      document.getElementById('app').append(title);
    }
    const s = title.style;
    s.position = 'absolute'; s.zIndex = '80'; s.left = '0'; s.right = '0'; s.bottom = '6.5%';
    s.textAlign = 'center'; s.pointerEvents = 'none';
    s.fontFamily = '"Avenir Next", "Gill Sans", "Trebuchet MS", sans-serif';
    s.fontWeight = '800'; s.letterSpacing = '0.04em';
    s.fontSize = Math.round(Math.min(innerWidth, innerHeight) * 0.092) + 'px';
    s.color = '#fff6df';
    s.textShadow = '0 3px 0 #1c2a4a, 0 16px 30px rgba(0,0,0,.5)';
    let fade = document.getElementById('cover-fade');
    if (!fade) {
      fade = document.createElement('div');
      fade.id = 'cover-fade';
      document.getElementById('app').append(fade);
    }
    fade.style.cssText = 'position:absolute;inset:0;z-index:70;pointer-events:none;background:linear-gradient(transparent 62%, rgba(8,12,28,.62))';
  }, paused);
}

async function shoot(name, w, h, video) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(`${FILE}?${QUERY}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 });
  await sleep(22000); // bot builds and a wave is on the field; capture stays at 1x after this
  await dress(page, true);
  await sleep(200);
  const cover = path.join(OUT, name + '.png');
  await page.screenshot({ path: cover });
  console.log(cover, errs.length ? 'errors: ' + errs.slice(0, 3).join(' | ') : '');
  if (!video) { await page.close(); return; }

  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-frames-'));
  fs.copyFileSync(cover, path.join(frames, '00000.png'));
  const client = await page.createCDPSession();
  let n = 1;
  client.on('Page.screencastFrame', (f) => {
    const file = path.join(frames, String(n).padStart(5, '0') + '.jpg');
    n += 1;
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    client.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await page.evaluate(() => { if (window.__app?.game) { __app.paused = false; __app.game.paused = false; __app.game.speed = 1; } });
  const t0 = Date.now();
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: w, maxHeight: h, everyNthFrame: 2 });
  await sleep(14000);
  try { await client.send('Page.stopScreencast'); } catch { /* already stopped */ }
  await sleep(300);
  const secs = (Date.now() - t0) / 1000;
  const count = n - 1;
  const fps = Math.max(8, Math.min(30, Math.round(count / secs)));
  const mp4 = path.join(OUT, video);
  console.log(`encoding ${video}: ${count} frames in ${secs.toFixed(1)}s -> ${fps}fps`);
  execFileSync('swift', [path.resolve('tools/cg-mp4.swift'), path.resolve(mp4), String(fps), frames], { stdio: 'inherit' });
  fs.rmSync(frames, { recursive: true, force: true });
  await page.close();
}

await shoot('cover-square', 800, 800, null);
await shoot('cover-landscape', 1920, 1080, 'preview-landscape.mp4');
// the portrait video is 1080×1620; the cover CrazyGames asks for is the same frame at 800×1200
await shoot('cover-portrait', 1080, 1620, 'preview-portrait.mp4');
execFileSync('sips', ['-z', '1200', '800', path.join(OUT, 'cover-portrait.png')]);
await browser.close();
