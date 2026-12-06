// In-level features: Enter starts the next wave (computers), mini bosses and bosses in every level, and the
// tower choice on empty build spots (cells: stand on the one you want).
// usage: node build.mjs && node tools/e2e-play.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { LEVELS } from '../src/core/levels.js';
import { applyDifficulty } from '../src/core/difficulty.js';

let fails = 0;
const t0 = Date.now();
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); if (!ok) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------ data: every level and difficulty has bosses
for (const d of ['easy', 'normal', 'hard']) {
  const bad = LEVELS.filter((L0) => {
    const L = applyDifficulty(L0, d), gs = L.waves.flatMap((w) => w.groups);
    const mini = gs.some((g) => g.chief === 'mini'), last = L.waves.at(-1).groups.some((g) => g.chief === 'king' || g.e === 'golem' || g.e === 'dragon');
    return !mini || !last;
  }).map((L) => L.id);
  check(`${d}: every level has a mini boss and a final boss`, bad.length === 0, bad.join(','));
  const noChoice = LEVELS.filter((L0) => L0.id >= 2 && !applyDifficulty(L0, d).pads.some((p) => p.opts.length >= 2)).map((L) => L.id);
  check(`${d}: from level 2 build spots offer a choice`, noChoice.length === 0, noChoice.join(','));
}
check('level 1 (tutorial) has no choice', applyDifficulty(LEVELS[0], 'easy').pads.every((p) => p.opts.length === 1));
check('level 5 offers three towers', applyDifficulty(LEVELS[4], 'easy').pads.filter((p) => p.t !== 'mine').every((p) => p.opts.length === 3));

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const file = 'file://' + path.resolve('dist/index.html');
async function open(viewport, query) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text()); });
  if (viewport.isMobile) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1');
  await page.setViewport(viewport);
  await page.goto(file + query, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await sleep(700);
  return page;
}
const close = async (n, p) => { check(`${n}: no page errors`, p.errs.length === 0, JSON.stringify(p.errs)); await p.browserContext().close(); };
const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
// every toast shown so far (they fade after 2.6 s, slower than some checks)
const toasts = (p) => p.evaluate(() => { if (!window.__toasts) { window.__toasts = []; const ui = __app.ui, f = ui.toast.bind(ui); ui.toast = (txt, k) => { window.__toasts.push(txt); return f(txt, k); }; } return [...new Set([...window.__toasts, ...[...document.querySelectorAll('.toast')].map((t) => t.textContent)])].join(' | '); });

try {
  // ------------------------------------------------ Enter starts waves
  const A = await open(DESKTOP, '?level=1&skipIntro=1');
  check('the start button shows the Enter key', await A.evaluate(() => { const k = document.querySelector('.hud .call kbd'); return !!k && getComputedStyle(k).display !== 'none' && k.textContent === 'Enter'; }));
  await A.keyboard.press('Enter');
  await sleep(300);
  check('Enter starts the first wave', await A.evaluate(() => __app.game.sim.wave === 1 && __app.game.sim.phase === 'wave'));
  // clear the wave at once, then Enter again right away: the biggest early bonus
  await A.evaluate(() => { const s = __app.game.sim; s.spawnI = s.spawnQ.length; for (const e of s.enemies) e.alive = false; });
  await A.waitForFunction(() => __app.game.sim.phase === 'prep', { timeout: 8000 });
  await sleep(300);
  const before = await A.evaluate(() => ({ gold: __app.game.sim.gold, prep: Math.floor(__app.game.sim.prepT) }));
  await A.keyboard.press('Enter');
  await sleep(300);
  const after = await A.evaluate(() => ({ wave: __app.game.sim.wave, gold: __app.game.sim.gold, early: __app.game.sim.stats.early }));
  check('Enter after a cleared wave calls the next one with the early bonus', after.wave === 2 && after.early >= (before.prep - 1) * 2 && after.early > 0, JSON.stringify({ before, after }));
  check('the bonus toast shows', /\+\d+/.test(await toasts(A)), await toasts(A));
  await close('enter', A);

  // ------------------------------------------------ mini boss in level 1 (wave 4) and the final boss (wave 6)
  for (const [kind, wave, lang, name] of [['mini', 4, 'zh', '哥布林头目'], ['king', 6, 'en', 'Goblin King']]) {
    const B = await open(DESKTOP, `?level=1&skipIntro=1&lang=${lang}`);
    await B.evaluate((w) => { const s = __app.game.sim; s.wave = w - 1; s.phase = 'prep'; for (const p of s.pads) p.open = true; __app.game.callWave(); }, wave);
    await B.waitForFunction((k) => __app.game.sim.enemies.some((e) => e.alive && e.chief === k), { timeout: 40000 }, kind).catch(() => {});
    await sleep(500);
    const o = await B.evaluate((k) => {
      const s = __app.game.sim, c = s.enemies.find((e) => e.alive && e.chief === k), plain = s.enemies.find((e) => e.alive && !e.chief && e.type === c?.type);
      return c && { hp: Math.round(c.maxHp), plainHp: plain && Math.round(plain.maxHp), lives: c.lives, bar: !document.querySelector('.hud .boss').classList.contains('hidden'), barName: document.querySelector('.hud [data-r=bossName]').textContent, banner: document.querySelector('.banner')?.textContent };
    }, kind);
    check(`level 1 wave ${wave}: the ${kind} boss appears with a boss bar`, o && o.bar && o.barName === name && o.hp >= (o.plainHp || 1) * 3.5 && o.lives >= 2, JSON.stringify(o));
    await B.screenshot({ path: `shots/play_chief_${kind}.png` });
    await close(`chief ${kind}`, B);
  }

  // ------------------------------------------------ tower choice: stand on the cell of the tower you want
  // price chips of the visible cell rows (one per cell)
  const cells = (p) => p.evaluate(() => [...document.querySelectorAll('.hud .tag.cells-row')].filter((e) => e.style.display !== 'none').flatMap((e) => [...e.querySelectorAll('.cc')]).map((e) => ({ text: e.innerText.trim(), here: e.classList.contains('here') })));
  const C = await open(DESKTOP, '?level=2&skipIntro=1');
  await toasts(C);
  const pad = await C.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.open && q.cells.length === 2); s.gold = 999; const b = s.builder; b.x = p.x; b.z = p.z + 2.6; return { id: p.id, cells: p.cells }; });
  await C.evaluate((id) => { const p = __app.game.sim.pads.find((q) => q.id === id); __app.game.rig.snap(p.x, p.z); }, pad.id);
  await sleep(700);
  const c1 = await cells(C);
  check('an empty spot shows two cells, each labelled with its tower and cost', c1.length >= 2 && c1.every((x) => /\d/.test(x.text)), JSON.stringify(c1));
  check('3D: a ring and a preview per cell, the single spot preview hidden', await C.evaluate((id) => { const v = __app.game.world.padViews.find((q) => q.id === id); return v.cells.length === 2 && v.cells.every((c) => c.g.visible) && !v.holo.visible; }, pad.id));
  check('a tip says to stand on the cell you want', /站在哪个格子上就建哪座/.test(await toasts(C)), await toasts(C));
  check('the card has no extra buttons any more', await C.evaluate(() => !document.querySelector('.hud .copts, .hud .copt')));
  // walk onto the second cell
  await C.evaluate((c) => { const b = __app.game.sim.builder; b.x = c.x; b.z = c.z; b.vx = b.vz = 0; }, pad.cells[1]);
  await sleep(500);
  const c2 = await C.evaluate((id) => { const p = __app.game.sim.pads.find((q) => q.id === id); return { t: p.t, card: document.querySelector('.hud [data-r=cname]').textContent }; }, pad.id);
  check('standing on the second cell selects its tower (card follows)', c2.t === pad.cells[1].t, JSON.stringify(c2));
  check('its label is highlighted', (await cells(C)).some((x) => x.here));
  await C.screenshot({ path: 'shots/play_cells_desktop.png' });
  await C.waitForFunction((id) => __app.game.sim.pads.find((q) => q.id === id).tower, { timeout: 8000 }, pad.id).catch(() => {});
  const built = await C.evaluate((id) => { const g = __app.game, p = g.sim.pads.find((q) => q.id === id), v = g.world.padViews.find((q) => q.id === id); return { t: p.t, tower: !!p.tower, cellsShown: v.cells.some((c) => c.g.visible), row: [...document.querySelectorAll('.hud .tag.cells-row')].filter((e) => e.style.display !== 'none').length }; }, pad.id);
  check('after 3 s that tower is built and the cells go away', built.tower && built.t === pad.cells[1].t && !built.cellsShown, JSON.stringify(built));
  // moving between cells restarts the build timer
  const other = await C.evaluate(() => { const s = __app.game.sim; return s.pads.find((q) => q.open && !q.tower && q.cells.length === 2).cells; });
  await C.evaluate((c) => { const b = __app.game.sim.builder; b.x = c.x; b.z = c.z; }, other[0]);
  await sleep(1500);
  const d1 = await C.evaluate(() => __app.game.sim.builder.dwell);
  await C.evaluate((c) => { const b = __app.game.sim.builder; b.x = c.x; b.z = c.z; }, other[1]);
  await sleep(150);
  const d2 = await C.evaluate(() => ({ dwell: __app.game.sim.builder.dwell, t: __app.game.sim.builder.onPad?.t }));
  check('switching cells restarts the timer', d1 > 0.3 && d2.dwell < 0.2 && d2.t === other[1].t, JSON.stringify({ d1, d2 }));
  await close('cells desktop', C);

  // ------------------------------------------------ phone, level 5: three cells
  const D = await open(PHONE, '?level=5&skipIntro=1');
  const p5 = await D.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.open && q.cells.length === 3); s.gold = 999; const b = s.builder; b.x = p.x; b.z = p.z + 2.6; __app.game.rig.snap(p.x, p.z); return p.cells; });
  await sleep(700);
  check('phone: three cells with labels', (await cells(D)).length >= 3, JSON.stringify(await cells(D)));
  await D.evaluate((c) => { const b = __app.game.sim.builder; b.x = c.x; b.z = c.z; b.vx = b.vz = 0; }, p5[2]);
  await sleep(400);
  check('phone: the third cell selects the third tower', await D.evaluate(() => __app.game.sim.builder.onPad?.t) === p5[2].t);
  await D.screenshot({ path: 'shots/play_cells_phone.png' });
  await close('cells phone', D);
} finally {
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
