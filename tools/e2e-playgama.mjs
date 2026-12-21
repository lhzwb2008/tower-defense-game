// End-to-end check of the Playgama build.
// A fake bridge stands in for bridge.playgama.com and records every call.
// usage: npm run build:playgama && node tools/e2e-playgama.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('platforms/playgama/dist/index.html');
const SDK_URL = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js';
const FAKE_SDK = `window.__pg = [];
const q = new URLSearchParams(location.search);
const store = {};
if (q.get('save')) store['builders-stand.v1'] = q.get('save');
window.bridge = {
  EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause', INTERSTITIAL_STATE_CHANGED: 'ad' },
  initialize() { __pg.push('init'); return Promise.resolve(); },
  setGameLoadingProgress(p) { __pg.push('progress:' + p); },
  platform: {
    language: q.get('locale') || 'en-US',
    isAudioEnabled: q.get('mute') !== '1',
    _ls: {},
    on(ev, fn) { (this._ls[ev] = this._ls[ev] || []).push(fn); __pg.push('on:' + ev); },
    sendMessage(m) { __pg.push('msg:' + m); },
  },
  device: { type: q.get('device') || 'desktop' },
  storage: {
    get(keys) { __pg.push('get:' + keys.join(',')); return Promise.resolve(keys.map((k) => (k in store ? store[k] : null))); },
    set(keys, values) { keys.forEach((k, i) => { store[k] = values[i]; }); __pg.push('set:' + keys.join(',')); return Promise.resolve(); },
    delete(keys) { keys.forEach((k) => { delete store[k]; }); __pg.push('del:' + keys.join(',')); return Promise.resolve(); },
  },
  advertisement: {
    isInterstitialSupported: true,
    interstitialState: 'closed',
    _ls: {},
    on(ev, fn) { (this._ls[ev] = this._ls[ev] || []).push(fn); __pg.push('on:' + ev); },
    showInterstitial(placement) {
      __pg.push('ad:' + placement);
      const fire = (state) => { this.interstitialState = state; (this._ls.ad || []).forEach((fn) => fn(state)); };
      if (q.get('ads') === 'off') { fire('failed'); return; }
      fire('loading');
      fire('opened');
      (bridge.platform._ls.pause || []).forEach((fn) => fn(true));
      (bridge.platform._ls.audio || []).forEach((fn) => fn(false));
      window.__adMuted = !!(window.__app && __app.audio.muted);
      window.__adInput = !!(window.__app && __app.input.enabled);
      setTimeout(() => {
        fire('closed');
        (bridge.platform._ls.pause || []).forEach((fn) => fn(false));
        (bridge.platform._ls.audio || []).forEach((fn) => fn(true));
        __pg.push('adDone');
      }, 400);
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

const A = await open('?locale=en-US&device=desktop');
await sleep(700);
await A.page.evaluate(() => window.dispatchEvent(new Event('touchstart')));
const boot = await A.page.evaluate(() => ({
  lang: document.documentElement.lang, title: document.title, level: __app.game?.L.id, demo: __app.game?.demo,
  acct: !!document.querySelector('.acct'), cloud: __app.cloud.available,
  fullVisible: [...document.querySelectorAll('[data-a=full]')].filter((b) => getComputedStyle(b).display !== 'none').length,
  touch: document.documentElement.classList.contains('is-touch'),
  ev: __pg.slice(),
  localSave: localStorage.getItem('builders-stand.v1'),
  menu: !!document.querySelector('.scr.menu'),
  xmas: document.querySelector('[data-a=xmas]')?.textContent || '',
}));
const getAt = boot.ev.findIndex((e) => e.startsWith('get:'));
const initAt = boot.ev.indexOf('init');
check('storage is read during init, before the game draws', initAt === 0 && getAt > initAt && boot.ev[getAt] === 'get:builders-stand.v1,cloudhold.device', JSON.stringify(boot.ev));
check('locale and desktop from the Bridge, welcome menu first', boot.lang === 'en' && boot.title === 'Cloudhold' && boot.menu && boot.demo === true && /Christmas Challenge/.test(boot.xmas) && /Live event/.test(boot.xmas) && !boot.touch, JSON.stringify(boot));
check('no cloud login and no own fullscreen button', !boot.acct && !boot.cloud && boot.fullVisible === 0);
check('progress was not written to localStorage', boot.localSave == null, String(boot.localSave));
check('no requests outside the SDK', A.external.length === 0, JSON.stringify(A.external));
await sleep(400);
const ready = await A.page.evaluate(() => __pg.includes('msg:game_ready') && __pg.some((e) => e.startsWith('progress:')));
check('loading progress and game_ready are sent', ready);
await A.page.evaluate(() => __app.save.setDiff('hard'));
await sleep(500);
const saved = await A.page.evaluate(() => ({ ev: __pg.filter((e) => e.startsWith('set:')), store: null }));
const wrote = await A.page.evaluate(() => __pg.some((e) => e.startsWith('set:') && e.includes('builders-stand.v1') && e.includes('cloudhold.device')));
check('a progress change is saved through the Bridge', wrote, JSON.stringify(saved.ev));

const nHide = await A.page.evaluate(() => __pg.length);
const hidden = await A.page.evaluate(() => {
  try {
    Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    return document.hidden === true;
  } catch (e) { return String(e); }
});
await sleep(300);
const whileHidden = await A.page.evaluate(() => ({ paused: __app.paused, n: __pg.length }));
check('hiding the tab does not pause', hidden === true && !whileHidden.paused && whileHidden.n === nHide, JSON.stringify({ hidden, whileHidden }));
check('no page errors', A.errs.length === 0, JSON.stringify(A.errs.slice(0, 5)));
await A.page.browserContext().close();

const save = encodeURIComponent(JSON.stringify({ unlocked: 3, stars: { easy: { 1: 3, 2: 2 } } }));
const C = await open('?locale=en-US&save=' + save);
await sleep(600);
const back = await C.page.evaluate(() => ({ menu: !!document.querySelector('.scr.menu'), play: document.querySelector('[data-a=play]')?.textContent.trim() }));
check('saved progress comes back from Bridge storage', back.menu && /Continue Story · Level 3/.test(back.play || ''), JSON.stringify(back));
// Test the actual first launch followed by a transition after a completed level.
async function playToNext(page) {
  await page.click('[data-a=play]');
  await page.waitForSelector('.intro.in');
  await page.keyboard.press('Enter');
  await page.keyboard.press('KeyD');
  await page.waitForFunction(() => __app.playing && __app.levelId === 3);
  check('no interstitial on first play of this visit', await page.evaluate(() => !__pg.some(e => e.startsWith('ad:'))));
  await page.evaluate(() => { const s = __app.game.sim; s.phase = 'won'; s.result = { win: true, stars: 3 }; });
  await page.waitForSelector('.scr.result.in [data-a=next]');
  await sleep(350);
  await page.click('.scr.result.in [data-a=next]');
}
await playToNext(C.page);
await sleep(200);
const mid = await C.page.evaluate(() => ({ ev: __pg.filter((e) => e.startsWith('ad')), muted: window.__adMuted, input: window.__adInput }));
check('Next requests the level_completed interstitial and mutes', mid.ev[0] === 'ad:level_completed' && mid.muted === true && mid.input === false, JSON.stringify(mid));
await sleep(1200);
const after = await C.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused, muted: __app.audio.muted, ev: __pg.slice() }));
check('the level starts after the interstitial', after.ev.includes('adDone') && after.level === 4 && !after.demo && !after.paused && !after.muted, JSON.stringify(after));
await C.page.browserContext().close();

const M = await open('?locale=en-US&mute=1');
await sleep(500);
const muted = await M.page.evaluate(() => ({ muted: __app.audio.muted, off: __app.soundOff() }));
await M.page.evaluate(() => __app.toggleMute());
const still = await M.page.evaluate(() => __app.audio.muted);
check('platform mute stays on', muted.muted === true && muted.off === true && still === true, JSON.stringify({ muted, still }));
await M.page.browserContext().close();

const S = await open('?locale=en-US&ads=off&save=' + save);
await sleep(500);
await playToNext(S.page);
await sleep(800);
const skipped = await S.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, paused: __app.paused, ev: __pg.filter((e) => e.startsWith('ad')) }));
check('a skipped interstitial still starts the level', skipped.ev.join() === 'ad:level_completed' && skipped.level === 4 && !skipped.demo && !skipped.paused, JSON.stringify(skipped));
await S.page.browserContext().close();

const D = await open('?locale=en-US&level=5&bot=1&view=models');
await sleep(500);
const dbg = await D.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, bot: !!__app.game?.bot, viewer: !!__app.viewer }));
check('debug URL switches are ignored', dbg.level === 1 && dbg.demo && !dbg.viewer, JSON.stringify(dbg));
await D.page.browserContext().close();

const X = await open('?locale=en-US', { blockSdk: true });
await sleep(600);
await X.page.click('[data-a=play]');
await sleep(700);
await X.page.mouse.click(640, 400);
await sleep(400);
const blocked = await X.page.evaluate(() => ({ sdk: typeof window.bridge, level: __app.game?.L.id, state: __app.game?.state }));
check('ad blocker: game still boots and plays', blocked.sdk === 'undefined' && blocked.level === 1 && blocked.state === 'play', JSON.stringify(blocked));
const blockedErrs = X.errs.filter((e) => !/ERR_FAILED|net::/.test(e));
check('ad blocker: no page errors', blockedErrs.length === 0, JSON.stringify(blockedErrs.slice(0, 5)));
await X.page.browserContext().close();

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
