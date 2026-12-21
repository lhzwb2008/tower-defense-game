// Keyboard shortcuts on the result screen and level intro (computers), and the main menu's invitation to the
// next difficulty. usage: node build.mjs && node tools/e2e-hints.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { nextChallenge } from '../src/core/difficulty.js';
import { emptyProgress } from '../src/core/progress.js';

let fails = 0;
const t0 = Date.now();
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); if (!ok) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------ the invitation rule
const prog = (diff, stars, seen = {}) => ({ ...emptyProgress(), diff, stars: { easy: {}, normal: {}, hard: {}, ...stars }, seen });
const perfect3 = { 1: 3, 2: 3, 3: 3 };
const all10 = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 1]));
check('rule: two 3-star levels are not enough yet', nextChallenge(prog('easy', { easy: { 1: 3, 2: 3, 3: 2, 4: 2 } }), 10) === null);
check('rule: three 3-star levels invite to normal', JSON.stringify(nextChallenge(prog('easy', { easy: perfect3 }), 10)) === '{"id":"normal","done":false}');
check('rule: clearing every level invites too', JSON.stringify(nextChallenge(prog('easy', { easy: all10 }), 10)) === '{"id":"normal","done":true}');
check('rule: normal invites to hard', nextChallenge(prog('normal', { normal: { 2: 3, 5: 3, 7: 3 } }), 10)?.id === 'hard');
check('rule: nothing above hard', nextChallenge(prog('hard', { hard: perfect3 }), 10) === null);
check('rule: stops once answered', nextChallenge(prog('easy', { easy: perfect3 }, { 'invite:normal': 1 }), 10) === null);
check('rule: stops once they have stars there', nextChallenge(prog('easy', { easy: perfect3, normal: { 1: 1 } }), 10) === null);
check('rule: stars on hard count as having moved on', nextChallenge(prog('easy', { easy: perfect3, hard: { 2: 1 } }), 10) === null);

// ------------------------------------------------ browser
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const file = 'file://' + path.resolve('dist/index.html');
const DESKTOP = { width: 1280, height: 720 };
const pages = [];
// a fresh profile (own localStorage), optionally with saved progress
async function open(viewport, query = '', progress = null) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text()); });
  // the game tells phones apart by their user agent (emulated touch alone reports one touch point)
  if (viewport.isMobile) await page.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
  await page.setViewport(viewport);
  if (progress) {
    await page.goto(file, { waitUntil: 'domcontentloaded' });
    await page.evaluate((p) => localStorage.setItem('builders-stand.v1', JSON.stringify(p)), progress);
  }
  await page.goto(file + query, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await sleep(700);
  pages.push(page);
  return page;
}
const done = async (p) => { check(`no page errors (${pages.indexOf(p)})`, p.errs.length === 0, JSON.stringify(p.errs)); await p.browserContext().close(); };
const end = (p, win, stars = 3) => p.evaluate((win, stars) => { const s = __app.game.sim; s.phase = win ? 'won' : 'lost'; s.result = { win, stars: win ? stars : 0 }; }, win, stars);
const resultShown = (p) => p.waitForSelector('.scr.result.in', { timeout: 8000 }).then(() => true, () => false);
// the result screen's buttons: action, visible key badge
const buttons = (p) => p.evaluate(() => [...document.querySelectorAll('.scr.result.in .col .btn')].map((b) => {
  const k = b.querySelector('kbd');
  return [b.dataset.a, k && getComputedStyle(k).display !== 'none' ? k.textContent : null];
}));
const intro = (p) => p.evaluate(() => { const i = document.querySelector('.intro:not(.out)'); return i && i.querySelector('.iskip').innerText; });

try {
  // ------------------------------------------------ computer: win -> Enter -> next level
  const A = await open(DESKTOP, '?level=1&season=none');
  check('the intro says Enter skips it', /点击任意处或按 Enter 继续/.test(await intro(A) || ''), await intro(A));
  await A.keyboard.press('Enter');
  await sleep(500);
  check('Enter skips the intro', await A.evaluate(() => __app.game.state === 'play' && !document.querySelector('.intro:not(.out)')));
  await end(A, true);
  check('win shows the result screen', await resultShown(A));
  check('win: Enter on next level, R on replay, Esc on menu', JSON.stringify(await buttons(A)) === '[["next","Enter"],["perks",null],["daily",null],["restart","R"],["quit","Esc"]]', JSON.stringify(await buttons(A)));
  await sleep(1200); // stars
  await A.screenshot({ path: 'shots/result_keys_desktop.png' });
  await A.keyboard.press('Enter');
  await sleep(600);
  const a1 = await A.evaluate(() => ({ level: __app.levelId, state: __app.game.state, screen: !!document.querySelector('.scr.result:not(.out)') }));
  check('Enter starts the next level, with its intro', a1.level === 2 && a1.state === 'intro' && !a1.screen && !!(await intro(A)), JSON.stringify(a1));
  await A.keyboard.press('Enter');
  await sleep(500);
  check('Enter skips that intro too, without calling the first wave', await A.evaluate(() => __app.game.state === 'play' && __app.game.sim.wave === 0 && !document.querySelector('.intro:not(.out)')));
  // ------------------------------------------------ loss -> R -> same level again
  await A.evaluate(() => { __app.game.__old = true; });
  await end(A, false);
  check('loss shows the result screen', await resultShown(A));
  check('loss: Enter on try again, Esc on menu', JSON.stringify(await buttons(A)) === '[["restart","Enter"],["quit","Esc"]]', JSON.stringify(await buttons(A)));
  await A.keyboard.press('KeyR');
  await sleep(600);
  check('R plays the level again', await A.evaluate(() => __app.levelId === 2 && !__app.game.__old && __app.game.state === 'intro'));
  // ------------------------------------------------ Esc -> menu, and does not pause
  await A.keyboard.press('Enter');
  await sleep(400);
  await end(A, true, 2);
  await resultShown(A);
  await A.keyboard.press('Escape');
  await sleep(600);
  const a3 = await A.evaluate(() => ({ menu: !!document.querySelector('.menu:not(.out)'), paused: __app.paused, demo: __app.game.demo }));
  check('Esc goes back to the menu', a3.menu && !a3.paused && a3.demo, JSON.stringify(a3));
  await A.keyboard.press('Enter');
  await sleep(500);
  check('Enter continues the story from the menu', await A.evaluate(() => !__app.game.demo && __app.levelId === 3 && __app.game.sim.wave === 0));
  await done(A);

  // ------------------------------------------------ last level: Enter goes to the menu
  const Z = await open(DESKTOP, '?level=10&skipIntro=1');
  await end(Z, true);
  // it ends the story first: Enter twice skips the ending
  await Z.waitForFunction(() => __app.game.ending, { timeout: 8000 }).catch(() => {});
  await Z.keyboard.press('Enter'); await sleep(300); await Z.keyboard.press('Enter');
  await resultShown(Z);
  check('last level: Enter on menu', JSON.stringify(await buttons(Z)) === '[["perks",null],["daily",null],["restart","R"],["quit","Enter"]]', JSON.stringify(await buttons(Z)));
  await Z.keyboard.press('Enter');
  await sleep(600);
  check('last level: Enter returns to the menu', await Z.evaluate(() => !!document.querySelector('.menu:not(.out)')));
  await done(Z);

  // ------------------------------------------------ phones: no key badges
  const T = await open({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '?level=2');
  check('phone: intro does not mention Enter', (await intro(T)) === '点击任意处继续', await intro(T));
  await T.tap('.intro');
  await sleep(500);
  await end(T, true);
  await resultShown(T);
  check('phone: no key badges', (await buttons(T)).every(([, k]) => k === null), JSON.stringify(await buttons(T)));
  await done(T);

  // ------------------------------------------------ invitation on the menu
  const save = (diff, stars, seen = {}) => ({ unlocked: 4, stars: { easy: {}, normal: {}, hard: {}, ...stars }, diff, diffRev: 1, perks: {}, perksRev: 0, seen });
  const inv = (p) => p.evaluate(() => {
    const m = document.querySelector('.menu:not(.out)'), i = m.querySelector('.invite');
    return { invite: i && i.innerText.replace(/\s+/g, ' ').trim(), hard: !!i?.classList.contains('d-hard'), tip: !!m.querySelector('.foot .tip'), sign: m.querySelector('.sign')?.textContent };
  });
  const B = await open(DESKTOP, '', save('easy', { easy: { 1: 3, 2: 3 } }));
  check('two 3-star levels: still the controls tip', JSON.stringify(await inv(B)) === '{"invite":null,"hard":false,"tip":true,"sign":"design by wenbo"}', JSON.stringify(await inv(B)));
  // a third clean clear, through the real result screen
  await B.click('.menu:not(.out) [data-a=play]'); // continue: level 3... unlocked is 4, so level 4
  await sleep(900);
  await B.keyboard.press('Enter');
  await sleep(400);
  await end(B, true, 3);
  await resultShown(B);
  check('the third clean clear nudges on the result screen too', /敢不敢试试「中等」/.test(await B.$eval('.scr.result.in', (e) => e.textContent)));
  await B.keyboard.press('Escape');
  await sleep(1200); // the invitation slides in after the menu
  const b1 = await inv(B);
  check('menu invites to normal', b1.invite === '简单难度太轻松了？试试中等 新敌人爆破鬼 · 精英词缀 · 修塔和宝箱' && !b1.tip && b1.sign === 'design by wenbo', JSON.stringify(b1));
  await B.screenshot({ path: 'shots/invite_desktop.png' });
  await B.click('.menu:not(.out) .iv-go');
  await sleep(500);
  const b2 = await B.evaluate(() => ({ tab: document.querySelector('.dseg .on')?.dataset.d, diff: __app.save.diff, seen: __app.save.d.seen['invite:normal'], desc: document.querySelector('.ddesc')?.textContent }));
  check('tapping it opens the levels on normal', b2.tab === 'normal' && b2.diff === 'normal' && b2.seen === 1, JSON.stringify(b2));
  await B.click('[data-a=back]');
  await sleep(500);
  check('back on the menu: no invitation, continue is on normal (the default: no chip)', await B.evaluate(() => !document.querySelector('.menu:not(.out) .invite') && __app.save.diff === 'normal' && !document.querySelector('.menu:not(.out) [data-a=play] .dchip')));
  // switching back to easy does not bring it back
  await B.click('.menu:not(.out) [data-a=levels]');
  await sleep(500);
  await B.click('[data-d=easy]');
  await sleep(200);
  await B.click('[data-a=back]');
  await sleep(1200);
  check('back on easy: it does not come back', (await inv(B)).invite === null);
  await done(B);

  // closing it
  const C = await open(DESKTOP, '', save('easy', { easy: { 1: 3, 2: 3, 4: 3 } }));
  await sleep(600);
  await C.click('.menu:not(.out) .iv-x');
  await sleep(300);
  const c1 = await C.evaluate(() => ({ seen: __app.save.d.seen['invite:normal'], toast: [...document.querySelectorAll('.toast')].map((t) => t.textContent).join('|') }));
  check('closing it brings the controls tip back and says where to switch', JSON.stringify(await inv(C)) === '{"invite":null,"hard":false,"tip":true,"sign":"design by wenbo"}' && c1.seen === 1 && /选择关卡/.test(c1.toast), JSON.stringify(c1));
  await C.reload({ waitUntil: 'load' });
  await C.waitForFunction('window.__ready === true');
  await sleep(1200);
  check('closed for good', (await inv(C)).invite === null);
  await done(C);

  // normal -> hard, and all of easy cleared
  const H = await open(DESKTOP, '', save('normal', { easy: perfect3, normal: { 1: 3, 2: 3, 3: 3 } }, { 'invite:normal': 1 }));
  await sleep(600);
  const h1 = await inv(H);
  check('normal invites to hard', h1.invite === '中等难度太轻松了？试试困难 首领会拆塔 · 双词缀精英 · 每波都有爆破鬼' && h1.hard, JSON.stringify(h1));
  await done(H);
  const D = await open(DESKTOP, '', { ...save('easy', { easy: all10 }), unlocked: 10 });
  await sleep(600);
  check('all of easy cleared', /^简单难度已全部通关！试试中等/.test((await inv(D)).invite || ''), (await inv(D)).invite);
  await done(D);

  // a fresh player's first clean clear: no nudge yet
  const F = await open(DESKTOP, '?level=1&skipIntro=1');
  await end(F, true, 3);
  await resultShown(F);
  check('first clean clear: no nudge yet', !/敢不敢/.test(await F.$eval('.scr.result.in', (e) => e.textContent)));
  await done(F);

  // ------------------------------------------------ layout: the invitation fits next to everything else
  const sizes = [['desktop', DESKTOP], ['844x390', { width: 844, height: 390 }], ['667x375', { width: 667, height: 375 }], ['568x320', { width: 568, height: 320 }], ['portrait 390', { width: 390, height: 844 }], ['portrait 360', { width: 360, height: 740 }]];
  for (const [n, vp] of sizes) {
    const P = await open({ ...vp, deviceScaleFactor: 2, isMobile: n !== 'desktop', hasTouch: n !== 'desktop' }, '', save('easy', { easy: perfect3 }));
    await sleep(700);
    const o = await P.evaluate(() => {
      const m = document.querySelector('.menu:not(.out)'), r = (s) => m.querySelector(s).getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const iv = r('.invite'), all = [...m.querySelectorAll('.menu-btns .btn')].map((b) => b.getBoundingClientRect());
      return { buttons: all.some((b) => hit(iv, b)), sign: hit(iv, r('.sign')), logo: hit(iv, r('.title')), onScreen: iv.left >= 0 && iv.right <= innerWidth && iv.bottom <= innerHeight, h: Math.round(iv.height), w: Math.round(iv.width) };
    });
    check(`${n}: the invitation overlaps nothing`, !o.buttons && !o.sign && !o.logo && o.onScreen, JSON.stringify(o));
    await P.screenshot({ path: `shots/invite_${n.replace(/\s/g, '_')}.png` });
    await done(P);
  }
} finally {
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
