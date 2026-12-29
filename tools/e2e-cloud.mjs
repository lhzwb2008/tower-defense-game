// Cloud saves end to end: the real server (dist/server.mjs, temporary data) serving the real game to two
// browser profiles that stand in for two devices. usage: node build.mjs && node tools/e2e-cloud.mjs
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudhold-e2e-'));
const port = 20000 + Math.floor(Math.random() * 2000);
const url = `http://127.0.0.1:${port}/`;
let srv;
const start = () => new Promise((resolve, reject) => {
  srv = spawn(process.execPath, ['dist/server.mjs', '--port', String(port), '--data', data, '--static', 'dist'], { stdio: ['ignore', 'pipe', 'inherit'] });
  srv.stdout.on('data', () => resolve());
  srv.on('exit', (c) => reject(new Error('server exited ' + c)));
});
const stop = () => new Promise((r) => { srv.removeAllListeners('exit'); srv.on('exit', r); srv.kill('SIGTERM'); });
const remote = async (name) => { const r = await fetch(url + 'api/users/' + encodeURIComponent(name)); return r.status === 200 ? (await r.json()).progress : null; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t0 = Date.now();
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); if (!ok) fails++; };

await start();
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function device(viewport) {
  const ctx = await browser.createBrowserContext(); // own localStorage, like another phone
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errs.push(m.text()); });
  await page.setViewport(viewport);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 }).catch(async () => {
    const st = await page.evaluate(() => ({ boot: document.getElementById('boot-msg')?.textContent, fatal: document.getElementById('fatal')?.textContent, errors: window.__errors }));
    throw new Error(`game did not start at ${viewport.width}x${viewport.height}: ${JSON.stringify(st)} ${JSON.stringify(page.errs)}`);
  });
  if (await page.$('.hud [data-a=first-menu]:not(.hidden)')) await page.tap('.hud [data-a=first-menu]');
  await sleep(900);
  return page;
}
const chip = (p) => p.evaluate(() => { const c = document.querySelector('.menu:not(.out) .acct'); return c && { text: c.textContent.trim(), dot: c.querySelector('[data-sync]').className }; });
const synced = (p) => p.waitForFunction(() => __app.cloud.state === 'ok' && !__app.cloud.pending, { timeout: 10000 }).then(() => true, () => false);
const toastText = (p) => p.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
async function login(p, name, tap) {
  await (tap ? p.tap('.menu:not(.out) .acct') : p.click('.menu:not(.out) .acct'));
  await sleep(500);
  await p.$eval('.uform input', (i) => { i.value = ''; });
  await p.type('.uform input', name);
  await (tap ? p.tap('.uform .btn') : p.click('.uform .btn'));
  await p.waitForSelector('.menu:not(.out) .acct', { timeout: 10000 });
  await sleep(400);
}

try {
  // ------------------------------------------------ device A: a phone that played as a guest first
  const A = await device({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const sign = await A.evaluate(() => { const s = document.querySelector('.menu:not(.out) .sign'); return s && getComputedStyle(s).display !== 'none' && s.textContent; });
  check('menu shows the design by wenbo signature', sign === 'design by wenbo', String(sign));
  check('guest sees the login chip', (await chip(A))?.text === '登录存档', JSON.stringify(await chip(A)));
  await A.evaluate(() => { __app.save.finish(1, 3, 10, 'easy'); __app.ui.menu(__app.save); });
  await sleep(400); // the old menu fades out for 260 ms
  await A.tap('.menu:not(.out) .acct');
  await sleep(500);
  check('login panel says guest progress comes along', /本机现有的进度会一起存进/.test(await A.$eval('.acct-panel', (e) => e.textContent)));
  await A.screenshot({ path: 'shots/cloud_login_phone.png' });
  await A.tap('.uform input');
  check('tapping the name field focuses it', await A.evaluate(() => document.activeElement === document.querySelector('.uform input')));
  await A.type('.uform input', 'Flip Wenbo'); // f, p and space are game hotkeys elsewhere
  check('typing in the name field is not eaten by hotkeys', (await A.$eval('.uform input', (i) => i.value)) === 'Flip Wenbo');
  await A.tap('.uform .btn');
  await sleep(200);
  check('invalid name is explained', /只能用中文、字母、数字/.test(await A.$eval('.uerr', (e) => e.textContent)));
  await A.$eval('.uform input', (i) => { i.value = ''; });
  await A.type('.uform input', 'FlipWenbo');
  await A.tap('.uform .btn');
  await A.waitForSelector('.menu:not(.out) .acct', { timeout: 10000 });
  await sleep(300);
  check('registering shows a toast', /已创建存档「FlipWenbo」/.test(await toastText(A)), await toastText(A));
  check('chip shows the name and a synced dot', (await chip(A))?.text === 'FlipWenbo' && /s-ok/.test((await chip(A)).dot), JSON.stringify(await chip(A)));
  check('guest progress went to the server', (await remote('FlipWenbo'))?.stars.easy[1] === 3);
  check('guest slot is empty afterwards', await A.evaluate(() => JSON.parse(localStorage.getItem('builders-stand.v1')).unlocked === 1));
  await A.evaluate(() => { __app.save.finish(2, 2, 10, 'easy'); __app.save.buyPerk('speed'); });
  check('later progress uploads by itself', await synced(A));
  const r1 = await remote('flipwenbo');
  check('server has the new level and perk', r1?.stars.easy[2] === 2 && r1?.perks.speed === 1, JSON.stringify(r1));
  await A.screenshot({ path: 'shots/cloud_menu_phone.png' });

  // ------------------------------------------------ device B: a computer, same name in lower case
  const B = await device({ width: 1280, height: 720 });
  await login(B, 'flipwenbo', false);
  check('second device: welcome back', /欢迎回来，FlipWenbo/.test(await toastText(B)), await toastText(B));
  const b = await B.evaluate(() => ({ stars: __app.save.totalStars(), unlocked: __app.save.d.unlocked, speed: __app.save.perkRank('speed'), play: document.querySelector('.menu:not(.out) [data-a=play]').textContent }));
  check('second device continues where the first stopped', b.stars === 5 && b.unlocked === 3 && b.speed === 1 && /第 3 关/.test(b.play), JSON.stringify(b));
  await B.evaluate(() => __app.save.finish(3, 1, 10, 'hard'));
  check('second device uploads', await synced(B));

  // ------------------------------------------------ back on A: reload picks up B's progress
  await A.reload({ waitUntil: 'load' });
  await A.waitForFunction('window.__ready === true');
  check('first device syncs on launch', await synced(A));
  const a2 = await A.evaluate(() => ({ hard3: __app.save.starsOf('hard', 3), menu: document.querySelector('.menu:not(.out) [data-a=levels] em')?.textContent, menus: document.querySelectorAll('.menu').length }));
  check('progress from the other device shows in the menu', a2.hard3 === 1 && a2.menu === '6★', JSON.stringify(a2));

  // ------------------------------------------------ offline: keep playing, upload when back
  await stop();
  await A.evaluate(() => __app.save.finish(4, 3, 10, 'normal'));
  await A.waitForFunction(() => __app.cloud.state === 'offline', { timeout: 15000 });
  check('offline is shown on the chip', /s-offline/.test((await chip(A)).dot));
  check('progress is kept locally while offline', await A.evaluate(() => __app.save.starsOf('normal', 4) === 3));
  await start();
  await A.evaluate(() => dispatchEvent(new Event('online')));
  check('uploads once the network is back', await synced(A));
  check('server got the offline progress', (await remote('FlipWenbo'))?.stars.normal[4] === 3);

  // Daily progress follows the account. In-progress towers remain local.
  await A.evaluate(() => __app.save.finishDaily(20808, 11, 76));
  check('a daily win syncs', await synced(A));
  const raid = await remote('FlipWenbo');
  check('server kept the daily record without a wave snapshot', raid?.daily?.length === 1 && raid.daily[0].lives === 11 && !raid.runs);
  await B.reload({ waitUntil: 'load' });
  await B.waitForFunction('window.__ready === true');
  check('other device receives the daily win', await synced(B) && await B.evaluate(() => __app.save.dailyBest(20808)?.seconds === 76));
  await B.evaluate(() => __app.save.finishDaily(20808, 12, 80));
  check('same-day improvement refreshes the best, grants no extra stars', await synced(B) && await B.evaluate(() =>
    __app.save.d.daily.length === 1 && __app.save.totalStars() - __app.save.storyStars() === 2));
  // ------------------------------------------------ settings, logout, login again
  await A.tap('.menu:not(.out) [data-a=settings]');
  await sleep(500);
  const set = await A.evaluate(() => ({ text: document.querySelector('.set-panel').textContent, wipe: !!document.querySelector('[data-a=wipe]') }));
  check('settings show the account instead of "clear progress"', /已登录「FlipWenbo」/.test(set.text) && !set.wipe);
  await A.tap('[data-a=back]');
  await sleep(400);
  await A.tap('.menu:not(.out) .acct');
  await sleep(500);
  await A.screenshot({ path: 'shots/cloud_account_phone.png' });
  await A.tap('[data-a=logout]');
  await A.waitForSelector('.menu:not(.out) .acct', { timeout: 10000 });
  await sleep(300);
  const out = await A.evaluate(() => ({ chip: document.querySelector('.menu:not(.out) .acct').textContent.trim(), stars: __app.save.totalStars(), user: __app.save.user }));
  check('logout returns to an empty guest', out.chip === '登录存档' && out.stars === 0 && out.user === null, JSON.stringify(out));
  await login(A, 'FlipWenbo', true);
  check('logging in again restores everything', await A.evaluate(() => __app.save.totalStars() === 11 && __app.save.dailyBest(20808)?.lives === 12 && __app.save.perkRank('speed') === 1));

  // ------------------------------------------------ layout: chip and signature stay clear of the rest
  // every open page renders the 3D demo behind its menu, so from here on each device is closed when done
  async function layout(n, p) {
    await p.waitForSelector('.menu:not(.out) .acct');
    const o = await p.evaluate(() => {
      const m = document.querySelector('.menu:not(.out)'), r = (s) => m.querySelector(s).getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const t = document.createRange();
      t.selectNodeContents(m.querySelector('.foot').firstChild); // the hint text, without the signature
      const sign = r('.sign'), chip = r('.acct');
      return { chipLogo: hit(chip, r('.logo .l1')) || hit(chip, r('.logo .l2')) || hit(chip, r('.tagline')), chipButtons: hit(chip, r('.menu-btns')), signHint: hit(sign, t.getBoundingClientRect()), signButtons: hit(sign, r('.menu-btns')), onScreen: sign.bottom <= innerHeight && sign.right <= innerWidth && chip.top >= 0 };
    });
    check(`${n}: chip and signature overlap nothing`, !o.chipLogo && !o.chipButtons && !o.signHint && !o.signButtons && o.onScreen, JSON.stringify(o));
    check(`${n}: no page errors`, p.errs.length === 0, JSON.stringify(p.errs));
    await p.browserContext().close();
  }
  await B.screenshot({ path: 'shots/cloud_menu_desktop.png' });
  await layout('phone', A);
  await layout('desktop', B);
  const P = await device({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await P.screenshot({ path: 'shots/cloud_menu_portrait.png' });
  await layout('portrait', P);
  // the longest allowed name on small landscape phones, and in portrait
  const LONG = '一二三四五六七八九十甲乙丙丁戊己';
  const S = await device({ width: 667, height: 375, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await login(S, LONG, true);
  await sleep(2800); // let the welcome toast go
  await S.screenshot({ path: 'shots/cloud_menu_small_longname.png' });
  await layout('667x375, long name', S);
  for (const [n, vp] of [['568x320, long name', { width: 568, height: 320, deviceScaleFactor: 2 }], ['portrait 360, long name', { width: 360, height: 740, deviceScaleFactor: 3 }]]) {
    const p = await device({ ...vp, isMobile: true, hasTouch: true });
    await login(p, LONG, true);
    await layout(n, p);
  }
} finally {
  await browser.close();
  await stop();
  fs.rmSync(data, { recursive: true, force: true });
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
