// A safe boundary is the preparation period: no live enemies, damage queue or partial wave.
// Keep it on this device, under the same player key as the campaign. Cloud progression merges
// independently, so an old tab cannot resurrect a finished wave on another device.
import { LEVELS, XMAS, levelById } from './levels.js';
import { TOWERS, ITEM_ORDER, SHOP } from './defs.js';
import { DIFF_IDS } from './progress.js';
import { RNG } from './rng.js';

const valid = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const bounded = (n, hi, fallback = 0) => valid(n, 0, hi) ? n : fallback;
const integer = (n, lo, hi) => Number.isInteger(n) && valid(n, lo, hi);
const cleanItem = (id) => ITEM_ORDER.includes(id) ? id : null;
const choice = (p) => p.tower ? { t: p.t, lv: p.tower.lv, broken: p.tower.broken, cd: p.tower.cd, mineT: p.tower.mineT,
  angle: p.tower.angle, shots: p.tower.shots, dmg: p.tower.dmg, kills: p.tower.kills, stunT: p.tower.stunT } : null;

export function checkpoint(s) {
  if (s.L.daily || s.phase !== 'prep' || s.result || s.wave < 1 || s.wave >= s.waves) return null;
  const b = s.builder;
  // Enemies' gold already flies to Tinker automatically at wave end. Mine coins still have to be collected.
  const loot = s.coins.reduce((n, c) => n + (c.src === 'mine' ? 0 : c.v), 0);
  return {
    v: 1, id: s.L.id, diff: s.D.id, wave: s.wave, prep: Math.max(0, s.prepT), time: s.time, seed: s.rng.state(),
    x: b.x, z: b.z, gold: s.gold + loot, lives: s.lives, stats: { ...s.stats, gold: s.stats.gold + loot },
    pads: s.pads.map(p => ({ open: p.open, tower: choice(p) })),
    mines: s.coins.filter(c => c.src === 'mine' && c.pad.tower).map(c => [c.pad.i, c.x, c.z, c.v]),
    chests: s.chests.map(c => [c.x, c.z, c.life - c.t]), traps: s.traps.map(c => [c.x, c.z, c.t]),
    buffs: { ...s.buffs }, items: s.items.slice(),
    shop: s.shop && { stock: s.shop.stock.slice(), refreshes: s.shop.refreshes, seed: s.shop.rng.state() },
  };
}

export function validCheckpoint(cp, unlocked = LEVELS.length) {
  if (cp?.v !== 1 || !(integer(cp.id, 1, Math.min(LEVELS.length, unlocked)) || cp.id === XMAS.id) ||
    !DIFF_IDS.includes(cp.diff) || !integer(cp.gold, 0, 10000000) || !integer(cp.lives, 1, 500)) return false;
  const L = levelById(cp.id);
  return integer(cp.wave, 1, L.waves.length - 1) && valid(cp.prep, 0, 120) && valid(cp.time, 0, 8640000) &&
    integer(cp.seed, 0, 0xffffffff) && valid(cp.x, 0, L.size[0]) && valid(cp.z, 0, L.size[1]) &&
    Array.isArray(cp.pads) && cp.pads.length === L.pads.length &&
    cp.pads.every(p => typeof p?.open === 'boolean' && (!p.tower || p.open && typeof p.tower.t === 'string' &&
      Object.prototype.hasOwnProperty.call(TOWERS, p.tower.t) && integer(p.tower.lv, 0, TOWERS[p.tower.t].levels.length - 1)));
}

// Restore into a fresh Sim. All coordinates, tower choices and counters come through an allowlist.
// Do not use doAction: no second payment, build effects, shop refresh or wave reward on resume.
export function restore(s, cp) {
  if (!validCheckpoint(cp) || s.L.daily || cp.id !== s.L.id || cp.diff !== s.D.id ||
    cp.pads.some((row, i) => row.tower && !s.pads[i].opts.includes(row.tower.t))) return false;
  s.wave = cp.wave; s.time = cp.time; s.gold = cp.gold; s.lives = Math.min(cp.lives, s.maxLives);
  s.rng = new RNG(cp.seed);
  s.prepT = Math.min(cp.prep, s.L.waves[cp.wave].prep ?? s.L.prep);
  for (const k of Object.keys(s.stats)) s.stats[k] = bounded(cp.stats?.[k], 1e8);
  s.stats.maxGold = Math.max(s.stats.maxGold, s.gold);
  const b = s.builder;
  if (s.lay.walkable(cp.x, cp.z)) { b.x = cp.x; b.z = cp.z; }
  cp.pads.forEach(({ open, tower: tr }, i) => {
    const p = s.pads[i];
    p.open = open || p.u == null || typeof p.u === 'number' && s.wave >= p.u;
    if (!tr) return;
    p.t = tr.t; p.def = TOWERS[p.t];
    p.tower = { lv: tr.lv, broken: tr.broken === true, cd: bounded(tr.cd, 30), stunT: bounded(tr.stunT, 60),
      store: 0, mineT: bounded(tr.mineT, 60), angle: valid(tr.angle, -7, 7) ? tr.angle : 0,
      spent: p.def.levels.slice(0, tr.lv + 1).reduce((n, lv) => n + lv.cost, 0),
      kills: bounded(tr.kills, 1e6), shots: bounded(tr.shots, 1e7), dmg: bounded(tr.dmg, 1e10), firing: false, tgt: null };
    if (Math.hypot(p.x - b.x, p.z - b.z) < 1.8) b.lock = p;
  });
  for (const k in s.buffs) s.buffs[k] = bounded(cp.buffs?.[k], 120);
  if (s.shop) {
    s.items = s.items.map((_, i) => cleanItem(cp.items?.[i]));
    if (Array.isArray(cp.shop?.stock) && cp.shop.stock.length === s.shop.stock.length) {
      s.shop.stock = cp.shop.stock.map(cleanItem);
      s.shop.refreshes = Math.floor(bounded(cp.shop.refreshes, 1000));
      s.shop.rng = new RNG(bounded(cp.shop.seed, 0xffffffff, cp.seed));
    }
  }
  const list = (a, n) => Array.isArray(a) ? a.slice(0, n).filter(Array.isArray) : [];
  const inside = (x, z) => valid(x, 0, s.lay.W) && valid(z, 0, s.lay.H);
  for (const [i, x, z, v] of list(cp.mines, 80)) {
    const p = integer(i, 0, s.pads.length - 1) && s.pads[i], tw = p?.tower;
    if (!tw || p.def.kind !== 'mine' || !integer(v, 1, 1000) || !inside(x, z) || tw.store >= p.def.levels[tw.lv].store) continue;
    tw.store += v;
    s.coins.push({ x, z, y: 0.2, vx: 0, vy: 0, vz: 0, v, st: 1, t: 1, src: 'mine', pad: p, sp: 0 });
  }
  for (const [x, z, life] of list(cp.chests, 24)) if (inside(x, z) && valid(life, 0.01, 20)) s.chests.push({ x, z, t: 0, life, id: s.nextId++ });
  for (const [x, z, time] of list(cp.traps, SHOP.traps)) if (inside(x, z)) s.traps.push({ x, z, t: bounded(time, 864000), id: s.nextId++ });
  return true;
}
