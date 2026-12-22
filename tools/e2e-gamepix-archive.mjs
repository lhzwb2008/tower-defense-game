// Optional network smoke test. Exercise the ZIP with GamePix's real public SDK.
// Only a loopback test frame is used. No publisher session, live player or ads.
import './check-gamepix.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const zip = resolve(process.argv[2] || 'platforms/gamepix/release/cloudhold-gamepix.zip');
const pageBody = execFileSync('unzip', ['-p', zip, 'index.html'], { maxBuffer: 4 * 1024 ** 2 });
const sdk = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';
const parent = `<!doctype html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style>
  <script>
    window.events = [];
    addEventListener('message', e => {
      if (e.source !== document.querySelector('iframe')?.contentWindow) return;
      const value = e.data;
      if (typeof value?.type === 'string') events.push([value.type, value.percentage]);
    });
  </script><iframe src="/release/index.html"></iframe>`;
const server = createServer((request, response) => {
  const path = request.url;
  if (path !== '/' && path !== '/release/index.html') return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(path === '/' ? parent : pageBody);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}/`;
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, timeout: 120000, args: ['--use-angle=metal', '--enable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({width: 1280, height: 720});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u === sdk || u.startsWith(base) || /^(data|blob):/.test(u)) return req.continue();
    return req.abort();
  });
  page.on('requestfailed', req => { if (req.url() === sdk) console.error(req.failure()?.errorText); });
  const loaded = page.waitForResponse(r => r.url() === sdk, { timeout: 32000 }).catch(() => null);
  await page.goto(base, { timeout: 40000, waitUntil: 'load' });
  const result = await loaded;
  assert(result?.ok(), `GamePix SDK download failed, HTTP ${result?.status() ?? 'unavailable'}`);
  const game = page.frames().find(f => f.url() === base + 'release/index.html');
  await game.waitForFunction(() => window.__ready && document.querySelector('.menu.in [data-a=daily]') && document.querySelector('#boot.done'));
  assert(await game.evaluate(() => typeof window.GamePix?.lifecycle?.loaded === 'function' && typeof window.GamePix?.lifecycle?.gameStart === 'function'));
  await page.waitForFunction(() => events.some(([type]) => type === 'LOADED'), { timeout: 12000 });
  const menu = await page.evaluate(() => events);
  assert.deepEqual(menu.filter(([type]) => type === 'LOADING').map(([,p]) => p).filter(p => p > 0), [10, 30, 55, 75, 100]);
  assert(!menu.some(([type]) => type === 'GAME_START'));
  console.log('Real SDK HTTP', result.status(), 'Menu ready', menu.map(([type]) => type).join(', '));
  await game.click('.menu.in [data-a=daily]');
  await game.waitForSelector('.expedition.in [data-a=start-daily]', { visible: true });
  await game.click('.expedition.in [data-a=start-daily]');
  await game.waitForFunction(() => __app.game.L.daily && __app.game.state === 'play');
  assert.equal(await game.evaluate(() => __app.game.sim.waves), 3);
  await game.waitForSelector('.hud .marker:not(.hidden)', { visible: true });
  await game.click('.hud .marker:not(.hidden)');
  await game.waitForFunction(() => !!__app.game.sim.pads[0].tower);
  await game.click('.hud [data-a=call]');
  await game.waitForFunction(() => __app.playing && __app.game.sim.wave === 1);
  await page.keyboard.press('KeyP');
  await game.waitForFunction(() => __app.paused);
  await page.keyboard.press('KeyP');
  await game.waitForFunction(() => !__app.paused);
  await page.waitForFunction(() => events.some(([type]) => type === 'GAME_START'), { timeout: 12000 });
  const calls = await page.evaluate(() => events.map(([name]) => name));
  assert.deepEqual(calls.filter(name => ['LOADED', 'GAME_START'].includes(name)), ['LOADED', 'GAME_START']);
  assert(!calls.some(name => name === 'ERROR' || name === 'WARNING'), calls.join(', '));
  console.log('Daily Defense, tower, wave, pause, resume OK', calls.join(', '));
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
}
