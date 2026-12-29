// End-to-end check of the GamePix build.
// A fake GamePix SDK stands in for integration.gamepix.com and records every call.
// usage: npm run build:gamepix && node tools/e2e-gamepix.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('platforms/gamepix/dist/index.html');
const SDK_URL = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';
const FAKE_SDK = `window.__gp = [];
const q = new URLSearchParams(location.search);
const listeners = window.__gpListeners = {};
window.GamePix = {
  lang() { return q.get('locale') || 'en'; },
  lifecycle: {
    loading(p) { __gp.push('loading:' + p); },
    loaded() { __gp.push('loaded'); return Promise.resolve(); },
    gameStart() { __gp.push('gameStart'); return true; },
  },
  events: {
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); __gp.push('on:' + name); },
    off() {},
  },
  ads: {
    interstitial() {
      __gp.push('interstitial');
      if (q.get('ads') === 'off') return Promise.resolve({ success: false });
      (listeners.pause || []).forEach((fn) => fn());
      window.__adMuted = !!(window.__app && __app.audio.muted);
      window.__adInput = !!(window.__app && __app.input.enabled);
      return new Promise((resolve) => setTimeout(() => {
        (listeners.resume || []).forEach((fn) => fn());
        __gp.push('interstitialDone');
        resolve({ success: true });
      }, 400));
    },
  },
};`;

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };

async function open(query = '', { blockSdk = false, languages = ['zh-CN', 'zh'] } = {}) {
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

const A = await open('?locale=en');
await sleep(800);
const boot = await A.page.evaluate(() => ({
  lang: document.documentElement.lang, title: document.title, level: __app.game?.L.id, demo: __app.game?.demo,
  acct: !!document.querySelector('.acct'), cloud: __app.cloud.available,
  fullVisible: [...document.querySelectorAll('[data-a=full]')].filter((b) => getComputedStyle(b).display !== 'none').length,
  menu: !!document.querySelector('.scr.menu'),
  xmas: document.querySelector('[data-a=xmas]')?.textContent || '',
  ev: __gp.slice(),
}));
check('SDK locale, welcome menu, no cloud or fullscreen', boot.lang === 'en' && boot.title === 'Cloudhold' && boot.menu && boot.demo === true && /Christmas Challenge/.test(boot.xmas) && /Live event/.test(boot.xmas) && !boot.acct && !boot.cloud && boot.fullVisible === 0, JSON.stringify(boot));
check('pause and resume are registered, loaded fired, gameStart has not', boot.ev.includes('on:pause') && boot.ev.includes('on:resume') && boot.ev.includes('loaded') && !boot.ev.includes('gameStart'), JSON.stringify(boot.ev));
check('load progress reaches 100 once, then loaded', boot.ev.filter(e => e.startsWith('loading:') || e === 'loaded').join() === 'loading:0,loading:10,loading:30,loading:55,loading:75,loading:100,loaded');
check('no requests outside the SDK', A.external.length === 0, JSON.stringify(A.external));
await A.page.click('[data-a=play]');
await sleep(900);
await A.page.waitForFunction(() => __app.game.state === 'play');
check('no gameStart on intro or idle HUD', await A.page.evaluate(() => !__gp.includes('gameStart')));
await A.page.click('.hud .marker:not(.hidden)');
await A.page.waitForFunction(() => __app.playing && __app.game.sim.stats.built === 1);
const started = await A.page.evaluate(() => __gp.filter((e) => e === 'gameStart').length);
check('gameStart once the player acts', started === 1, String(started));
const soundTest = await A.page.evaluate(() => {
  const fire = name => window.__gpListeners[name].forEach(f => f());
  const history = [];
  const sample = () => history.push([__app.audio.muted, !!__app.paused, __app.muted]);
  GamePix.soundOff(); fire('soundOff'); __app.toggleMute(); sample();
  fire('pause'); fire('soundOn'); sample();
  fire('soundOff'); fire('resume'); sample();
  GamePix.soundOn(); sample();
  __app.toggleMute(); GamePix.soundOff(); GamePix.soundOn(); sample();
  __app.toggleMute();
  return { history, starts: __gp.filter(e => e === 'gameStart').length };
});
const expected = [[true,false,false],[true,true,false],[true,false,false],[false,false,false],[true,false,true]];
check('portal sound commands respect pause and saved mute', JSON.stringify(soundTest.history) === JSON.stringify(expected), JSON.stringify(soundTest));
check('one start across pause and resume', soundTest.starts === 1);
check('no page errors', A.errs.length === 0, JSON.stringify(A.errs.slice(0, 5)));
await A.page.browserContext().close();

const C = await open('?locale=en');
await C.page.evaluate(() => localStorage.setItem('builders-stand.v1', JSON.stringify({ unlocked: 3, stars: { easy: { 1: 3, 2: 2 } } })));
await C.page.reload({ waitUntil: 'load' });
await C.page.waitForFunction('window.__ready === true');
await sleep(600);
const back = await C.page.evaluate(() => ({ menu: !!document.querySelector('.scr.menu'), play: document.querySelector('[data-a=play]')?.textContent.trim() }));
check('returning player sees the menu', back.menu && /Continue Story · Level 3/.test(back.play || ''), JSON.stringify(back));
// Test the actual first launch followed by a transition after a completed level.
async function playToNext(page) {
  await page.click('[data-a=play]');
  await page.waitForSelector('.intro.in');
  await page.keyboard.press('Enter');
  await page.keyboard.press('KeyD');
  await page.waitForFunction(() => __app.playing && __app.levelId === 3);
  check('no interstitial on first play of this visit', await page.evaluate(() => !__gp.includes('interstitial')));
  await page.evaluate(() => { const s = __app.game.sim; s.phase = 'won'; s.result = { win: true, stars: 3 }; });
  await page.waitForSelector('.scr.result.in [data-a=next]');
  await sleep(350);
  await page.click('.scr.result.in [data-a=next]');
}
await playToNext(C.page);
await sleep(200);
const mid = await C.page.evaluate(() => ({ ev: __gp.slice(), muted: window.__adMuted, input: window.__adInput }));
check('Next runs an interstitial and mutes', mid.ev.includes('interstitial') && mid.muted === true && mid.input === false, JSON.stringify(mid));
await sleep(1200);
const after = await C.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused, muted: __app.audio.muted, ev: __gp.slice() }));
check('the level starts after the interstitial', after.ev.includes('interstitialDone') && after.level === 4 && !after.demo && !after.paused && !after.muted, JSON.stringify(after));
await C.page.browserContext().close();

const S = await open('?locale=en&ads=off');
await S.page.evaluate(() => localStorage.setItem('builders-stand.v1', JSON.stringify({ unlocked: 3, stars: { easy: { 1: 3, 2: 2 } } })));
await S.page.reload({ waitUntil: 'load' });
await S.page.waitForFunction('window.__ready === true');
await sleep(500);
await playToNext(S.page);
await sleep(800);
const skipped = await S.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused, ev: __gp.filter((e) => e === 'interstitial' || e === 'interstitialDone') }));
check('no ad fill still starts the level', skipped.ev.join() === 'interstitial' && skipped.level === 4 && !skipped.demo && !skipped.paused, JSON.stringify(skipped));
await S.page.browserContext().close();

const D = await open('?locale=en&level=5&bot=1&view=models');
await sleep(500);
const dbg = await D.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, bot: !!__app.game?.bot, viewer: !!__app.viewer }));
check('debug URL switches are ignored', dbg.level === 1 && dbg.demo && !dbg.viewer, JSON.stringify(dbg));
await D.page.browserContext().close();

const X = await open('?locale=en', { blockSdk: true });
await sleep(600);
await X.page.click('[data-a=play]');
await sleep(700);
await X.page.mouse.click(640, 400);
await sleep(400);
const blocked = await X.page.evaluate(() => ({ sdk: typeof window.GamePix, level: __app.game?.L.id, state: __app.game?.state }));
check('ad blocker: game still boots and plays', blocked.sdk === 'undefined' && blocked.level === 1 && blocked.state === 'play', JSON.stringify(blocked));
const blockedErrs = X.errs.filter((e) => !/ERR_FAILED|net::/.test(e));
check('ad blocker: no page errors', blockedErrs.length === 0, JSON.stringify(blockedErrs.slice(0, 5)));
await X.page.browserContext().close();

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
