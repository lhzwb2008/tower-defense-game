// End-to-end check of the Poki build (platforms/poki/dist/index.html) against Poki's SDK rules:
// https://developers.poki.com/guide/requirements-quality
// A fake PokiSDK is served in place of game-cdn.poki.com and records every call.
// usage: npm run build:poki && node tools/e2e-poki.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const FILE = 'file://' + path.resolve('platforms/poki/dist/index.html');
const SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';
// records calls; an ad "plays" for 400 ms and checks that the game is muted while it does
const FAKE_SDK = `window.__poki = [];
window.PokiSDK = {
  init() { __poki.push('init'); return Promise.resolve(); },
  gameLoadingFinished() { __poki.push('gameLoadingFinished'); },
  gameplayStart() { __poki.push('gameplayStart'); },
  gameplayStop() { __poki.push('gameplayStop'); },
  commercialBreak(onStart) {
    __poki.push('commercialBreak');
    if (onStart) onStart();
    // Sample inside the simulated ad, so time spent waiting for a busy test browser
    // cannot turn the post-ad state into the "during" observation.
    setTimeout(() => { window.__duringAd = { paused: __app.paused, muted: __app.audio.muted, inBreak: __app.inBreak }; }, 125);
    window.__adMuted = !!(window.__app && __app.audio.muted);
    window.__adInput = !!(window.__app && __app.input.enabled);
    return new Promise((r) => setTimeout(() => { __poki.push('commercialBreakDone'); r(); }, 400));
  },
  rewardedBreak() { return Promise.resolve(false); },
};`;

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };

async function open(query = '', { blockSdk = false } = {}) {
  // a fresh context per scenario: its own localStorage, like a new visitor
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  // an English-speaking visitor (Chrome's --lang does not change navigator.languages on macOS)
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
    Object.defineProperty(navigator, 'language', { get: () => 'en-US' });
  });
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
const events = (page) => page.evaluate(() => (window.__poki || []).slice());
// Poki: start/stop never twice in a row, nothing between commercialBreak and its end
function orderProblems(ev) {
  const out = [];
  let last = null, inAd = false;
  for (const e of ev) {
    if (e === 'commercialBreak') { inAd = true; continue; }
    if (e === 'commercialBreakDone') { inAd = false; continue; }
    if (e !== 'gameplayStart' && e !== 'gameplayStop') continue;
    if (inAd) out.push(e + ' during an ad');
    if (e === last) out.push(e + ' twice in a row');
    if (last === null && e === 'gameplayStop') out.push('gameplayStop before any start');
    last = e;
  }
  return out;
}

// ---------------------------------------------------------------- a new English-speaking player
const A = await open();
await sleep(1500);
const boot = await A.page.evaluate(() => ({
  lang: document.documentElement.lang, title: document.title, level: __app.game?.L.id, demo: __app.game?.demo,
  acct: !!document.querySelector('.acct'), cloud: __app.cloud.available,
  fullVisible: [...document.querySelectorAll('[data-a=full]')].filter((b) => getComputedStyle(b).display !== 'none').length,
  menu: !!document.querySelector('.scr.menu'),
  xmas: document.querySelector('[data-a=xmas]')?.textContent || '',
}));
let ev = await events(A.page);
check('SDK init, then gameLoadingFinished', ev[0] === 'init' && ev.includes('gameLoadingFinished'), JSON.stringify(ev));
check('first visit opens the welcome menu, with the Christmas challenge marked', boot.menu && boot.demo === true && /Christmas Challenge/.test(boot.xmas) && /Live event/.test(boot.xmas), boot.xmas);
check('English for an English browser', boot.lang === 'en' && boot.title === 'Cloudhold', JSON.stringify({ lang: boot.lang, title: boot.title }));
check('no cloud save UI or server', !boot.acct && !boot.cloud);
check('no fullscreen buttons of our own', boot.fullVisible === 0, String(boot.fullVisible));
check('no gameplayStart before the first input', !ev.includes('gameplayStart'), JSON.stringify(ev));

await A.page.click('[data-a=play]');
await A.page.waitForSelector('.intro .ititle');
const entered = await A.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, intro: document.querySelector('.intro .ititle')?.textContent || '' }));
check('Play opens level 1 with its intro', entered.level === 1 && entered.demo === false && /Level 1/.test(entered.intro), JSON.stringify(entered));
// Dismiss the intro, then move the builder to start gameplay.
await A.page.mouse.click(640, 400);
await sleep(600);
await A.page.keyboard.down('KeyD'); await sleep(500); await A.page.keyboard.up('KeyD');
await sleep(300);
ev = await events(A.page);
check('gameplayStart once the player acts', ev.filter((e) => e === 'gameplayStart').length === 1, JSON.stringify(ev));
const hud = await A.page.evaluate(() => document.querySelector('[data-r=waveTxt]')?.textContent);
check('HUD in English', hud === 'Get ready', hud);

// pause -> gameplayStop; resume -> ad break (muted, input off) -> gameplayStart
await A.page.keyboard.press('KeyP');
await sleep(400);
ev = await events(A.page);
check('pause fires gameplayStop', ev[ev.length - 1] === 'gameplayStop', JSON.stringify(ev));
await A.page.click('[data-a=resume]');
await A.page.waitForFunction(() => !!window.__duringAd);
const during = await A.page.evaluate(() => window.__duringAd);
await sleep(700);
const after = await A.page.evaluate(() => ({ paused: __app.paused, muted: __app.audio.muted, adMuted: window.__adMuted, adInput: window.__adInput, input: __app.input.enabled }));
ev = await events(A.page);
const tail = ev.slice(ev.lastIndexOf('gameplayStop'));
check('resume: commercialBreak, then gameplayStart after the ad', JSON.stringify(tail) === '["gameplayStop","commercialBreak","commercialBreakDone","gameplayStart"]', JSON.stringify(tail));
check('game stays paused and muted during the ad, input off', during.paused && during.muted && after.adMuted && !after.adInput, JSON.stringify({ during, after }));
check('sound and input come back after the ad', !after.paused && !after.muted && after.input, JSON.stringify(after));

// mouse wheel zooms the camera instead of scrolling the Poki page
const wheel = await A.page.evaluate(() => {
  const ev1 = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  document.getElementById('view').dispatchEvent(ev1);
  const ev2 = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  document.body.dispatchEvent(ev2);
  return [ev1.defaultPrevented, ev2.defaultPrevented];
});
check('wheel never scrolls the page', wheel[0] && wheel[1], JSON.stringify(wheel));

// win the level: gameplayStop at the end, the result's "Next level" is a natural break
await A.page.evaluate(() => { __app.game.sim.result = { win: true, stars: 3 }; });
await A.page.waitForSelector('.scr.result.in', { timeout: 8000 });
ev = await events(A.page);
check('level end fires gameplayStop', ev[ev.length - 1] === 'gameplayStop', JSON.stringify(ev.slice(-3)));
const n0 = ev.length;
await A.page.click('.scr.result.in [data-a=next]');
await sleep(1200);
const lv2 = await A.page.evaluate(() => __app.game?.L.id);
ev = await events(A.page);
check('next level: ad break first, then level 2', JSON.stringify(ev.slice(n0, n0 + 2)) === '["commercialBreak","commercialBreakDone"]' && lv2 === 2, JSON.stringify({ ev: ev.slice(n0), lv2 }));
await A.page.mouse.click(640, 400);
await A.page.waitForFunction(() => __app.game.state === 'play');
check('intro dismissal is not a gameplay command', !(await events(A.page)).slice(n0).includes('gameplayStart'));
await A.page.keyboard.press('KeyD');
await A.page.waitForFunction(() => __app.playing);
ev = await events(A.page);
check('gameplayStart again after the first input in level 2', ev[ev.length - 1] === 'gameplayStart', JSON.stringify(ev.slice(n0)));

// M mutes and is remembered
await A.page.keyboard.press('KeyM');
await sleep(200);
const mute = await A.page.evaluate(() => ({ muted: __app.audio.muted, saved: __app.save.settings.muted, icon: document.querySelector('.hud [data-a=mute]')?.getAttribute('aria-label') }));
check('M mutes, the HUD button follows, the choice is saved', mute.muted && mute.saved && mute.icon === 'Unmute', JSON.stringify(mute));
await A.page.keyboard.press('KeyM');

// switching to Chinese from the pause menu relabels the HUD
await A.page.keyboard.press('KeyP');
await sleep(400);
await A.page.click('.scr.in [data-a=settings]');
await sleep(400);
await A.page.click('.seg[data-k=lang] [data-v=zh]');
await sleep(300);
const zh = await A.page.evaluate(() => ({ lang: document.documentElement.lang, title: document.querySelector('.scr.in h2')?.textContent, hud: document.querySelector('[data-r=waveTxt]')?.textContent, call: document.querySelector('[data-r=callTxt]')?.textContent, tags: document.querySelectorAll('.tags .tag').length }));
check('language switch relabels screens and HUD', zh.lang === 'zh-CN' && zh.title === '设置' && /准备|波/.test(zh.hud) && zh.tags > 0, JSON.stringify(zh));
check('settings have no fullscreen row', await A.page.evaluate(() => !document.querySelector('.scr.in [data-a=full]')));

ev = await events(A.page);
const bad = orderProblems(ev);
check('event order follows Poki rules', bad.length === 0, bad.join('; ') || `${ev.length} events`);
check('no external requests besides the Poki SDK', A.external.length === 0, A.external.join(' '));
check('no page errors', A.errs.length === 0, JSON.stringify(A.errs.slice(0, 5)));
await A.page.browserContext().close();

// ---------------------------------------------------------------- developer switches are off in the Poki build
const B = await open('?level=5&bot=1&view=models&speed=3');
await sleep(800);
const dbg = await B.page.evaluate(() => ({ level: __app.game?.L.id, demo: __app.game?.demo, bot: !!__app.game?.bot, speed: __app.game?.speed, viewer: !!__app.viewer }));
check('debug URL switches are ignored', dbg.level === 1 && dbg.demo && dbg.speed === 1 && !dbg.viewer, JSON.stringify(dbg));
await B.page.browserContext().close();

// ---------------------------------------------------------------- a returning player lands on the menu
const C = await open();
await C.page.evaluate(() => localStorage.setItem('builders-stand.v1', JSON.stringify({ unlocked: 3, stars: { easy: { 1: 3, 2: 2 } } })));
await C.page.reload({ waitUntil: 'load' });
await C.page.waitForFunction('window.__ready === true');
await sleep(800);
const back = await C.page.evaluate(() => ({ menu: !!document.querySelector('.scr.menu'), demo: __app.game?.demo, play: document.querySelector('[data-a=play]')?.textContent.trim() }));
check('returning player sees the menu', back.menu && back.demo && /Continue Story · Level 3/.test(back.play), JSON.stringify(back));
const n1 = (await events(C.page)).length;
await C.page.click('[data-a=play]');
await sleep(900);
const fromMenu = await C.page.evaluate(() => ({ ev: __poki.slice(), level: __app.game?.L.id, demo: __app.game?.demo }));
check('no ad before the first real gameplay of a new session', fromMenu.ev.slice(n1).length === 0 && fromMenu.level === 3 && !fromMenu.demo, JSON.stringify(fromMenu));
check('no page errors (returning player)', C.errs.length === 0, JSON.stringify(C.errs.slice(0, 5)));
await C.page.browserContext().close();

// ---------------------------------------------------------------- an ad blocker removes the SDK
const D = await open('', { blockSdk: true });
await sleep(1200);
await D.page.click('[data-a=play]');
await sleep(700);
await D.page.mouse.click(640, 400);
await sleep(500);
await D.page.keyboard.press('KeyP');
await sleep(300);
await D.page.click('[data-a=resume]');
await sleep(300);
const blocked = await D.page.evaluate(() => ({ sdk: typeof window.PokiSDK, level: __app.game?.L.id, state: __app.game?.state, paused: __app.paused }));
check('ad blocker: game still boots and plays', blocked.sdk === 'undefined' && blocked.level === 1 && blocked.state === 'play' && !blocked.paused, JSON.stringify(blocked));
const blockedErrs = D.errs.filter((e) => !/ERR_FAILED|net::/.test(e));
check('ad blocker: no page errors', blockedErrs.length === 0, JSON.stringify(blockedErrs.slice(0, 5)));
await D.page.browserContext().close();

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
