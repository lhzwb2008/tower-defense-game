// Pure simulation, checkpoint and local data regressions. No WebGL, network or time mocks.
import assert from 'node:assert/strict';
import { LEVELS, XMAS } from '../src/core/levels.js';
import { applyDifficulty } from '../src/core/difficulty.js';
import { runBot } from '../src/core/bot.js';
import { DT, Sim } from '../src/core/sim.js';
import { WalkTo } from '../src/core/walk.js';
import { dailyLevel, expedition, localDay } from '../src/core/daily.js';
import { DIFF_IDS, merge, dailyStars, sanitize } from '../src/core/progress.js';
import { checkpoint, restore, validCheckpoint } from '../src/core/checkpoint.js';
import { Save } from '../src/save.js';

const maps = [...LEVELS, XMAS];
const copy = x => JSON.parse(JSON.stringify(x));
const go = (s, target, pad) => {
  const w = new WalkTo(s, target, pad);
  for (let i = 0; i < 20 / DT; i++) {
    if (!w.move(s, DT)) break;
    s.step();
  }
  for (let i = 0; i < 4 / DT; i++) s.step();
};
// A short dwell is reserved for the first tutorial arrow tower.
for (const fast of [true,false]) {
  const s = new Sim(applyDifficulty(LEVELS[0]));
  const pad = s.pads.find(p => p.id === 'a'), start = s.gold;
  Object.assign(s.builder,{ x:pad.x, z:pad.z, vx:0, vz:0 });
  if (!fast) s.stats.built=1;
  let elapsed=0;
  while (!pad.tower && elapsed < 4) { s.step(); elapsed+=DT; }
  assert(pad.tower);
  assert.equal(start-s.gold,60);
  assert(Math.abs(elapsed-(fast ? 0.9 : s.dwellTime)) < 2*DT);
}
console.log('PASS first build timing, regular dwell and full cost');
let routes = 0;
const problems = [];
for (const map of maps) {
  const L = applyDifficulty(map);
  const { lay, pads } = new Sim(L);
  for (const a of pads) for (const j of [-1, ...a.cells.keys()]) {
    const s = new Sim(L, { layout: lay });
    s.pads.forEach(p => p.open = true);
    const p = s.pads[a.i], cell = p.cells[j] || p;
    s.gold = 10000;
    go(s, cell, p);
    routes++;
    if (!p.tower || p.t !== cell.t || s.stats.built !== 1) {
      problems.push([map.id, p.id, cell.t, j, 'build', s.builder.onPad?.id, p.t, s.builder.x, s.builder.z]);
      continue;
    }
    go(s, p, p);
    if (!p.tower.lv || s.stats.built !== 1) problems.push([map.id, p.id, cell.t, j, 'upgrade']);
  }
  // With towers already blocking the road, a route must never silently buy a different tower.
  const s = new Sim(L, { layout: lay });
  s.gold = 50000;
  s.pads.forEach(p => p.open = true);
  for (const p of s.pads) {
    const before = s.stats.built;
    go(s, p, p);
    if (!p.tower || s.stats.built !== before + 1) problems.push([map.id, p.id, 'obstacles', s.builder.onPad?.id]);
    routes++;
  }
}
if (problems.length) console.error(problems.slice(0, 10));
assert.equal(problems.length, 0, 'tap routing');
console.log('PASS', routes, 'walks to build, including alternate towers and obstacles');

let checks = 0;
const fixture = (L) => {
  const s = new Sim(L);
  assert.equal(checkpoint(s), null);
  s.gold = 7500;
  for (const p of s.pads.slice(0, 3)) {
    p.open = true;
    if (p.cells.length > 1) s.choose(p, p.cells.at(-1).t);
    s.doAction(p, s.padAction(p));
  }
  s.doAction(s.pads[0], s.padAction(s.pads[0]));
  s.pads[0].tower.broken = L.diff.id === 'hard';
  if (s.shop) {
    s.items[1] = s.shop.stock[1];
    s.shop.stock[1] = null;
    s.traps.push({ x: s.builder.x, z: s.builder.z, t: 3 });
  }
  s.buffs.haste = 2.25;
  s.chests.push({ x: s.builder.x, z: s.builder.z, t: 5, life: 20 });
  s.startWave();
  assert.equal(checkpoint(s), null);
  s.lives -= 2;
  s.time = 80;
  s.waveCleared();
  s.coins.push({ v: 5, src: 'enemy' });
  const m = s.pads.find(p => p.t === 'mine');
  if (m) {
    m.open = true;
    if (!m.tower) s.doAction(m, s.padAction(m));
    m.tower.store = 5;
    s.coins.push({ v: 5, src: 'mine', pad: m, x: m.x, z: m.z });
  }
  return s;
};
for (const map of maps) for (const d of DIFF_IDS) {
  const L = applyDifficulty(map, d);
  const s = fixture(L);
  for (let i = 1; i < L.waves.length; i++) {
    s.wave = i;
    s.prepT = L.waves[i].prep;
    for (const p of s.pads) if (typeof p.u === 'number' && i >= p.u) p.open = true;
    const cp = copy(checkpoint(s)), r = new Sim(L, { layout: s.lay });
    assert(validCheckpoint(cp) && restore(r, cp), 'resume ' + map.id + '/' + d + '/' + i);
    assert.equal(r.wave, i);
    assert.equal(r.lives, s.lives);
    assert.equal(r.gold, s.gold + 5);
    assert.equal(r.stats.gold, s.stats.gold + 5);
    assert.deepEqual(checkpoint(r).pads, cp.pads);
    assert.deepEqual(checkpoint(r).mines, cp.mines);
    assert.deepEqual(checkpoint(r).chests, cp.chests);
    assert.deepEqual(checkpoint(r).items, cp.items);
    assert.deepEqual(checkpoint(r).traps, cp.traps);
    assert.deepEqual(checkpoint(r).shop, cp.shop);
    assert.equal(r.rng.state(), s.rng.state());
    assert.equal(r.buffs.haste, s.buffs.haste);
    r.startWave();
    assert.equal(r.wave, i + 1);
    assert.equal(r.gold, cp.gold + Math.floor(cp.prep) * 2);
    for (let j = 0; j < 120; j++) r.step();
    assert(Number.isFinite(r.gold) && r.spawnQ.length > 0);
    checks++;
  }
}
console.log('PASS', checks, 'wave checkpoints, all layouts and difficulties');

const cp = copy(checkpoint(fixture(applyDifficulty(LEVELS[0]))));
for (const bad of [null, 1, {}, { ...cp, v: 20 }, { ...cp, lives: -1 }, { ...cp, diff: 'xx' }, { ...cp, gold: NaN },
  { ...cp, wave: -1 }, { ...cp, x: 2000 }, { ...cp, seed: null }, { ...cp, pads: [] }, { ...cp, pads: cp.pads.map(() => null) }]) {
  assert.equal(validCheckpoint(bad), false);
}
assert(!restore(new Sim(applyDifficulty(LEVELS[0], 'hard')), cp));
assert(!restore(new Sim(applyDifficulty(XMAS)), cp));
assert(!restore(new Sim(dailyLevel(20810)), cp));

const day = localDay(new Date(2026, 11, 21, 16));
const combos = new Set();
for (let i = 0; i < 366; i++) {
  const n = localDay(new Date(2026, 11, 21 + i, 0, 1));
  assert.equal(n, day + i);
  const a = expedition(n);
  combos.add(a.level + a.id);
  assert.notEqual(expedition(n + 1).boss, a.boss);
  assert.notEqual(expedition(n + 1).id, a.id);
}
assert.equal(combos.size, 20);
let good = 0, casual = 0;
for (let i = 20808; i < 20828; i++) {
  const L = dailyLevel(i);
  assert.equal(L.waves.length, 3);
  assert(L.waves[2].groups.some(g => g.e === L.daily.boss));
  assert(L.pads.some(p => p.t === L.daily.tower && p.u == null));
  assert(!new Sim(L).shop);
  for (const skill of ['good', 'casual']) {
    const { sim, t } = runBot(Sim, L, skill, { seed: i });
    assert(t < 300 && sim.result);
    if (sim.result.win) skill === 'good' ? good++ : casual++;
  }
}
assert.equal(good, 20);
assert(casual >= 16);
console.log('PASS 366 dates, all 20 raids, wins', { good, casual });

const data = new Map(), key = 'builders-stand.v1';
globalThis.localStorage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
data.set(key, JSON.stringify({ unlocked: 3, stars: { 1: 3, 2: 2 }, settings: { lang: 'en' } }));
let save = new Save();
assert.equal(save.settings.lang, 'en');
assert.equal(save.storyStars(), 5);
assert.equal(save.freeStars(), 5);
assert(save.saveRun(cp));
assert(save.saveRun(checkpoint(fixture(applyDifficulty(XMAS)))));
save = new Save();
assert.deepEqual(save.runFor(), cp);
assert(save.runFor(XMAS.id));
assert(!save.runFor(1, 'hard'));
assert.equal(save.finishDaily(day, 10, 67).added, 2);
assert.equal(save.finishDaily(day, 8, 48).improved, false);
assert.equal(save.finishDaily(day, 10, 58).added, 0);
assert.equal(save.dailyBest(day).seconds, 58);
assert.equal(save.storyStars(), 5);
assert.equal(save.freeStars(), 7);
assert(save.buyPerk('gold'));
assert.equal(save.freeStars(), 5);
assert.equal(save.d.unlocked, 3);
assert.deepEqual(save.runFor(), cp);
save = new Save();
assert.equal(save.perkRank('gold'), 1);
const remote = { daily: [{ day, lives: 11, seconds: 90 }, { day: day + 2, lives: 12, seconds: 90 }] };
const combined = merge(save.d, remote);
assert.deepEqual(combined, merge(remote, save.d));
assert.deepEqual(combined, merge(combined, remote));
assert.equal(dailyStars(combined), 3);
assert.equal(combined.daily[1].lives, 11);
save.use({ name: 'Tester', key: 'tester' }, combined);
save.clearGuest();
assert.deepEqual(save.runFor(), cp);
save.use(null);
assert(!save.runFor());
assert.equal(save.totalStars(), 0);
save.use({ name: 'Tester', key: 'tester' });
assert.equal(save.totalStars(), 8);
assert.deepEqual(save.runFor(), cp);
for (let i = 3; i <= 25; i++) save.finishDaily(day + i, 12, 70);
assert.equal(save.d.daily.length, 14);
assert.equal(dailyStars(save.d), 8);
save.finish(1, 2, 10, cp.diff);
assert(!save.runFor() && save.runFor(XMAS.id));
assert.equal(sanitize({ daily: [null, {}, remote.daily[0], { day, lives: 13, seconds: 2 }] }).daily.length, 1);
globalThis.localStorage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
const noStorage = new Save();
assert.equal(noStorage.saveRun(cp), false);
assert.deepEqual(noStorage.runFor(), cp);
assert.equal(noStorage.finishDaily(day, 10, 70).added, 2);
assert(noStorage.canBuy() && noStorage.buyPerk('wrench'));
console.log('PASS old saves, best by date, offline/online merge, player separation, blocked storage');
