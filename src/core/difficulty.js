// Difficulty modes. Easy is the hand-tuned campaign as authored in levels.js.
// Normal and hard derive every level from it deterministically (same waves every attempt):
//   - tougher enemies (per-level HP multipliers tuned by bots, see HP_TUNE)
//   - denser waves and shorter prep time
//   - part of each group spawns as elites carrying affixes (swift / shield / regen / unstoppable)
//   - bombers that blow up towers; the builder has to stand next to a broken tower to repair it
//   - elites and bosses drop chests with power-ups
//   - hard only: bosses break towers too
import { RNG } from './rng.js';
import { ENEMIES, AFFIXES, AFFIX_ORDER } from './defs.js';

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
  normal: { 1: 0.92, 2: 0.89, 3: 1.2, 4: 0.91, 5: 0.95, 6: 0.98, 7: 0.92, 8: 0.84, 9: 0.8, 10: 0.92 },
  hard: { 1: 0.8, 2: 0.79, 3: 0.86, 4: 0.75, 5: 0.78, 6: 0.9, 7: 0.75, 8: 0.65, 9: 0.59, 10: 0.7 },
};

export function applyDifficulty(L, id = 'easy') {
  const D = DIFFS[id] || DIFFS.easy;
  if (D.id === 'easy') return { ...L, diff: D, orig: L };
  const rng = new RNG(L.id * 7919 + (D.id === 'hard' ? 2 : 1) * 104729);
  const pool = AFFIX_ORDER.filter((a) => AFFIXES[a].lv <= L.id);
  const pickAffix = () => {
    const n = Math.min(D.affixN, pool.length);
    const left = [...pool], out = [];
    for (let i = 0; i < n; i++) out.push(left.splice(Math.floor(rng.next() * left.length), 1)[0]);
    return out;
  };
  const nPaths = L.paths.length;
  const waves = L.waves.map((W, wi) => {
    const groups = [];
    let end = 0;
    for (const g of W.groups) {
      const def = ENEMIES[g.e];
      let n = g.n, gap = g.gap;
      if (!def.boss && n >= 3) {
        const n2 = Math.max(n, Math.round(n * D.count));
        gap = (gap * (n - 1)) / Math.max(1, n2 - 1); // same group duration, more enemies
        n = n2;
      }
      end = Math.max(end, g.at + gap * (n - 1));
      let k = 0;
      if (!def.boss && !g.elite && wi >= 1 && n >= 4) k = Math.floor(n * D.elite + rng.next());
      if (k > 0 && k < n) {
        const span = gap * (n - 1);
        groups.push({ ...g, n: n - k, gap });
        groups.push({ ...g, n: k, gap: Math.max(gap * 1.5, span / k), at: g.at + gap * 0.5 + rng.range(0, Math.min(span * 0.4, 4)), elite: true, affix: pickAffix() });
      } else groups.push({ ...g, n, gap, affix: null }); // authored elite swarms stay affix-free
    }
    // bomber squads (not in the first level, which only has arrow towers)
    if (D.bomberBase && L.id >= 2 && wi >= 1 && wi % D.bomberEvery === (D.bomberEvery === 1 ? 0 : 1)) {
      const kB = D.bomberBase + Math.floor(wi / D.bomberStep);
      for (let j = 0; j < kB; j++) {
        groups.push({ e: 'bomber', n: 1, gap: 1, at: +rng.range(1.5, Math.max(3, end * 0.75)).toFixed(1), p: (wi + j) % nPaths, air: null, elite: false, affix: null });
      }
    }
    return { ...W, groups };
  });
  const tune = HP_TUNE[D.id]?.[L.id] ?? 1;
  return { ...L, orig: L, diff: D, hpScale: L.hpScale * D.hp * tune, prep: Math.round(L.prep * D.prep), waves };
}
