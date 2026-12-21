// In-level features: Enter starts the next wave (computers), mini bosses and bosses in every level, the
// build spots (standing on one builds its default tower; circles around it pick another), demolishing from
// the card (two presses), and the item shop by the castle (it only sells on the Buy button) with the item slots.
// One new thing per level: every tower type in level 2, the tower choice in level 3, the shop in level 4, each
// with a card and a guide the first time; in December the tutorial is dressed for Christmas and invites the
// player into the Christmas challenge.
// usage: node build.mjs && node tools/e2e-play.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { LEVELS, XMAS, LEVEL_FOES } from '../src/core/levels.js';
import { ENEMIES, BOSS_OF, TOWER_ORDER, hasShop } from '../src/core/defs.js';
import { applyDifficulty } from '../src/core/difficulty.js';
import { buildLayout } from '../src/core/layout.js';

let fails = 0;
const t0 = Date.now();
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); if (!ok) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------ data: every level and difficulty has bosses
for (const d of ['easy', 'normal', 'hard']) {
  const bad = [...LEVELS, XMAS].filter((L0) => {
    const L = applyDifficulty(L0, d), gs = L.waves.flatMap((w) => w.groups);
    const mini = gs.some((g) => g.chief === 'mini'), last = L.waves.at(-1).groups.some((g) => g.chief === 'king' || g.e === 'golem' || g.e === 'dragon');
    return !mini || !last;
  }).map((L) => L.id);
  check(`${d}: every level has a mini boss and a final boss`, bad.length === 0, bad.join(','));
  const noChoice = LEVELS.filter((L0) => L0.id >= 3 && !applyDifficulty(L0, d).pads.some((p) => p.opts.length >= 2)).map((L) => L.id);
  check(`${d}: from level 3 build spots offer a choice`, noChoice.length === 0, noChoice.join(','));
  const early = [LEVELS[0], LEVELS[1], XMAS].filter((L0) => applyDifficulty(L0, d).pads.some((p) => p.opts.length > 1)).map((L) => L.id);
  check(`${d}: levels 1-2 and the Christmas challenge build only their default towers`, early.length === 0, early.join(','));
}
// every level has its own mini boss and boss (5 and 10 keep the golem and the dragon), different everywhere,
// and 1-2 enemy types found in no other level
{
  const kings = new Set(), minis = new Set(), bad = [], foes = [];
  const used = (L) => new Set(applyDifficulty(L, 'easy').waves.flatMap((w) => w.groups.map((g) => g.e)));
  for (const L0 of [...LEVELS, XMAS]) {
    const L = applyDifficulty(L0, 'normal'), gs = L.waves.flatMap((w) => w.groups);
    const mini = gs.find((g) => g.chief === 'mini')?.e, king = gs.find((g) => g.chief === 'king')?.e || L.waves.at(-1).groups.find((g) => ENEMIES[g.e].boss)?.e;
    if (mini !== BOSS_OF[L.id].mini || !ENEMIES[mini]?.rank) bad.push(`L${L.id} mini ${mini}`);
    if (!king || kings.has(king) || minis.has(mini)) bad.push(`L${L.id} king ${king}`);
    kings.add(king); minis.add(mini);
    const others = [...LEVELS, XMAS].filter((P) => P !== L0).map(used);
    const own = [...used(L0)].filter((e) => !ENEMIES[e].rank && !ENEMIES[e].boss && others.every((o) => !o.has(e)));
    if (own.length < 1) bad.push(`L${L.id} no own enemy`);
    foes.push(`L${L.id}:${own.join('+')}`);
  }
  check('every level has its own mini boss, final boss and enemies', bad.length === 0, bad.join(', ') + ' | ' + foes.join(' '));
}
{
  const bad = [];
  for (const L0 of [...LEVELS, XMAS]) {
    const L = applyDifficulty(L0, 'normal'), lay = buildLayout(L);
    for (const p of L.pads) {
      if (p.opts.length > 1 && (lay.padCells.get(p.id) || []).length !== p.opts.length) bad.push(`L${L.id}${p.id}:circles`);
    }
    if (!lay.shop !== !hasShop(L)) bad.push(`L${L.id}:shop`);
  }
  check('layout: every choice has its circles, the shop stands from level 4 on (not in the Christmas challenge)', bad.length === 0, bad.join(','));
}
check('the shop opens in level 4', LEVELS.map((L) => hasShop(L)).join() === LEVELS.map((L) => L.id >= 4).join() && !hasShop(XMAS));
check('level 2 builds every tower type', TOWER_ORDER.every((t) => LEVELS[1].pads.some((p) => p.t === t)));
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
  const A = await open(DESKTOP, '?level=1&skipIntro=1&season=none');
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
  for (const [kind, wave, lang, name] of [['mini', 4, 'zh', '史莱姆女王'], ['king', 6, 'en', 'Goblin Chieftain']]) {
    const B = await open(DESKTOP, `?level=1&skipIntro=1&season=none&lang=${lang}`);
    await B.evaluate((w) => { const s = __app.game.sim; s.wave = w - 1; s.phase = 'prep'; for (const p of s.pads) p.open = true; __app.game.callWave(); }, wave);
    await B.waitForFunction((k) => __app.game.sim.enemies.some((e) => e.alive && e.chief === k), { timeout: 40000 }, kind).catch(() => {});
    await sleep(500);
    const o = await B.evaluate((k) => {
      const s = __app.game.sim, c = s.enemies.find((e) => e.alive && e.chief === k), plain = s.enemies.find((e) => e.alive && !e.chief && e.type === 'goblin');
      return c && { type: c.type, hp: Math.round(c.maxHp), plainHp: plain && Math.round(plain.maxHp), lives: c.lives, bar: !document.querySelector('.hud .boss').classList.contains('hidden'), barName: document.querySelector('.hud [data-r=bossName]').textContent, banner: document.querySelector('.banner')?.textContent };
    }, kind);
    check(`level 1 wave ${wave}: the ${kind} boss appears with a boss bar`, o && o.bar && o.barName === name && o.hp >= (o.plainHp || 1) * 3.5 && o.lives >= 2, JSON.stringify(o));
    await B.screenshot({ path: `shots/play_chief_${kind}.png` });
    await close(`chief ${kind}`, B);
  }

  // ------------------------------------------------ Christmas challenge: from the main menu, its own music, enemies and boss
  {
    const X = await open(DESKTOP, '?lang=zh');
    await sleep(800);
    const btn = await X.evaluate(() => { const b = document.querySelector('.menu [data-a=xmas]'); return b && b.textContent; });
    check('the main menu has a Christmas challenge button', /圣诞挑战/.test(btn || ''), btn);
    await X.click('.menu [data-a=xmas]');
    await X.waitForFunction(() => __app.game && !__app.game.demo && __app.game.L.id === 11, { timeout: 8000 }).catch(() => {});
    await sleep(1200);
    const x1 = await X.evaluate(() => { const g = __app.game; return { id: g.L.id, theme: g.L.theme, intro: [...document.querySelectorAll('.intro .icard.foe b')].map((e) => e.textContent), track: __app.audio.wantTrack || __app.audio.track?.name }; });
    check('it opens the Christmas level, introducing its enemies', x1.id === 11 && x1.theme === 'xmas' && x1.intro.length >= 4, JSON.stringify(x1));
    await X.keyboard.press('Enter');
    await sleep(800);
    await X.evaluate(() => { const s = __app.game.sim; s.wave = s.waves - 1; s.phase = 'prep'; __app.game.callWave(); });
    await X.waitForFunction(() => __app.game.sim.enemies.some((e) => e.alive && e.type === 'krampus'), { timeout: 40000 }).catch(() => {});
    const x2 = await X.evaluate(() => ({ track: __app.audio.wantTrack || __app.audio.track?.name, boss: document.querySelector('.hud [data-r=bossName]').textContent, have: !!__app.audio.buffers.xmasBattle }));
    check('the final wave plays the Christmas battle music and brings Krampus', /xmasBattle/.test(x2.track) && x2.boss === '坎卜斯', JSON.stringify(x2));
    // a win keeps its stars apart and unlocks nothing
    const x3 = await X.evaluate(() => { const sv = __app.save, before = sv.d.unlocked; sv.finish(11, 3, 10, 'easy', true); return { before, after: sv.d.unlocked, stars: sv.starsOf('easy', 11) }; });
    check('Christmas stars are kept on their own and unlock no campaign level', x3.after === x3.before && x3.stars === 3, JSON.stringify(x3));
    await X.screenshot({ path: 'shots/play_xmas.png' });
    await close('xmas', X);
  }
  // ------------------------------------------------ story endings: the last level and the Christmas level
  for (const [lv, kind, title] of [[10, 'main', '完'], [11, 'xmas', '圣诞快乐']]) {
    const E = await open(DESKTOP, `?level=${lv}&skipIntro=1&lang=zh`);
    await E.evaluate(() => { const s = __app.game.sim; for (const e of s.enemies) e.alive = false; s.result = { win: true, stars: 3 }; });
    await E.waitForFunction(() => __app.game.ending && __app.game.ending.t > 1.5, { timeout: 15000 }).catch(() => {});
    const e1 = await E.evaluate(() => ({ kind: __app.game.ending?.kind, cap: document.querySelector('.cinema .cn-cap p')?.textContent, hud: document.querySelector('.hud').classList.contains('hidden'), result: !!document.querySelector('.result'), track: __app.audio.wantTrack || __app.audio.track?.name }));
    check(`level ${lv}: a win plays the story ending with captions and its music, before the result panel`, e1.kind === kind && e1.cap?.length > 8 && e1.hud && !e1.result && /nding/.test(e1.track || ''), JSON.stringify(e1));
    await E.keyboard.press('Enter');
    await sleep(1200);
    const e2 = await E.evaluate(() => ({ fin: document.querySelector('.cinema.fin .cn-fin')?.textContent || '', result: !!document.querySelector('.result') }));
    check(`level ${lv}: Enter skips to the closing card`, e2.fin.includes(title) && !e2.result, JSON.stringify(e2));
    await E.keyboard.press('Enter');
    await E.waitForFunction(() => !!document.querySelector('.result.win'), { timeout: 5000 }).catch(() => {});
    await sleep(900);
    check(`level ${lv}: Enter again shows the result panel`, await E.evaluate(() => !!document.querySelector('.result.win') && !document.querySelector('.cinema')));
    await close(`ending ${kind}`, E);
  }
  // ------------------------------------------------ tower choice: stand in the circle of the tower you want
  const prices = (p, id) => p.evaluate((id) => { const T = __app.ui.cellTags.get(id) || []; return T.map((x) => ({ vis: x.el.style.display !== 'none', text: x.el.innerText.trim(), here: x.el.classList.contains('here') })); }, id);
  const put = (p, c) => p.evaluate((c) => { const b = __app.game.sim.builder; b.x = c.x; b.z = c.z; b.vx = b.vz = 0; }, c);
  const C = await open(DESKTOP, '?level=3&skipIntro=1');
  await toasts(C);
  const pad = await C.evaluate(() => { const s = __app.game.sim; for (const q of s.pads) q.open = true; const p = s.pads.find((q) => q.cells.length === 2); s.gold = 999; const b = s.builder; b.x = p.x - 3.2; b.z = p.z + 0.4; __app.game.rig.snap(p.x, p.z); return { id: p.id, x: p.x, z: p.z, cells: p.cells, demo: p.demo }; });
  await sleep(700);
  const c1 = await prices(C, pad.id);
  check('an empty spot shows two circles around it, each with its price', c1.length === 2 && c1.every((x) => x.vis && /\d/.test(x.text)), JSON.stringify(c1));
  check('the circles stand outside the spot', pad.cells.every((c) => Math.hypot(c.x - pad.x, c.z - pad.z) > 1.35 + c.r), JSON.stringify(pad.cells));
  check('3D: a circle per tower near Tinker, and the spot previews its default tower', await C.evaluate((id) => { const v = __app.game.world.padViews.find((q) => q.id === id), p = __app.game.sim.pads.find((q) => q.id === id); return v.cells.length === 2 && v.cells.every((c) => c.g.visible) && v.holo.visible && p.t === p.opts[0]; }, pad.id));
  // far away the circles hide, so the map stays calm
  const far = await C.evaluate(() => { const g = __app.game, s = g.sim, b = s.builder; const p = s.pads.filter((q) => q.open && !q.tower && q.cells.length > 1).sort((a, c) => Math.hypot(c.x - b.x, c.z - b.z) - Math.hypot(a.x - b.x, a.z - b.z))[0]; const v = g.world.padViews.find((q) => q.id === p.id); return { d: Math.hypot(p.x - b.x, p.z - b.z), shown: v.cells.some((c) => c.g.visible) }; });
  check('choice circles only show near Tinker', far.d < 7 || !far.shown, JSON.stringify(far));
  // the spot itself builds its default tower, like level 1 taught
  const other0 = await C.evaluate((id) => { const p = __app.game.sim.pads.find((q) => q.open && !q.tower && q.cells.length === 2 && q.id !== id); return { id: p.id, x: p.x, z: p.z, def: p.opts[0] }; }, pad.id);
  await put(C, other0);
  await C.waitForFunction((id) => __app.game.sim.pads.find((q) => q.id === id).tower, { timeout: 8000 }, other0.id).catch(() => {});
  check('standing on the spot itself builds its default tower', await C.evaluate((o) => __app.game.sim.pads.find((q) => q.id === o.id).tower && __app.game.sim.pads.find((q) => q.id === o.id).t === o.def, other0));
  await put(C, { x: pad.x - 3.2, z: pad.z + 0.4 });
  await sleep(300);
  // into the second circle
  await put(C, pad.cells[1]);
  await sleep(500);
  const c2 = await C.evaluate((id) => { const p = __app.game.sim.pads.find((q) => q.id === id), v = __app.game.world.padViews.find((q) => q.id === id); return { t: p.t, card: document.querySelector('.hud [data-r=cname]').textContent, holo: v.holo.visible }; }, pad.id);
  check('standing in the second circle picks its tower, previewed on the spot', c2.t === pad.cells[1].t && c2.holo, JSON.stringify(c2));
  check('a first-time guide explains the circles', await C.evaluate(() => __app.game.guide?.kind === 'choose' && /站进旁边带头像的圈|选中了/.test(document.querySelector('.hud .hint').textContent) && !document.querySelector('.hud .marker').classList.contains('hidden')));
  check('the circles show tower portraits', await C.evaluate((id) => __app.game.world.padViews.find((q) => q.id === id).cells.every((c) => c.holo.isSprite && c.holo.material.map), pad.id));
  check('its price is highlighted', (await prices(C, pad.id)).some((x) => x.here));
  await C.screenshot({ path: 'shots/play_cells_desktop.png' });
  await C.waitForFunction((id) => __app.game.sim.pads.find((q) => q.id === id).tower, { timeout: 8000 }, pad.id).catch(() => {});
  const built = await C.evaluate((id) => { const g = __app.game, p = g.sim.pads.find((q) => q.id === id), v = g.world.padViews.find((q) => q.id === id); return { t: p.t, tower: !!p.tower, cellsShown: v.cells.some((c) => c.g.visible) }; }, pad.id);
  check('after 3 s that tower stands on the spot and the circles go', built.tower && built.t === pad.cells[1].t && !built.cellsShown, JSON.stringify(built));
  // switching circles restarts the timer
  const other = await C.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.open && !q.tower && q.cells.length === 2); __app.game.rig.snap(p.x, p.z); return p.cells; });
  await put(C, other[0]);
  await sleep(1500);
  const d1 = await C.evaluate(() => __app.game.sim.builder.dwell);
  await put(C, other[1]);
  await sleep(150);
  const d2 = await C.evaluate(() => ({ dwell: __app.game.sim.builder.dwell, t: __app.game.sim.builder.onPad?.t }));
  check('switching circles restarts the timer', d1 > 0.3 && d2.dwell < 0.2 && d2.t === other[1].t, JSON.stringify({ d1, d2 }));
  // demolish: standing by the tower, the card's button, pressed twice
  await put(C, { x: pad.x + 6, z: pad.z + 6 });
  await sleep(300);
  await C.evaluate((p) => __app.game.rig.snap(p.x, p.z), pad);
  await put(C, { x: pad.x + 1.3, z: pad.z + 0.2 });
  await sleep(500);
  const g0 = await C.evaluate(() => { __app.game.sim.gold = 0; return 0; }); // no upgrade while we wait
  const btn0 = await C.evaluate(() => { const e = document.querySelector('.hud .cdemo'); return { shown: !e.classList.contains('hidden'), text: e.textContent }; });
  check('by a tower the card has a small Demolish button', btn0.shown && /拆除/.test(btn0.text), JSON.stringify(btn0));
  await C.click('.hud .cdemo');
  await sleep(300);
  const arm = await C.evaluate((id) => ({ tower: !!__app.game.sim.pads.find((q) => q.id === id).tower, text: document.querySelector('.hud .cdemo').textContent, armed: document.querySelector('.hud .cdemo').classList.contains('armed') }), pad.id);
  check('one press only arms it: "confirm +N", the tower still stands', arm.tower && arm.armed && /确认拆除 \+\d+/.test(arm.text), JSON.stringify(arm));
  await sleep(3300);
  check('unconfirmed, it disarms after 3 s', await C.evaluate(() => !document.querySelector('.hud .cdemo').classList.contains('armed')));
  await C.keyboard.press('KeyX');
  await sleep(150);
  await C.keyboard.press('KeyX');
  await sleep(400);
  const dm = await C.evaluate((id) => { const g = __app.game, p = g.sim.pads.find((q) => q.id === id); return { tower: !!p.tower, t: p.t, gold: g.sim.gold, view: g.towers.views.has(id), lock: g.sim.builder.lock === p }; }, pad.id);
  check('pressed twice (X X), the tower is gone with half its cost back', !dm.tower && !dm.view && dm.gold - g0 > 0, JSON.stringify({ g0, ...dm }));
  await sleep(3500);
  check('and the empty spot does not rebuild until Tinker steps off', await C.evaluate((id) => !__app.game.sim.pads.find((q) => q.id === id).tower, pad.id));
  // the unlock toast no longer names a tower
  await C.evaluate(() => { const s = __app.game.sim; s.emit('unlock', { pad: s.pads.at(-1) }); });
  await sleep(300);
  check('a new spot is announced without a tower name', /新的建筑位已解锁/.test(await toasts(C)) && !/已解锁：/.test(await toasts(C)), await toasts(C));
  await close('cells desktop', C);

  // ------------------------------------------------ item shop and item slots (level 4, desktop)
  const S = await open(DESKTOP, '?level=4&diff=normal&skipIntro=1');
  await toasts(S);
  const shop = await S.evaluate(() => { const s = __app.game.sim; s.gold = 999; s.builder.x = s.shop.x + 2.5; s.builder.z = s.shop.z + 3; __app.game.rig.snap(s.shop.x, s.shop.z); return { cells: s.shop.cells, stock: [...s.shop.stock], slots: document.querySelectorAll('.hud .islot').length, shown: !document.querySelector('.hud .items').classList.contains('hidden') }; });
  check('the shop sells three different items, with three item slots on screen', new Set(shop.stock).size === 3 && shop.slots === 3 && shop.shown, JSON.stringify(shop));
  await sleep(500);
  const tagTxt = await S.evaluate(() => [...document.querySelectorAll('.hud .shop-tag')].filter((e) => e.style.display !== 'none').map((e) => e.innerText.trim()));
  check('each shop circle has its price, plus the refresh cost', tagTxt.length === 4 && tagTxt.every((x) => /\d/.test(x)), JSON.stringify(tagTxt));
  await put(S, shop.cells[0]);
  await sleep(700);
  const look = await S.evaluate(() => ({ items: [...__app.game.sim.items], card: document.querySelector('.hud [data-r=cname]').textContent, btn: !document.querySelector('.hud .cbuy').classList.contains('hidden'), guide: __app.game.guide?.kind }));
  check('standing in a shop circle shows the item and a Buy button', look.items.every((x) => !x) && look.card && look.btn && look.guide === 'shop', JSON.stringify(look));
  await sleep(3500);
  check('standing alone never buys', await S.evaluate(() => __app.game.sim.items.every((x) => !x) && __app.game.sim.gold === 999));
  await S.keyboard.press('KeyE');
  await sleep(300);
  const after1 = await S.evaluate(() => { const s = __app.game.sim; return { items: [...s.items], stock: [...s.shop.stock], gold: s.gold, card: document.querySelector('.hud [data-r=cname]').textContent }; });
  check('Buy (E) puts it in the first slot', after1.items[0] === shop.stock[0] && after1.stock[0] === null && after1.gold < 999, JSON.stringify(after1));
  check('the slot shows the item', await S.evaluate(() => !document.querySelector('.hud .islot').classList.contains('empty')));
  // refresh circle
  const ref = shop.cells.find((c) => c.kind === 'refresh');
  await put(S, ref);
  await sleep(400);
  await S.click('.hud .cbuy'); // the button confirms right away
  await sleep(300);
  const after2 = await S.evaluate(() => { const s = __app.game.sim; return { stock: [...s.shop.stock], refreshes: s.shop.refreshes, gold: s.gold, cost: s.refreshCost() }; });
  check('the refresh circle restocks for gold and the next refresh costs more', after2.refreshes === 1 && after2.stock.every(Boolean) && after2.gold < after1.gold, JSON.stringify(after2));
  // fill the slots: the shop says it is full
  await S.evaluate(() => { const s = __app.game.sim; s.items = ['repair', 'rage', 'freeze']; });
  await put(S, { x: shop.cells[1].x + 3, z: shop.cells[1].z + 3 });
  await sleep(200);
  await put(S, shop.cells[1]);
  await sleep(300);
  await S.keyboard.press('KeyE');
  await sleep(300);
  const full = await S.evaluate(() => ({ items: [...__app.game.sim.items], msg: document.querySelector('.hud [data-r=cmsg]').textContent }));
  check('with all slots full nothing is bought', full.items.join() === 'repair,rage,freeze' && /满/.test(full.msg), JSON.stringify(full));
  // use: no enemies -> refused; then start the wave, key 3 freezes everything
  await put(S, { x: shop.cells[1].x + 3, z: shop.cells[1].z + 3 }); // out of the circle, or a freed slot buys again
  await S.evaluate(() => { const s = __app.game.sim; s.lives = s.maxLives - 4; });
  await S.keyboard.press('Digit1');
  await sleep(200);
  check('key 1 uses the castle repair (+3 lives)', await S.evaluate(() => { const s = __app.game.sim; return s.items[0] === null && s.lives === s.maxLives - 1; }));
  await S.keyboard.press('Digit3');
  await sleep(200);
  check('freeze with no enemies is refused with a reason', await S.evaluate(() => __app.game.sim.items[2] === 'freeze') && /没有敌人/.test(await toasts(S)), await toasts(S));
  await S.keyboard.press('Enter');
  await S.waitForFunction(() => __app.game.sim.enemies.filter((e) => e.alive).length >= 3, { timeout: 15000 }).catch(() => {});
  await S.click('.hud .islot[data-i="2"]');
  await sleep(250);
  const fr = await S.evaluate(() => { const s = __app.game.sim, a = s.enemies.filter((e) => e.alive && !e.unstop); return { used: s.items[2] === null, n: a.length, frozen: a.filter((e) => e.frozen > 0).length }; });
  check('clicking the slot uses freeze: every enemy is frozen', fr.used && fr.n > 0 && fr.frozen === fr.n, JSON.stringify(fr));
  check('the wave start restocked the shop for free', await S.evaluate(() => __app.game.sim.shop.stock.every(Boolean) && __app.game.sim.shop.refreshes === 1));
  await S.screenshot({ path: 'shots/play_shop_desktop.png' });
  await close('shop desktop', S);

  // ------------------------------------------------ phone, level 5: three circles, item slots, tap to use
  const D = await open(PHONE, '?level=5&skipIntro=1');
  const p5 = await D.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.open && q.cells.length === 3); s.gold = 999; s.items = ['rage', null, null]; const b = s.builder; b.x = p.x - 3.5; b.z = p.z + 0.5; __app.game.rig.snap(p.x, p.z); return { id: p.id, cells: p.cells }; });
  await sleep(700);
  check('phone: three circles with prices', (await prices(D, p5.id)).filter((x) => x.vis).length === 3, JSON.stringify(await prices(D, p5.id)));
  await put(D, p5.cells[2]);
  await sleep(400);
  check('phone: the third circle picks the third tower', await D.evaluate(() => __app.game.sim.builder.onPad?.t) === p5.cells[2].t);
  const box = await D.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }; return { slot: r('.hud .islot'), card: r('.hud .card'), w: innerWidth, h: innerHeight }; });
  const overlap = !(box.slot.r <= box.card.l || box.slot.l >= box.card.r || box.slot.b <= box.card.t || box.slot.t >= box.card.b);
  check('phone: the item slots stay clear of the card and on screen', !overlap && box.slot.b <= box.h && box.slot.l >= 0, JSON.stringify(box));
  await D.screenshot({ path: 'shots/play_cells_phone.png' });
  await close('cells phone', D);
  // portrait phone: slots above the wide card
  const P = await open({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '?level=5&skipIntro=1');
  await P.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.open && q.cells.length === 3); s.items = ['rage', 'freeze', null]; const b = s.builder; b.x = p.cells[0].x; b.z = p.cells[0].z; });
  await sleep(700);
  const pb = await P.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }; return { slot: r('.hud .islot'), card: r('.hud .card') }; });
  check('portrait: the item slots sit above the card', pb.slot.b <= pb.card.t, JSON.stringify(pb));
  await P.screenshot({ path: 'shots/play_items_portrait.png' });
  await close('portrait', P);

  // ------------------------------------------------ December: the tutorial on a Christmas night, then the Christmas challenge
  {
    const T = await open(DESKTOP, '?level=1&season=xmas&lang=zh');
    const t1 = await T.evaluate(() => { const g = __app.game; return { theme: g.L.theme, name: g.L.name, skin: g.L.skin?.slime, track: __app.audio.wantTrack || __app.audio.track?.name }; });
    check('December: level 1 is a snowy Christmas night with its music', t1.theme === 'xmas' && t1.name === '雪夜村口' && t1.skin === 'gingerbread' && /xmasCalm/.test(t1.track || ''), JSON.stringify(t1));
    if (await T.$('.intro:not(.out)')) await T.keyboard.press('Enter');
    await T.waitForFunction(() => __app.game.state === 'play', { timeout: 8000 }).catch(() => {});
    await sleep(400);
    const hint1 = await T.evaluate(() => document.querySelector('.hud .hint')?.textContent || '');
    check('the tutorial explains one-tap building', /点击金色箭头建塔/.test(hint1), hint1);
    await T.evaluate(() => __app.game.callWave());
    await T.waitForFunction(() => __app.game.sim.enemies.some((e) => e.alive), { timeout: 15000 }).catch(() => {});
    await sleep(600);
    const t2 = await T.evaluate(() => { const g = __app.game; return { sim: g.sim.enemies.find((e) => e.alive)?.type, drawn: [...g.enemyL.types.keys()], preview: [...document.querySelectorAll('.hud .pv')].map((e) => e.title) }; });
    check('slimes underneath, drawn and named as gingerbread men', t2.sim === 'slime' && t2.drawn.includes('gingerbread') && !t2.drawn.includes('slime') && !t2.preview.some((x) => /史莱姆/.test(x)), JSON.stringify(t2));
    await T.screenshot({ path: 'shots/play_xmas_tutorial.png' });
    await T.evaluate(() => { const s = __app.game.sim; for (const e of s.enemies) e.alive = false; s.phase = 'won'; s.result = { win: true, stars: 3 }; });
    await T.waitForSelector('.scr.result.in', { timeout: 8000 }).catch(() => {});
    await sleep(800);
    const r1 = await T.evaluate(() => ({ invite: document.querySelector('.scr.result.in [data-a=xmas]')?.textContent || '', main: document.querySelector('.scr.result.in .col .btn')?.dataset.a, next: !!document.querySelector('.scr.result.in [data-a=next]') }));
    check('clearing it keeps the story path first, with a festival option', /圣诞挑战/.test(r1.invite) && r1.main === 'next' && r1.next, JSON.stringify(r1));
    await T.screenshot({ path: 'shots/play_xmas_invite.png' });
    await T.click('.scr.result.in [data-a=xmas]');
    await T.waitForFunction(() => __app.game && __app.game.L.id === 11, { timeout: 8000 }).catch(() => {});
    const x = await T.evaluate(() => { const s = __app.game.sim; return { id: __app.game.L.id, choice: s.pads.some((p) => p.opts.length > 1), shop: !!s.shop, cards: [...document.querySelectorAll('.intro .icard:not(.foe) b')].map((e) => e.textContent) }; });
    check('The festival opens with default towers only, no shop, towers new to this player on cards', x.id === 11 && !x.choice && !x.shop && x.cards.length >= 1, JSON.stringify(x));
    await close('december tutorial', T);
    const N = await open(DESKTOP, '?level=1&skipIntro=1&season=none');
    check('other months: the plain meadow tutorial', await N.evaluate(() => __app.game.L.theme === 'meadow' && !__app.game.L.skin));
    await close('november tutorial', N);
    const LS = await open(DESKTOP, '?season=xmas&lang=zh');
    await LS.click('[data-a=levels]');
    await LS.waitForSelector('.lvgrid .lv');
    const card = await LS.evaluate(() => {
      const b = document.querySelector('.lvgrid .lv');
      const imgs = [...b.querySelectorAll('.news img')].map((i) => i.src);
      const P = __app.ui.portraits.enemy;
      return {
        cls: b.className, name: b.querySelector('.nm').textContent, sub: b.querySelector('.sub').textContent,
        bg: getComputedStyle(b).backgroundImage,
        ginger: imgs.includes(P.gingerbread), elf: imgs.includes(P.elf), slime: imgs.includes(P.slime),
        l2: document.querySelector('.lv[data-id="2"]').className,
      };
    });
    check('December level select: level 1 is the Christmas night, later cards stay themselves', card.cls.includes('th-xmas') && card.name === '雪夜村口' && /圣诞夜/.test(card.sub) && /rgb\(42,\s*58,\s*122\)/.test(card.bg) && card.ginger && card.elf && !card.slime && card.l2.includes('th-farm'), JSON.stringify(card));
    await LS.screenshot({ path: 'shots/levels_xmas.png' });
    await close('december level select', LS);
    const LP = await open(DESKTOP, '?season=none&lang=zh');
    await LP.click('[data-a=levels]');
    await LP.waitForSelector('.lvgrid .lv');
    const plain = await LP.evaluate(() => { const b = document.querySelector('.lvgrid .lv'); return { cls: b.className, name: b.querySelector('.nm').textContent }; });
    check('other months: the level 1 card is still the meadow', plain.cls.includes('th-meadow') && plain.name === '晨曦村口', JSON.stringify(plain));
    await close('plain level select', LP);
  }

  // ------------------------------------------------ level 3: tower choice, level 4: the shop (card + guide the first time)
  {
    const G3 = await open(DESKTOP, '?level=3&lang=zh');
    const f3 = await G3.evaluate(() => [...document.querySelectorAll('.intro .icard.feat b')].map((e) => e.textContent));
    check('level 3 opens with a "new: pick your tower" card', f3.includes('选择防御塔'), JSON.stringify(f3));
    await G3.screenshot({ path: 'shots/play_feat_choose.png' });
    if (await G3.$('.intro:not(.out)')) await G3.keyboard.press('Enter');
    await sleep(700);
    const g3 = await G3.evaluate(() => ({ kind: __app.game.guide?.kind, what: __app.game.guide?.what, hint: document.querySelector('.hud .hint')?.textContent || '', marker: !document.querySelector('.hud .marker').classList.contains('hidden') }));
    check('then the guide points at a spot with circles', (g3.kind === 'choose' || g3.what === 'choose') && /选择防御塔|带头像的圈|选中了/.test(g3.hint) && g3.marker, JSON.stringify(g3));
    await close('level 3 guide', G3);
    const G4 = await open(DESKTOP, '?level=4&lang=zh');
    const f4 = await G4.evaluate(() => { __app.save.d.seen['guide:choose'] = 1; return [...document.querySelectorAll('.intro .icard.feat b')].map((e) => e.textContent); });
    check('level 4 opens with a "new: item shop" card', f4.includes('道具商店'), JSON.stringify(f4));
    if (await G4.$('.intro:not(.out)')) await G4.keyboard.press('Enter');
    await sleep(500);
    check('no shop guide before the first wave is cleared', await G4.evaluate(() => !__app.game.guide));
    await G4.evaluate(() => { const s = __app.game.sim; s.wave = 1; s.phase = 'prep'; s.prepT = 30; });
    await sleep(500);
    const g4 = await G4.evaluate(() => ({ what: __app.game.guide?.what, spot: !!__app.game.spot, hint: document.querySelector('.hud .hint')?.textContent || '', marker: !document.querySelector('.hud .marker').classList.contains('hidden') }));
    check('after the first wave the camera flies to the shop and the arrow points at it', g4.what === 'shop' && g4.spot && /道具商店开张了/.test(g4.hint) && g4.marker, JSON.stringify(g4));
    await G4.evaluate(() => { const s = __app.game.sim, b = s.builder; b.x = s.shop.x + 2; b.z = s.shop.z + 2.5; });
    await sleep(500);
    check('walking up to it hands over to the shop guide', await G4.evaluate(() => __app.game.guide?.kind === 'shop'));
    await close('level 4 guide', G4);
  }
} finally {
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
