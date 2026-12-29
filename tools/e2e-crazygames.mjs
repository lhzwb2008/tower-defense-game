// End-to-end check of the CrazyGames build (platforms/crazygames/dist/index.html).
// A fake SDK v3 stands in for sdk.crazygames.com and records every call.
// usage: npm run build:crazygames && node tools/e2e-crazygames.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('platforms/crazygames/dist/index.html');
const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
// ads=off answers like Basic Launch (adError, no adStarted). muteAudio=true is the site-wide mute.
const FAKE_SDK = `window.__cg = [];
const q = new URLSearchParams(location.search);
window.CrazyGames = { SDK: {
  environment: 'uninitialized',
  init() { __cg.push('init'); this.environment = 'local'; return Promise.resolve(); },
  game: {
    settings: { muteAudio: q.get('muteAudio') === 'true', disableChat: false },
    _ls: [],
    addSettingsChangeListener(fn) { this._ls.push(fn); __cg.push('listenSettings'); },
    removeSettingsChangeListener(fn) { this._ls = this._ls.filter((f) => f !== fn); },
    gameplayStart() { __cg.push('gameplayStart'); },
    gameplayStop() { __cg.push('gameplayStop'); },
    loadingStart() { __cg.push('loadingStart'); },
    loadingStop() { __cg.push('loadingStop'); },
  },
  user: { get systemInfo() { return { locale: q.get('locale') || 'en-US', device: { type: q.get('device') || 'desktop' }, countryCode: 'US' }; } },
  ad: { requestAd(type, cb) {
    __cg.push('requestAd:' + type);
    if (q.get('ads') === 'off') { cb.adError({ code: 'adsDisabled', message: 'basic launch' }); return; }
    cb.adStarted();
    // Sample inside the simulated ad, so time spent waiting for a busy test browser
    // cannot turn the post-ad state into the "during" observation.
    setTimeout(() => { window.__duringAd = { paused: __app.paused, muted: __app.audio.muted, inBreak: __app.inBreak }; }, 125);
    window.__adMuted = !!(window.__app && __app.audio.muted);
    window.__adInput = !!(window.__app && __app.input.enabled);
    window.__adPaused = !!(window.__app && __app.paused);
    window.__adUi = getComputedStyle(document.querySelector('#ui button, #ui .btn') || document.body).pointerEvents;
    setTimeout(() => { __cg.push('adFinished'); cb.adFinished(); }, 400);
  } },
} };`;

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
const events = (page) => page.evaluate(() => (window.__cg || []).slice());

// ---------------------------------------------------------------- a Chinese browser, English locale from the SDK, desktop
const A = await open('', { languages: ['zh-CN', 'zh'] });
await sleep(800);
const boot = await A.page.evaluate(() => ({
  lang: document.documentElement.lang, title: document.title, level: __app.game?.L.id, demo: __app.game?.demo,
  acct: !!document.querySelector('.acct'), cloud: __app.cloud.available,
  fullVisible: [...document.querySelectorAll('[data-a=full]')].filter((b) => getComputedStyle(b).display !== 'none').length,
  menu: !!document.querySelector('.scr.menu'),
  xmas: document.querySelector('[data-a=xmas]')?.textContent || '',
  touch: document.documentElement.classList.contains('is-touch'),
}));
await A.page.evaluate(() => window.dispatchEvent(new Event('touchstart')));
const touchAfter = await A.page.evaluate(() => document.documentElement.classList.contains('is-touch'));
let ev = await events(A.page);
check('SDK init, loadingStart then loadingStop', ev[0] === 'init' && ev.includes('loadingStart') && ev.indexOf('loadingStart') < ev.indexOf('loadingStop'), JSON.stringify(ev));
check('locale from the SDK, not the browser', boot.lang === 'en' && boot.title === 'Cloudhold' && /Christmas Challenge/.test(boot.xmas), JSON.stringify({ lang: boot.lang, title: boot.title, xmas: boot.xmas }));
check('first visit opens the welcome menu, with the Christmas challenge marked', boot.menu && boot.demo === true && /Live event/.test(boot.xmas), boot.xmas);
check('no cloud save UI or server', !boot.acct && !boot.cloud);
check('no fullscreen buttons of our own', boot.fullVisible === 0, String(boot.fullVisible));
check('desktop stays on keyboard hints even after a touch', !boot.touch && !touchAfter);
check('no gameplayStart before the first input', !ev.includes('gameplayStart'), JSON.stringify(ev));

await A.page.click('[data-a=play]');
await A.page.waitForSelector('.intro .ititle');
const entered = await A.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, intro: document.querySelector('.intro .ititle')?.textContent || '' }));
check('Play opens level 1 with its intro', entered.level === 1 && entered.demo === false && /Level 1/.test(entered.intro), JSON.stringify(entered));
await A.page.mouse.click(640, 400);
await sleep(600);
await A.page.keyboard.down('KeyD'); await sleep(400); await A.page.keyboard.up('KeyD');
await sleep(300);
ev = await events(A.page);
check('gameplayStart once the player acts', ev.filter((e) => e === 'gameplayStart').length === 1, JSON.stringify(ev));
const hud = await A.page.evaluate(() => document.querySelector('[data-r=waveTxt]')?.textContent);
check('HUD in English', hud === 'Get ready', hud);

await A.page.keyboard.press('KeyP');
await sleep(400);
ev = await events(A.page);
check('pause fires gameplayStop', ev[ev.length - 1] === 'gameplayStop', JSON.stringify(ev));
const nResume = ev.length;
await A.page.click('[data-a=resume]');
await sleep(500);
ev = await events(A.page);
check('resume does not request an ad', !ev.slice(nResume).some((e) => e.startsWith('requestAd')) && ev[ev.length - 1] === 'gameplayStart', JSON.stringify(ev.slice(nResume)));

const nHide = ev.length;
const hidden = await A.page.evaluate(() => {
  try {
    Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    return document.hidden === true;
  } catch (e) { return String(e); }
});
await sleep(350);
ev = await events(A.page);
const whileHidden = await A.page.evaluate(() => ({ paused: __app.paused, ev: __cg.length }));
check('hiding the tab does not pause or send gameplayStop', hidden === true && !whileHidden.paused && ev.length === nHide, JSON.stringify({ hidden, whileHidden, ev: ev.slice(nHide) }));
await A.page.evaluate(() => { Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => false }); });

const wheel = await A.page.evaluate(() => {
  const ev1 = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  document.getElementById('view').dispatchEvent(ev1);
  const ev2 = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  document.body.dispatchEvent(ev2);
  return [ev1.defaultPrevented, ev2.defaultPrevented];
});
check('wheel never scrolls the page', wheel[0] && wheel[1], JSON.stringify(wheel));

await A.page.evaluate(() => { __app.game.sim.result = { win: true, stars: 3 }; });
await A.page.waitForSelector('.scr.result.in', { timeout: 8000 });
ev = await events(A.page);
check('level end fires gameplayStop', ev[ev.length - 1] === 'gameplayStop', JSON.stringify(ev.slice(-3)));
const n0 = ev.length;
await A.page.click('.scr.result.in [data-a=next]');
await A.page.waitForFunction(() => !!window.__duringAd);
const during = await A.page.evaluate(() => window.__duringAd);
await sleep(700);
const after = await A.page.evaluate(() => ({
  paused: __app.paused, muted: __app.audio.muted, adMuted: window.__adMuted, adInput: window.__adInput,
  adPaused: window.__adPaused, adUi: window.__adUi, input: __app.input.enabled, level: __app.game?.L.id,
}));
ev = await events(A.page);
check('next level requests a midgame ad, then starts level 2', ev.slice(n0, n0 + 2).join() === 'requestAd:midgame,adFinished' && after.level === 2, JSON.stringify({ ev: ev.slice(n0), after }));
check('the game is paused, muted and blocked while the ad plays', during.paused && during.muted && during.inBreak && after.adMuted && !after.adInput && after.adPaused && after.adUi === 'none', JSON.stringify({ during, after }));
check('sound and the level come back after the ad', !after.paused && !after.muted, JSON.stringify(after));

await A.page.keyboard.press('KeyM');
await sleep(200);
const mute = await A.page.evaluate(() => ({ muted: __app.audio.muted, saved: __app.save.settings.muted, icon: document.querySelector('.hud [data-a=mute]')?.getAttribute('aria-label') }));
check('M mutes and the choice is saved', mute.muted && mute.saved && mute.icon === 'Unmute', JSON.stringify(mute));

check('no external requests besides the CrazyGames SDK', A.external.length === 0, A.external.join(' '));
check('no page errors', A.errs.length === 0, JSON.stringify(A.errs.slice(0, 5)));
await A.page.browserContext().close();

// ---------------------------------------------------------------- Basic Launch: ads are disabled and must not freeze or mute the game
const B = await open('?ads=off');
await sleep(600);
await B.page.click('[data-a=play]');
await sleep(800);
await B.page.mouse.click(640, 400);
await B.page.waitForFunction(() => __app.game.state === 'play');
await B.page.keyboard.press('KeyD');
await B.page.waitForFunction(() => __app.playing);
await B.page.evaluate(() => { __app.game.sim.result = { win: true, stars: 3 }; });
await B.page.waitForSelector('.scr.result.in', { timeout: 8000 });
await B.page.click('.scr.result.in [data-a=next]');
await sleep(400);
const off = await B.page.evaluate(() => ({
  ev: __cg.slice(), level: __app.game?.L.id, paused: __app.paused, muted: __app.audio.muted, inBreak: __app.inBreak, adMuted: window.__adMuted,
}));
check('disabled ads: request fails, level still changes, sound stays on', off.ev.includes('requestAd:midgame') && !off.ev.includes('adFinished') && off.level === 2 && !off.paused && !off.muted && !off.inBreak && off.adMuted === undefined, JSON.stringify(off));
await B.page.browserContext().close();

// ---------------------------------------------------------------- the site mute wins over the in-game button
const M = await open('?muteAudio=true');
await sleep(500);
const forced = await M.page.evaluate(() => ({ muted: __app.audio.muted, saved: __app.save.settings.muted, icon: document.querySelector('[data-a=mute]')?.getAttribute('aria-label') }));
check('muteAudio starts the game silent without saving a preference', forced.muted && !forced.saved && forced.icon === 'Unmute', JSON.stringify(forced));
await M.page.keyboard.press('KeyM');
await sleep(200);
const still = await M.page.evaluate(() => ({ muted: __app.audio.muted, saved: __app.save.settings.muted }));
check('M cannot turn the sound back on while the site is muted', still.muted && !still.saved, JSON.stringify(still));
await M.page.evaluate(() => {
  const g = window.CrazyGames.SDK.game;
  g.settings = { muteAudio: false, disableChat: false };
  g._ls.forEach((fn) => fn(g.settings));
});
await sleep(200);
const released = await M.page.evaluate(() => ({ muted: __app.audio.muted, icon: document.querySelector('[data-a=mute]')?.getAttribute('aria-label') }));
check('clearing muteAudio restores the in-game setting', !released.muted && released.icon === 'Mute', JSON.stringify(released));
await M.page.browserContext().close();

// ---------------------------------------------------------------- a phone gets the touch hints from the SDK, not from a touch event
const P = await open('?device=mobile');
await sleep(400);
const phone = await P.page.evaluate(() => document.documentElement.classList.contains('is-touch'));
check('SDK device mobile shows touch hints', phone === true);
await P.page.browserContext().close();

// ---------------------------------------------------------------- developer switches are off
const D = await open('?level=5&bot=1&view=models&speed=3');
await sleep(600);
const dbg = await D.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, bot: !!__app.game?.bot, speed: __app.game?.speed, viewer: !!__app.viewer }));
check('debug URL switches are ignored', dbg.level === 1 && dbg.demo && dbg.speed === 1 && !dbg.viewer, JSON.stringify(dbg));
await D.page.browserContext().close();

// ---------------------------------------------------------------- a returning player lands on the menu, and Play starts immediately
const C = await open();
await C.page.evaluate(() => localStorage.setItem('builders-stand.v1', JSON.stringify({ unlocked: 3, stars: { easy: { 1: 3, 2: 2 } } })));
await C.page.reload({ waitUntil: 'load' });
await C.page.waitForFunction('window.__ready === true');
await sleep(600);
const back = await C.page.evaluate(() => ({ menu: !!document.querySelector('.scr.menu'), demo: __app.game?.demo, play: document.querySelector('[data-a=play]')?.textContent.trim() }));
check('returning player sees the menu', back.menu && back.demo && /Continue Story · Level 3/.test(back.play || ''), JSON.stringify(back));
const n1 = (await events(C.page)).length;
await C.page.click('[data-a=play]');
await sleep(900);
const fromMenu = await C.page.evaluate(() => ({ ev: __cg.slice(), level: __app.game?.L.id, demo: __app.game?.demo }));
check('no ad before the first real gameplay of a new session', fromMenu.ev.slice(n1).length === 0 && fromMenu.level === 3 && !fromMenu.demo, JSON.stringify(fromMenu));
await C.page.browserContext().close();

// ---------------------------------------------------------------- an ad blocker removes the SDK
const X = await open('', { blockSdk: true });
await sleep(800);
await X.page.click('[data-a=play]');
await sleep(700);
await X.page.mouse.click(640, 400);
await sleep(400);
await X.page.keyboard.press('KeyP');
await sleep(300);
await X.page.click('[data-a=resume]');
await sleep(300);
const blocked = await X.page.evaluate(() => ({ sdk: typeof window.CrazyGames, level: __app.game?.L.id, state: __app.game?.state, paused: __app.paused }));
check('ad blocker: game still boots and plays', blocked.sdk === 'undefined' && blocked.level === 1 && blocked.state === 'play' && !blocked.paused, JSON.stringify(blocked));
const blockedErrs = X.errs.filter((e) => !/ERR_FAILED|net::/.test(e));
check('ad blocker: no page errors', blockedErrs.length === 0, JSON.stringify(blockedErrs.slice(0, 5)));
await X.page.browserContext().close();

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
