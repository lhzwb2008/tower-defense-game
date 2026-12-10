// End-to-end check of the difficulty features through the real input path (clicks + mouse joystick).
// usage: node tools/e2e-diff.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.setViewport({ width: 1280, height: 720 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };

// fresh profile with a v1 save (stars without difficulty) to exercise the migration
await page.goto('file://' + path.resolve('dist/index.html'), { waitUntil: 'load' });
await page.evaluate(() => localStorage.setItem('builders-stand.v1', JSON.stringify({ unlocked: 3, stars: { 1: 3, 2: 2 }, perks: {}, seen: {}, settings: {} })));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction('window.__ready === true');
await sleep(800);
const mig = await page.evaluate(() => ({ easy: __app.save.d.stars.easy, normal: __app.save.d.stars.normal, total: __app.save.totalStars(), diff: __app.save.diff }));
check('v1 save migrates to easy', mig.easy[1] === 3 && mig.easy[2] === 2 && Object.keys(mig.normal).length === 0 && mig.total === 5, JSON.stringify(mig));

// menu -> level select -> pick 困难 -> level 2
await page.click('[data-a=levels]');
await sleep(500);
await page.click('[data-d=hard]');
await sleep(300);
const tab = await page.evaluate(() => ({ on: document.querySelector('.dseg .on')?.dataset.d, saved: __app.save.diff, desc: document.querySelector('.ddesc')?.textContent }));
check('difficulty tab switches and persists', tab.on === 'hard' && tab.saved === 'hard', JSON.stringify(tab));
await page.click('.lv[data-id="2"]');
await sleep(900);
const lv = await page.evaluate(() => ({ diff: __app.game.sim.D.id, introHasDiff: !!document.querySelector('.intro .dcard'), bombers: __app.game.L.waves.flatMap((w) => w.groups).filter((g) => g.e === 'bomber').length }));
check('level starts on hard with intro card and bombers', lv.diff === 'hard' && lv.introHasDiff && lv.bombers > 0, JSON.stringify(lv));
await page.mouse.click(640, 360); // dismiss intro
await sleep(900);

// HUD fullscreen button
const fsBtn = await page.$('.hud [data-a=full]');
const fsVis = fsBtn && await page.evaluate((el) => getComputedStyle(el).display !== 'none', fsBtn);
check('in-game fullscreen button visible', !!fsVis);
await fsBtn.click();
await sleep(700);
const fsOn = await page.evaluate(() => ({ el: !!document.fullscreenElement, label: document.querySelector('.hud [data-a=full]').getAttribute('aria-label') }));
check('fullscreen button enters fullscreen', fsOn.el && fsOn.label === '退出全屏', JSON.stringify(fsOn));
await fsBtn.click();
await sleep(700);
const fsOff = await page.evaluate(() => ({ el: !!document.fullscreenElement, label: document.querySelector('.hud [data-a=full]').getAttribute('aria-label') }));
check('fullscreen button exits fullscreen', !fsOff.el && fsOff.label === '全屏', JSON.stringify(fsOff));
const dchip = await page.evaluate(() => document.querySelector('.hud .wave .dchip')?.textContent);
check('HUD shows difficulty chip', dchip === '困难', dchip);

// steer the builder with a held mouse drag (virtual joystick)
const st = () => page.evaluate(() => { const s = __app.game.sim, b = s.builder; return { x: b.x, z: b.z, gold: s.gold, dwell: b.dwell, act: b.act && b.act.kind }; });
async function walkTo(tx, tz, stop = 0.35) {
  await page.mouse.move(640, 500);
  await page.mouse.down();
  for (let i = 0; i < 120; i++) {
    const s = await st();
    const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
    if (d < stop) break;
    const k = Math.min(1, d / 1.2) * 60;
    await page.mouse.move(640 + (dx / d) * k, 500 + (dz / d) * k);
    await sleep(70);
  }
  await page.mouse.up();
}

// build the first tower for real, then break it and repair it for real
// a spot with a tower choice is built from one of its circles (the default one here)
const padA = await page.evaluate(() => { const p = __app.game.sim.pads.find((q) => q.id === 'a'), c = p.cells[0] || p; return { x: p.x, z: p.z, cx: c.x, cz: c.z }; });
await walkTo(padA.cx, padA.cz);
await sleep(4200);
let built = await page.evaluate(() => !!__app.game.sim.pads.find((q) => q.id === 'a').tower);
check('builds a tower by standing in its circle', built);
await walkTo(padA.x + 3.2, padA.z + 1.0, 0.5); // step away
await page.evaluate(() => { const s = __app.game.sim; s.breakTower(s.pads.find((q) => q.id === 'a'), 'bomb'); });
await sleep(400);
const brokenUi = await page.evaluate(() => ({ broken: __app.game.sim.pads.find((q) => q.id === 'a').tower.broken, tag: [...document.querySelectorAll('.tag.broken')].some((t) => t.style.display !== 'none') }));
check('broken tower shows repair tag', brokenUi.broken && brokenUi.tag, JSON.stringify(brokenUi));
const firesBroken = await page.evaluate(() => { const s = __app.game.sim, p = s.pads.find((q) => q.id === 'a'); const e = s.spawn('slime', { p: 0, s: 0 }); e.x = p.x + 1; e.z = p.z; const before = p.tower.shots; for (let i = 0; i < 120; i++) s.updateTowers(1 / 60); e.alive = false; return p.tower.shots - before; });
check('broken tower does not fire', firesBroken === 0, `shots=${firesBroken}`);
const gold0 = (await st()).gold;
await walkTo(padA.x + 1.25, padA.z, 0.3);
await sleep(REPAIR_WAIT());
function REPAIR_WAIT() { return 1700; }
const rep = await page.evaluate(() => ({ broken: __app.game.sim.pads.find((q) => q.id === 'a').tower.broken, repairs: __app.game.sim.stats.repairs }));
const gold1 = (await st()).gold;
check('standing next to it repairs for free', !rep.broken && rep.repairs === 1 && gold1 >= gold0, JSON.stringify({ ...rep, gold0, gold1 }));

// chest pickup -> buff applied
const ch = await page.evaluate(() => { const s = __app.game.sim, b = s.builder; s.dropChest(b.x + 3, b.z + 0.5); const c = s.chests[s.chests.length - 1]; return c ? { x: c.x, z: c.z } : null; });
check('chest drops at a reachable spot', !!ch, JSON.stringify(ch));
await sleep(500);
const tagVis = await page.evaluate(() => [...document.querySelectorAll('.chest-tag')].some((t) => t.style.display !== 'none'));
check('chest has a countdown marker', tagVis);
await page.evaluate(() => { window.__opened = null; const s = __app.game.sim; const orig = s.openChest.bind(s); s.openChest = (c) => { orig(c); window.__opened = s.events.filter((e) => e.type === 'chestOpen').map((e) => e.buff)[0] || 'opened'; }; });
if (ch) await walkTo(ch.x, ch.z, 0.4);
await sleep(600);
const opened = await page.evaluate(() => ({ buff: window.__opened, chests: __app.game.sim.stats.chests, left: __app.game.sim.chests.length, banner: document.querySelector('.banner')?.textContent }));
check('walking over the chest opens it', opened.chests === 1 && opened.left === 0 && !!opened.buff, JSON.stringify(opened));

// wave preview shows affix icons on a wave with affixed elites
const ax = await page.evaluate(() => { const s = __app.game.sim; for (let n = 1; n <= s.waves; n++) { const info = s.waveInfo(n); if (info.some((g) => g.affix && g.affix.length)) return n; } return 0; });
check('some hard wave has affixed elites', ax > 0, `wave ${ax}`);

// results: winning on hard records hard stars only
await page.evaluate(() => { const s = __app.game.sim; s.phase = 'won'; s.result = { win: true, stars: 2 }; });
await sleep(2600);
const res = await page.evaluate(() => ({ chip: document.querySelector('.result .rsub .dchip')?.textContent, hard: __app.save.d.stars.hard[2], easy: __app.save.d.stars.easy[2] }));
check('result shows difficulty and saves hard stars separately', res.chip === '困难' && res.hard === 2 && res.easy === 2, JSON.stringify(res));
await page.click('[data-a=next]');
await sleep(800);
const nextDiff = await page.evaluate(() => ({ id: __app.game.L.id, diff: __app.game.sim.D.id }));
check('next level keeps the difficulty', nextDiff.id === 3 && nextDiff.diff === 'hard', JSON.stringify(nextDiff));

// easy is untouched
await page.evaluate(() => __app.startLevel(4, 'easy'));
await sleep(600);
const easy = await page.evaluate(() => ({ bombers: __app.game.L.waves.flatMap((w) => w.groups).filter((g) => g.e === 'bomber').length, affix: __app.game.L.waves.flatMap((w) => w.groups).filter((g) => g.affix && g.affix.length).length, chip: document.querySelector('.hud .wave .dchip')?.classList.contains('hidden') }));
check('easy has no bombers / affixes and shows its chip (normal is the default)', easy.bombers === 0 && easy.affix === 0 && easy.chip === false, JSON.stringify(easy));

// fullscreen entered on the menu carries into a level; Chrome then matches (display-mode: fullscreen),
// which must not hide the HUD button
await page.mouse.click(640, 360); // dismiss the level 4 intro, it would swallow the next click
await sleep(500);
await page.evaluate(() => __app.menu());
await sleep(700);
await page.click('.menu [data-a=full]');
await sleep(700);
await page.click('.menu [data-a=play]');
await sleep(900);
await page.mouse.click(640, 360); // dismiss intro
await sleep(700);
const fsCarry = await page.evaluate(() => { const b = document.querySelector('.hud [data-a=full]'); return { fs: !!document.fullscreenElement, shown: getComputedStyle(b).display !== 'none', label: b.getAttribute('aria-label') }; });
check('HUD fullscreen button stays usable after entering fullscreen on the menu', fsCarry.fs && fsCarry.shown && fsCarry.label === '退出全屏', JSON.stringify(fsCarry));
if (fsCarry.fs) await page.evaluate(() => document.exitFullscreen());

console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close();
process.exit(fails || errs.length ? 1 : 0);
