// First-time guidance: the level-1 arrow and camera pan to the first build spot (phones in portrait cannot
// see it), and the login reminders for guests (menu card, result-screen save box).
// usage: node build.mjs && node tools/e2e-guide.mjs
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudhold-guide-'));
const port = 22000 + Math.floor(Math.random() * 2000);
const url = `http://127.0.0.1:${port}/`;
const srv = spawn(process.execPath, ['dist/server.mjs', '--port', String(port), '--data', data, '--static', 'dist'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => srv.stdout.once('data', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t0 = Date.now();
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); if (!ok) fails++; };
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const PORTRAIT = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const LANDSCAPE = { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SMALL = { width: 568, height: 320, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { width: 1280, height: 720 };
async function open(viewport, query = '') {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errs.push(m.text()); });
  if (viewport.isMobile) await page.setUserAgent(PHONE_UA);
  await page.setViewport(viewport);
  await page.goto(url + query, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await sleep(700);
  return page;
}
const close = async (n, p) => { check(`${n}: no page errors`, p.errs.length === 0, JSON.stringify(p.errs)); await p.browserContext().close(); };
const hint = (p) => p.evaluate(() => { const h = document.querySelector('.hud .hint:not(.hidden)'); return h ? h.innerText : null; });
const marker = (p) => p.evaluate(() => {
  const m = document.querySelector('.hud .marker');
  if (!m || m.classList.contains('hidden')) return null;
  const r = m.getBoundingClientRect();
  return { edge: m.classList.contains('edge'), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: innerWidth, h: innerHeight };
});
const endLevel = (p, win) => p.evaluate((win) => { const s = __app.game.sim; s.phase = win ? 'won' : 'lost'; s.result = { win, stars: win ? 3 : 0 }; }, win);
const remote = async (name) => { const r = await fetch(url + 'api/users/' + encodeURIComponent(name)); return r.status === 200 ? (await r.json()).progress : null; };

try {
  // ------------------------------------------------ portrait phone, level 1: where is the build spot?
  const A = await open(PORTRAIT, '?level=1');
  check('phone tutorial opens on the build spot without a second tap', await A.evaluate(() => __app.game.state === 'play' && !document.querySelector('.intro')));
  await sleep(300);
  const t1 = await A.evaluate(() => { const g = __app.game, p = g.sim.pads.find((q) => q.id === 'a'); return { spot: g.spot && { x: g.spot.x, z: g.spot.z }, pad: { x: p.x, z: p.z } }; });
  check('level 1 starts by flying the camera to the first build spot', t1.spot && t1.spot.x === t1.pad.x && t1.spot.z === t1.pad.z, JSON.stringify(t1));
  check('the hint says to tap the gold arrow', /点金色箭头.*造第一座塔/.test(await hint(A) || ''), await hint(A));
  await sleep(1300);
  const cam = await A.evaluate(() => { const g = __app.game, p = g.sim.pads.find((q) => q.id === 'a'); return Math.hypot(g.rig.target.x - p.x, g.rig.target.z - p.z); });
  check('the camera got close to the spot', cam < 3.5, cam.toFixed(2));
  const m1 = await marker(A);
  check('the arrow shows above the spot while the camera is there', m1 && !m1.edge, JSON.stringify(m1));
  await A.screenshot({ path: 'shots/guide_spot_portrait.png' });
  await sleep(2000); // back to Tinker
  const back = await A.evaluate(() => { const g = __app.game, b = g.sim.builder; return { spot: !!g.spot, d: Math.hypot(g.rig.target.x - b.x, g.rig.target.z - b.z) }; });
  check('then the camera returns to Tinker', !back.spot && back.d < 4, JSON.stringify(back));
  // Tinker now starts next to the spot; walk him off to the castle so the spot leaves the screen
  await A.evaluate(() => { const g = __app.game, b = g.sim.builder, B = g.L.base; b.x = B[0] - 2.5; b.z = B[1] + 2.5; g.rig.snap(b.x, b.z); });
  await sleep(600);
  const m2 = await marker(A);
  check('off screen, the arrow rides the screen edge pointing at the spot', m2 && m2.edge && m2.x >= 0 && m2.x <= m2.w && m2.y >= 0 && m2.y <= m2.h, JSON.stringify(m2));
  await A.screenshot({ path: 'shots/guide_edge_portrait.png' });
  // walking into the castle: tell them it is not a build spot
  await A.evaluate(() => { const g = __app.game, b = g.sim.builder; b.x = g.L.base[0] - 1.5; b.z = g.L.base[1] + 0.5; });
  await sleep(400);
  check('standing at the castle explains it is not the spot', /城堡.*六边形石台/.test(await hint(A) || ''), await hint(A));
  await A.screenshot({ path: 'shots/guide_castle_portrait.png' });
  // on the spot: building
  await A.evaluate(() => { const g = __app.game, b = g.sim.builder, p = g.sim.pads.find((q) => q.id === 'a'); b.x = p.x; b.z = p.z; b.vx = b.vz = 0; });
  await sleep(500);
  check('on the spot it says building', /建造中/.test(await hint(A) || ''), await hint(A));
  await A.waitForFunction(() => __app.game.sim.pads.find((q) => q.id === 'a').tower, { timeout: 8000 }).catch(() => {});
  check('the arrow tower gets built', await A.evaluate(() => !!__app.game.sim.pads.find((q) => q.id === 'a').tower));
  await close('portrait tutorial', A);

  // ------------------------------------------------ guest menu card, first visit
  for (const [n, vp] of [['desktop', DESKTOP], ['landscape phone', LANDSCAPE], ['568x320', SMALL], ['portrait', PORTRAIT]]) {
    const M = await open(vp);
    if (vp.isMobile) await M.tap('.hud [data-a=first-menu]');
    await sleep(500);
    const o = await M.evaluate(() => {
      const m = document.querySelector('.menu:not(.out)'), c = m.querySelector('.invite.login'), r = (e) => e.getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      if (!c) return null;
      const cr = r(c);
      return { text: c.innerText.replace(/\s+/g, ' ').trim(), chipGuest: m.querySelector('.acct').classList.contains('guest'), buttons: [...m.querySelectorAll('.menu-btns .btn')].some((b) => hit(cr, r(b))), sign: hit(cr, r(m.querySelector('.sign'))), onScreen: cr.left >= 0 && cr.right <= innerWidth && cr.bottom <= innerHeight };
    });
    check(`${n}: first visit shows the login card`, o && /第一次来？起个用户名/.test(o.text) && o.chipGuest, JSON.stringify(o));
    check(`${n}: the login card overlaps nothing`, o && !o.buttons && !o.sign && o.onScreen, JSON.stringify(o));
    await M.screenshot({ path: `shots/guide_menu_${n.replace(/\s/g, '_')}.png` });
    if (n === 'desktop') {
      await M.click('.menu:not(.out) .invite.login .iv-go');
      await sleep(500);
      check('the card opens the login panel', await M.evaluate(() => !!document.querySelector('.acct-panel .uform')));
      await M.click('[data-a=back]');
      await sleep(500);
      await M.click('.menu:not(.out) .invite.login .iv-x');
      await sleep(500);
      check('"not now" hides it and brings the controls tip back', await M.evaluate(() => !document.querySelector('.menu:not(.out) .invite.login') && !!document.querySelector('.menu:not(.out) .foot .tip')));
    }
    await close(`menu ${n}`, M);
  }

  // ------------------------------------------------ result screen: save box for guests
  for (const [n, vp] of [['desktop', DESKTOP], ['landscape phone', LANDSCAPE], ['568x320', SMALL], ['portrait', PORTRAIT]]) {
    const R = await open(vp, '?level=2&skipIntro=1');
    await endLevel(R, true);
    await R.waitForSelector('.scr.result.in', { timeout: 8000 });
    await sleep(1500);
    const o = await R.evaluate(() => {
      const box = document.querySelector('.scr.result.in .rsave'), panel = document.querySelector('.scr.result.in .panel');
      const btns = [...document.querySelectorAll('.scr.result.in .col .btn')].map((b) => b.getBoundingClientRect());
      return { box: !!box, text: box && box.innerText.replace(/\s+/g, ' '), scroll: panel.scrollHeight > panel.clientHeight + 2, btnsVisible: btns.every((b) => b.bottom <= innerHeight && b.top >= 0) };
    });
    check(`${n}: result screen offers to save`, o.box && /进度还只存在这台设备上/.test(o.text), JSON.stringify(o));
    check(`${n}: the result buttons still fit on screen`, o.btnsVisible, JSON.stringify(o));
    await R.screenshot({ path: `shots/guide_result_${n.replace(/\s/g, '_')}.png` });
    if (n === 'desktop') {
      // Enter in the name field saves; it does not jump to the next level
      await R.click('.rsave input');
      await R.type('.rsave input', 'GuideTester');
      await R.keyboard.press('Enter');
      await R.waitForSelector('.rsave.done', { timeout: 10000 }).catch(() => {});
      const s = await R.evaluate(() => ({ done: document.querySelector('.rsave')?.innerText, level: __app.levelId, user: __app.save.user?.name, result: !!document.querySelector('.scr.result.in') }));
      check('saving from the result screen logs in and stays on the screen', /已保存到「GuideTester」/.test(s.done || '') && s.user === 'GuideTester' && s.level === 2 && s.result, JSON.stringify(s));
      check('the level just won is on the server', (await remote('guidetester'))?.stars.normal[2] === 3);
      await R.keyboard.press('Enter');
      await sleep(700);
      await R.evaluate(() => { const g = __app.game; g.closeIntro && g.closeIntro(); });
      await sleep(400);
      await endLevel(R, false);
      await R.waitForSelector('.scr.result.in', { timeout: 8000 });
      check('logged in: no save box any more', await R.evaluate(() => !document.querySelector('.scr.result.in .rsave')));
      await R.keyboard.press('Escape');
      await sleep(900);
      check('logged in: no login card on the menu', await R.evaluate(() => !document.querySelector('.menu:not(.out) .invite.login') && !document.querySelector('.menu:not(.out) .acct.guest')));
    }
    await close(`result ${n}`, R);
  }
  // a guest who already played sees the shorter reminder
  const G = await open(DESKTOP);
  await G.evaluate(() => { __app.save.finish(1, 2, 10, 'easy'); __app.ui.menu(__app.save); });
  await sleep(600);
  check('returning guest: the reminder says progress is only on this device', /进度只存在这台设备上/.test(await G.evaluate(() => document.querySelector('.menu:not(.out) .invite.login')?.innerText || '')));
  await close('returning guest', G);
} finally {
  await browser.close();
  srv.kill('SIGTERM');
  fs.rmSync(data, { recursive: true, force: true });
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
