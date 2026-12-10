// Finds, per level, the HP scale at which the bots keep about `target` of their lives,
// then prints where lives are lost (per wave) for both bots at that scale.
// easy:          tunes levels.js hpScale against the blended good/casual objective
// normal / hard: tunes HP_TUNE in difficulty.js against the good bot (normal's first levels and the Christmas
//                challenge against the blend too: normal is where new players start)
// usage: node tools/tune.mjs [target] [levelIds...] [--diff easy|normal|hard] [--write]
import fs from 'node:fs';
import { LEVELS, SPECIALS } from '../src/core/levels.js';
import { Sim } from '../src/core/sim.js';
import { runBot } from '../src/core/bot.js';
import { applyDifficulty, HP_TUNE } from '../src/core/difficulty.js';

const argv = process.argv.slice(2);
const diffI = argv.indexOf('--diff');
const diff = diffI >= 0 ? argv[diffI + 1] : 'easy';
const args = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--diff');
const fixed = args[0] && args[0].includes('.') ? +args.shift() : null;
const only = args.map(Number);
const seeds = diff === 'easy' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6, 7, 8];
const write = argv.includes('--write');

// share of lives the bot should keep, per level
const RAMP = {
  // with the in-level wave ramp and bosses (difficulty.js): early levels keep less than before, so they bite
  // 11 = the Christmas challenge, easier than its place at the end would suggest (December players come from the tutorial)
  easy: { 1: 0.85, 2: 0.79, 3: 0.75, 4: 0.72, 5: 0.69, 6: 0.66, 7: 0.63, 8: 0.6, 9: 0.58, 10: 0.55, 11: 0.75 },
  // with the item shop (bots buy and use items) the targets are 5 points tighter than before.
  // Normal is the default for new players: levels 1-4 and the Christmas challenge (played straight after the
  // tutorial in December) are blended targets, so the casual bot gets through them too
  normal: { 1: 0.75, 2: 0.6, 3: 0.55, 4: 0.5, 5: 0.44, 6: 0.42, 7: 0.4, 8: 0.38, 9: 0.36, 10: 0.34, 11: 0.55 },
  hard: { 1: 0.37, 2: 0.34, 3: 0.31, 4: 0.28, 5: 0.25, 6: 0.22, 7: 0.19, 8: 0.16, 9: 0.14, 10: 0.12, 11: 0.12 },
}[diff];

function run(L0, scale, skill) {
  const L = diff === 'easy' ? { ...applyDifficulty(L0, 'easy'), hpScale: scale } : (() => {
    const save = HP_TUNE[diff][L0.id];
    HP_TUNE[diff][L0.id] = scale;
    const out = applyDifficulty(L0, diff);
    HP_TUNE[diff][L0.id] = save;
    return out;
  })();
  let sum = 0, wins = 0;
  const loss = new Array(L.waves.length).fill(0);
  for (const seed of seeds) {
    const { sim, log } = runBot(Sim, L, skill, { seed });
    let prev = sim.maxLives;
    for (const l of log) { if (l.n >= 1) loss[l.n - 1] += prev - l.lives; prev = l.lives; }
    sum += sim.result?.win ? sim.lives / sim.maxLives : -1 + sim.wave / sim.waves;
    if (sim.result?.win) wins++;
  }
  return { f: sum / seeds.length, wins, loss: loss.map((v) => +(v / seeds.length).toFixed(1)) };
}

const levelsFile = new URL('../src/core/levels.js', import.meta.url);
const diffFile = new URL('../src/core/difficulty.js', import.meta.url);
const patches = []; // applied to a fresh read at the end, so normal and hard can be tuned at the same time

for (const L of [...LEVELS, ...SPECIALS]) {
  if (only.length && !only.includes(L.id)) continue;
  const tgt = fixed ?? RAMP[L.id];
  let lo = diff === 'easy' ? 0.2 : 0.3, hi = diff === 'easy' ? 4 : 3;
  const blend = diff === 'easy' || (diff === 'normal' && (L.id <= 4 || L.special));
  const objective = (sc) => (blend ? (run(L, sc, 'good').f + run(L, sc, 'casual').f) / 2 : run(L, sc, 'good').f);
  // outcomes are chaotic in the scale, so search on the same 0.01 grid that gets written
  lo = Math.round(lo * 100); hi = Math.round(hi * 100);
  while (hi - lo > 1) {
    const mid = Math.round((lo + hi) / 2);
    if (objective(mid / 100) > tgt) lo = mid; else hi = mid;
  }
  const s = lo / 100;
  const g = run(L, s, 'good'), c = run(L, s, 'casual');
  const now = diff === 'easy' ? L.hpScale : HP_TUNE[diff][L.id];
  console.log(`L${L.id} ${L.name}: ${diff} target ${tgt} scale=${s} (now ${now})  good f=${g.f.toFixed(2)} wins=${g.wins}/${seeds.length}  casual f=${c.f.toFixed(2)} wins=${c.wins}/${seeds.length}`);
  console.log(`   good loss/wave:   ${g.loss.join(' ')}`);
  console.log(`   casual loss/wave: ${c.loss.join(' ')}`);
  if (write) {
    if (diff === 'easy') {
      const re = new RegExp(`(id: ${L.id}, (?:special: '\\w+', )?name:[^\\n]*\\n[^\\n]*hpScale: )([\\d.]+)`);
      patches.push([re, s]);
    } else {
      const re = new RegExp(`(  ${diff}: \\{[^\\n]*?[ {]${L.id}: )([\\d.]+)`);
      patches.push([re, s]);
    }
  }
}
if (write) {
  const file = diff === 'easy' ? levelsFile : diffFile;
  let src = fs.readFileSync(file, 'utf8');
  for (const [re, v] of patches) { if (!re.test(src)) throw new Error('cannot patch ' + re); src = src.replace(re, `$1${v}`); }
  fs.writeFileSync(file, src); console.log(diff === 'easy' ? 'levels.js updated' : 'difficulty.js HP_TUNE updated'); }
