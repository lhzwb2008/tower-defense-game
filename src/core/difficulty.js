// Difficulty modes. Easy is the hand-tuned campaign as authored in levels.js.
// Normal and hard derive every level from it deterministically (same waves every attempt):
//   - tougher enemies (per-level HP multipliers tuned by bots, see HP_TUNE)
//   - denser waves and shorter prep time
//   - part of each group spawns as elites carrying affixes (swift / shield / regen / unstoppable)
//   - bombers that blow up towers; the builder has to stand next to a broken tower to repair it
//   - elites and bosses drop chests with power-ups
//   - hard only: bosses break towers too
import { RNG } from './rng.js';
import { ENEMIES, AFFIXES, AFFIX_ORDER, ELITE, CHIEF, TOWER_ORDER, BOSS_OF, TOWERS } from './defs.js';
import { LEVELS } from './levels.js';
import { Path } from './path.js';
import { DEFAULT_DIFF } from './progress.js';

export const DIFFS = {
  easy: {
    id: 'easy', name: '简单', hp: 1, count: 1, prep: 1, elite: 0, affixN: 0, bomberBase: 0, bomberStep: 0, bomberEvery: 0,
    chests: false, bossBreak: false,
    desc: '原版战役，适合熟悉玩法。',
    tags: [],
  },
  normal: {
    id: 'normal', name: '中等', hp: 1.15, count: 1.12, prep: 0.9, elite: 0.06, affixN: 1, bomberBase: 1, bomberStep: 6, bomberEvery: 2,
    chests: true, bossBreak: false,
    desc: '敌人更强更密；精英带 1 个词缀；爆破鬼会炸坏防御塔；精英掉落宝箱。',
    tags: ['精英词缀', '爆破鬼', '宝箱'],
    // main-menu invitation once the difficulty below gets easy: what is new here, and the enemy pictured
    invite: '新敌人爆破鬼 · 精英词缀 · 修塔和宝箱', face: 'bomber',
  },
  hard: {
    id: 'hard', name: '困难', hp: 1.3, count: 1.22, prep: 0.78, elite: 0.1, affixN: 2, bomberBase: 1, bomberStep: 3, bomberEvery: 1,
    chests: true, bossBreak: true,
    desc: '敌人更强、精英更多且带 2 个词缀；每波都有爆破鬼；首领会摧毁防御塔；准备时间更短。',
    tags: ['双词缀精英', '爆破鬼', '首领破塔', '宝箱'],
    invite: '首领会拆塔 · 双词缀精英 · 每波都有爆破鬼', face: 'golem',
  },
};
export const DIFF_ORDER = ['easy', 'normal', 'hard'];

// The menu invites the player one difficulty up (the result screen says it too) once the current one
// looks easy for them, i.e. three levels cleared with 3 stars (at most 10% of the castle lost), or all of it
// is cleared. It stops for good once they pick that difficulty or close the invitation (seen 'invite:<id>'),
// or have stars on it. p is the saved progress. -> { id, done } or null
export function nextChallenge(p, nLevels) {
  const i = DIFF_ORDER.indexOf(p.diff), next = DIFF_ORDER[i + 1];
  if (!next || p.seen['invite:' + next]) return null;
  if (DIFF_ORDER.slice(i + 1).some((d) => Object.keys(p.stars[d] || {}).length)) return null;
  const st = Object.values(p.stars[p.diff] || {});
  const done = st.length >= nLevels;
  return done || st.filter((s) => s >= 3).length >= 3 ? { id: next, done } : null;
}

// Per-level HP multipliers applied on top of DIFFS[id].hp (written by tools/tune.mjs --diff).
export const HP_TUNE = {
  normal: { 1: 0.93, 2: 0.93, 3: 0.89, 4: 0.96, 5: 0.86, 6: 1.5, 7: 0.86, 8: 0.97, 9: 0.94, 10: 1, 11: 0.94 },
  hard: { 1: 0.9, 2: 0.97, 3: 0.77, 4: 0.86, 5: 0.83, 6: 1.1, 7: 0.58, 8: 1.05, 9: 0.76, 10: 0.64, 11: 1.01 },
};

// Wave ramp inside every level (all difficulties): the later the wave, the more enemies (same group
// duration, so they come denser), the more HP and the shorter the break before it. k = (wave position 0..1)^1.4,
// so the first waves stay as authored and the last ones push hardest. Enemies added by the ramp share the
// wave's gold (bountyMul), so the economy does not snowball into a pile of unspent gold for the final waves.
// Authored bosses keep their HP; the per-level HP (levels.js hpScale, HP_TUNE) is tuned with the ramp on.
export const RAMP = {
  easy: { count: 0.3, hp: 0.2, prep: 0.2 },
  normal: { count: 0.4, hp: 0.3, prep: 0.25 },
  hard: { count: 0.5, hp: 0.35, prep: 0.3 },
};

export function applyDifficulty(L, id = DEFAULT_DIFF) {
  const D = DIFFS[id] || DIFFS[DEFAULT_DIFF], R = RAMP[D.id];
  const rng = new RNG(L.id * 7919 + (D.id === 'hard' ? 2 : D.id === 'normal' ? 1 : 3) * 104729);
  const pool = AFFIX_ORDER.filter((a) => AFFIXES[a].lv <= L.id);
  const pickAffix = () => {
    const n = Math.min(D.affixN, pool.length);
    const left = [...pool], out = [];
    for (let i = 0; i < n; i++) out.push(left.splice(Math.floor(rng.next() * left.length), 1)[0]);
    return out;
  };
  const nPaths = L.paths.length;
  const prep = Math.round(L.prep * D.prep);
  const waves = L.waves.map((W, wi) => {
    const k = L.waves.length > 1 ? (wi / (L.waves.length - 1)) ** 1.4 : 0;
    const more = 1 + R.count * k;
    const groups = [];
    let end = 0;
    for (const g of W.groups) {
      const def = ENEMIES[g.e];
      let n = g.n, gap = g.gap;
      if (!def.boss && n >= 2) {
        const n2 = Math.max(n, Math.round(n * D.count * more));
        gap = (gap * (n - 1)) / Math.max(1, n2 - 1); // same group duration, more enemies
        n = n2;
      }
      end = Math.max(end, g.at + gap * (n - 1));
      let e = 0;
      if (D.elite && !def.boss && !g.elite && wi >= 1 && n >= 4) e = Math.floor(n * D.elite + rng.next());
      if (e > 0 && e < n) {
        const span = gap * (n - 1);
        groups.push({ ...g, n: n - e, gap });
        groups.push({ ...g, n: e, gap: Math.max(gap * 1.5, span / e), at: g.at + gap * 0.5 + rng.range(0, Math.min(span * 0.4, 4)), elite: true, affix: pickAffix() });
      } else groups.push({ ...g, n, gap, affix: null }); // authored elite swarms stay affix-free
    }
    // bomber squads (not in the first level, which only has arrow towers)
    if (D.bomberBase && L.id >= 2 && wi >= 1 && wi % D.bomberEvery === (D.bomberEvery === 1 ? 0 : 1)) {
      const kB = D.bomberBase + Math.floor(wi / D.bomberStep);
      for (let j = 0; j < kB; j++) {
        groups.push({ e: 'bomber', n: 1, gap: 1, at: +rng.range(1.5, Math.max(3, end * 0.75)).toFixed(1), p: (wi + j) % nPaths, air: null, elite: false, affix: null });
      }
    }
    // prep: the break before this wave (the first one waits for the player)
    return { ...W, groups, hpMul: +(1 + R.hp * k).toFixed(3), bountyMul: +(1 / Math.sqrt(more)).toFixed(3), prep: Math.max(6, Math.round(prep * (1 - R.prep * k))) };
  });
  addChiefs(waves, D, L);
  const tune = HP_TUNE[D.id]?.[L.id] ?? 1;
  return { ...L, orig: L, diff: D, hpScale: L.hpScale * D.hp * tune, prep, waves, pads: padOptions(L) };
}

// Tower choice on each build spot: the authored tower (the default) plus one alternative in levels 3-4 and
// two from level 5, drawn from the towers met so far (gold mines are fixed). Levels 1-2 build only what is
// authored (level 2 shows every tower type that way, the choice then comes in level 3 with its guide), and so
// does the Christmas challenge, which December players reach straight from the tutorial. The bots keep the default.
export const CHOICE_FROM = 3;
// An alternative is only offered where its base range covers enough of the route (short-range towers such
// as the flamethrower would never fire from a spot far from the road); tools/level-check.mjs checks the rest.
export const REACH_MIN = 5; // route length (units) inside the tower's base range
export function routeReach(L) {
  const paths = L.paths.map((p) => new Path(p.pts, { width: p.w ?? 1.9 }));
  return (x, z, t) => { const r = TOWERS[t].levels[0].range; let c = 0; for (const pa of paths) c += pa.coverage(x, z, r); return c; };
}
export function padOptions(L) {
  const met = new Set();
  for (const P of LEVELS) if (P.id <= L.id) for (const p of P.pads) if (p.t !== 'mine') met.add(p.t);
  const pool = TOWER_ORDER.filter((t) => met.has(t));
  const n = L.id >= 5 ? 3 : 2;
  const rng = new RNG(L.id * 4241 + 17);
  const reach = routeReach(L);
  return L.pads.map((p) => {
    if (p.t === 'mine' || L.id < CHOICE_FROM || L.special) return { ...p, opts: [p.t] };
    const alt = pool.filter((t) => t !== p.t);
    for (let i = alt.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [alt[i], alt[j]] = [alt[j], alt[i]]; }
    // the newest tower of the level stays on its authored spots, so it is not hidden behind a choice
    const ok = alt.filter((t) => reach(p.x, p.z, t) >= REACH_MIN);
    return { ...p, opts: [p.t, ...ok.slice(0, n - 1)].filter((t, i, a) => a.indexOf(t) === i) };
  });
}

// Bosses in every level (all difficulties): a mini boss in the middle wave (normal and hard: another at
// three quarters), and a final boss in the last wave unless it has an authored one (levels 5 and 10 do).
// Each level has its own (defs.js BOSS_OF); without one, the strongest ground enemy of the wave is grown.
// HP and gold are set by the wave: HP = a share of the wave's HP (at least min x its strongest ground enemy),
// gold = that enemy's bounty x CHIEF bounty, so a chief scales with its level by itself.
const CHIEF_SKIP = new Set(['bomber']);
function addChiefs(waves, D, L) {
  const n = waves.length, last = n - 1, own = BOSS_OF[L.id] || {};
  const mids = [Math.round(last * 0.5)];
  if (D.id !== 'easy' && n >= 8) mids.push(Math.round(last * 0.78));
  const place = (wi, kind) => {
    const W = waves[wi];
    let hp = 0, end = 0, pick = null;
    for (const g of W.groups) {
      const def = ENEMIES[g.e];
      if (def.boss) return; // an authored boss already owns this wave
      hp += def.hp * g.n * (g.elite ? ELITE.hp : 1);
      end = Math.max(end, g.at + g.gap * (g.n - 1));
      if (!def.flying && !CHIEF_SKIP.has(g.e) && (!pick || def.hp > ENEMIES[pick.e].hp)) pick = g;
    }
    if (!pick) return;
    const C = CHIEF[kind], base = ENEMIES[pick.e], type = own[kind] || pick.e, def = ENEMIES[type];
    const total = Math.max(C.min * base.hp, hp * C.share);
    // mini: mid-wave; king: after most of the wave is out, so it walks in behind its army
    const at = +(kind === 'king' ? end * 0.72 : end * 0.45).toFixed(1);
    const bounty = Math.round(base.bounty * C.bounty);
    // twins come down two roads at once and split the HP
    const roads = def.twin ? [0, 1 % L.paths.length] : [pick.p];
    for (const p of roads) W.groups.push({ e: type, n: 1, gap: 1, at, p, air: null, elite: false, affix: null, chief: kind, hpX: +(total / roads.length / def.hp).toFixed(2), bounty: Math.round(bounty / roads.length) });
  };
  for (const wi of mids) if (wi > 0 && wi < last) place(wi, 'mini');
  place(last, 'king');
}
