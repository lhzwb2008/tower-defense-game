// End-to-end check of the GameDistribution build.
// A fake gdsdk stands in for html5.api.gamedistribution.com and records every call.
// usage: npm run build:gamedistribution && node tools/e2e-gamedistribution.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('platforms/gamedistribution/dist/index.html');
const SDK_URL = 'https://html5.api.gamedistribution.com/main.min.js';
const FAKE_SDK = `window.__gd = [];
window.gdsdk = {
  showAd() {
    __gd.push('showAd');
    const ev = window.GD_OPTIONS && GD_OPTIONS.onEvent;
    const q = new URLSearchParams(location.search);
    if (q.get('ads') === 'off') {
      if (ev) ev({ name: 'SDK_GAME_START' });
      return Promise.resolve();
    }
    if (ev) ev({ name: 'SDK_GAME_PAUSE' });
    window.__adMuted = !!(window.__app && __app.audio.muted);
    window.__adInput = !!(window.__app && __app.input.enabled);
    return new Promise((resolve) => setTimeout(() => {
      __gd.push('adDone');
      if (ev) ev({ name: 'SDK_GAME_START' });
      resolve();
    }, 400));
  },
};`;

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };

async function open(query = '', { blockSdk = false, languages = ['en-US', 'en'] } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.evaluateOnNewDocument((langs) => {
    Object.defineProperty(navigator, 'languages', { get: () => langs });
    Object.defineProperty(navigator, 'language', { get: () => langs[0] });
  }, languages);
  const errs = [], external = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 1280, height: 720 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u === SDK_URL) return blockSdk ? req.abort() : req.respond({ status: 200, contentType: 'application/javascript', body: FAKE_SDK });
    if (/^(file|data|blob):/.test(u)) return req.continue();
    external.push(u);
    req.abort();
  });
  await page.goto(FILE + query, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  return { page, errs, external };
}

const A = await open();
await sleep(800);
const boot = await A.page.evaluate(() => ({
  lang: document.documentElement.lang, title: document.title,
  menu: !!document.querySelector('.scr.menu'), demo: __app.game?.demo,
  acct: !!document.querySelector('.acct'), cloud: __app.cloud.available,
  fullVisible: [...document.querySelectorAll('[data-a=full]')].filter((b) => getComputedStyle(b).display !== 'none').length,
  gameId: window.GD_OPTIONS && GD_OPTIONS.gameId,
}));
check('menu first, so the Play click can run the pre-roll', boot.menu && boot.demo, JSON.stringify(boot));
check('English, no cloud login, no own fullscreen button', boot.lang === 'en' && boot.title === 'Cloudhold' && !boot.acct && !boot.cloud && boot.fullVisible === 0, JSON.stringify(boot));
check('game id placeholder is in the page', boot.gameId === 'YOUR_GD_GAME_ID', boot.gameId);
check('no requests outside the SDK', A.external.length === 0, JSON.stringify(A.external));

await A.page.click('[data-a=play]');
await sleep(200);
const mid = await A.page.evaluate(() => ({ ev: __gd.slice(), muted: window.__adMuted, input: window.__adInput }));
check('Play calls showAd and mutes while it runs', mid.ev[0] === 'showAd' && mid.muted === true && mid.input === false, JSON.stringify(mid));
await sleep(1200);
const after = await A.page.evaluate(() => ({ ev: __gd.slice(), level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused, muted: __app.audio.muted }));
check('the level starts after the ad', after.ev.join() === 'showAd,adDone' && after.level === 1 && !after.demo && !after.paused && !after.muted, JSON.stringify(after));
check('no page errors', A.errs.length === 0, JSON.stringify(A.errs.slice(0, 5)));
await A.page.browserContext().close();

const B = await open('?ads=off');
await sleep(600);
await B.page.click('[data-a=play]');
await sleep(800);
const skipped = await B.page.evaluate(() => ({ ev: __gd.slice(), level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused }));
check('no ad fill still starts the level', skipped.ev.join() === 'showAd' && skipped.level === 1 && !skipped.demo && !skipped.paused, JSON.stringify(skipped));
await B.page.browserContext().close();

const D = await open('?level=5&bot=1&view=models');
await sleep(600);
const dbg = await D.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, viewer: !!__app.viewer }));
check('debug URL switches are ignored', dbg.level === 1 && dbg.demo === true && !dbg.viewer, JSON.stringify(dbg));
await D.page.browserContext().close();

const X = await open('', { blockSdk: true });
await sleep(600);
await X.page.click('[data-a=play]');
await sleep(800);
const blocked = await X.page.evaluate(() => ({ sdk: typeof window.gdsdk, level: __app.game?.L.id, state: __app.game?.state, paused: __app.paused }));
check('ad blocker: game still boots and plays', blocked.sdk === 'undefined' && blocked.level === 1 && !blocked.paused && (blocked.state === 'play' || blocked.state === 'intro'), JSON.stringify(blocked));
const blockedErrs = X.errs.filter((e) => !/ERR_FAILED|net::/.test(e));
check('ad blocker: no page errors', blockedErrs.length === 0, JSON.stringify(blockedErrs.slice(0, 5)));
await X.page.browserContext().close();

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
