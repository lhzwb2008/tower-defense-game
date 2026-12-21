// Short, replayable expeditions. Date arithmetic uses the local calendar, including the day
// after daylight-saving changes. The map and encounter cycles are coprime (20 combinations).
import { LEVELS } from './levels.js';
import { BOSS_OF } from './defs.js';
import { applyDifficulty } from './difficulty.js';

export function localDay(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
const ISLANDS = [1, 3, 2, 6, 4];
const RAIDS = [
  { id: 'swarm', tower: 'cannon', enemy: 'beetle', n: 20, gap: 0.35, hp: 0.87 },
  { id: 'rush', tower: 'frost', enemy: 'wolf', n: 10, gap: 1.05, hp: 0.86 },
  { id: 'armor', tower: 'tesla', enemy: 'knight', n: 5, gap: 2, hp: 0.75 },
  { id: 'wings', tower: 'ballista', enemy: 'bat', n: 10, gap: 1, hp: 0.81 },
];
export function expedition(day = localDay()) {
  const map = LEVELS[ISLANDS[day % ISLANDS.length] - 1];
  const raid = RAIDS[day % RAIDS.length];
  return { day, name: map.name, theme: map.theme, boss: BOSS_OF[map.id].king, ...raid, level: map.id };
}

const group = (e, n, gap, at = 0) => ({ e, n, gap, at, p: 0, air: null, elite: false });
export function dailyLevel(day) {
  const daily = expedition(day), map = LEVELS[daily.level - 1];
  const { enemy, n, gap, tower } = daily;
  const palette = map.id === 6 ? ['ballista', tower, 'tesla', 'arrow', 'frost', 'ballista', 'cannon'] :
    ['arrow', tower, 'tesla', 'ballista', 'frost', 'arrow', 'cannon'];
  const pads = map.pads.filter(p => p.t !== 'mine').map((p, i) => ({ ...p, t: palette[i % palette.length], u: i < 3 ? null : i < 5 ? 2 : 3 }));
  const waves = [
    { bonus: 65, groups: [group('slime', 7, 0.95), group('goblin', 2, 2, 5)] },
    { bonus: 90, groups: [group(enemy, Math.ceil(n * 0.6), gap), group('goblin', 4, 1.5, 4)] },
    { bonus: 0, groups: [group('slime', 6, 0.7), group(enemy, n, gap, 2), group('goblin', 5, 1.2, 6)] },
  ];
  // A fixed loadout, no shopping and no perk requirement. The authored mini boss and island boss
  // are injected by the same difficulty pipeline as story levels.
  const L = { ...map, daily, special: 'daily', tutorial: false, pads, waves, lives: 12, gold: map.id === 6 ? 310 : 250,
    prep: 11, hpScale: daily.hp * (map.id === 6 ? 0.72 : 1), growth: 0.05 };
  return applyDifficulty(L, 'easy');
}
