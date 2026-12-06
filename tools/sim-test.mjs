// Headless balance run: every level with a good and a casual bot.
// usage: node tools/sim-test.mjs [levelIds...] [--diff easy|normal|hard|all] [--perks none|half|full] [-v]
import { LEVELS } from '../src/core/levels.js';
import { Sim } from '../src/core/sim.js';
import { runBot } from '../src/core/bot.js';
import { applyDifficulty, DIFF_ORDER } from '../src/core/difficulty.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const only = argv.filter((a, i) => /^\d+$/.test(a) && !/^--/.test(argv[i - 1] || '')).map(Number);
const verbose = argv.includes('-v');
const diffArg = opt('--diff', 'easy');
const diffs = diffArg === 'all' ? DIFF_ORDER : diffArg.split(',');
export const PERK_SETS = {
  none: {},
  half: { speed: 1, dwell: 1, magnet: 1, gold: 1, lives: 1, wrench: 1 },
  full: { speed: 3, dwell: 3, magnet: 3, gold: 3, lives: 3, wrench: 3 },
};
const perks = PERK_SETS[opt('--perks', 'none')] || {};
const seeds = [1, 2, 3];
for (const d of diffs) {
  console.log(`\n== ${d} (perks: ${opt('--perks', 'none')}) ==`);
  console.log('level            | good bot (3 seeds)                      | casual bot (3 seeds)                    | broken/repairs/chests');
  for (const L0 of LEVELS) {
    if (only.length && !only.includes(L0.id)) continue;
    const L = applyDifficulty(L0, d);
    const row = [];
    let extra = '';
    for (const skill of ['good', 'casual']) {
      const res = [];
      for (const seed of seeds) {
        const t0 = Date.now();
        const { sim, log, t } = runBot(Sim, L, skill, { seed, perks });
        const r = sim.result;
        res.push(r ? (r.win ? `W${r.stars}★ ${sim.lives}hp` : `L@w${sim.wave}`) : 'timeout');
        if (skill === 'good' && seed === 1) extra = `${sim.stats.broken}/${sim.stats.repairs}/${sim.stats.chests}`;
        if (verbose && seed === 1) {
          console.log(`  [${skill}] L${L.id} ${(Date.now() - t0)}ms sim ${t.toFixed(0)}s kills=${sim.stats.kills} gold=${sim.stats.gold} spent=${sim.stats.spent} built=${sim.stats.built}`);
          console.log('   ', log.map((l) => `${l.ev === 'waveClear' ? 'w' + l.n : l.ev}:${l.lives}hp/${l.gold}g`).join(' '));
          console.log('    towers:', sim.pads.filter((p) => p.tower).map((p) => `${p.id}:${p.t}${p.tower.lv + 1}(${Math.round(p.tower.dmg)})`).join(' '));
        }
      }
      row.push(res.join('  ').padEnd(40));
    }
    console.log(`L${String(L.id).padEnd(2)} ${L.name.padEnd(8)}  | ${row[0]}| ${row[1]}| ${extra}`);
  }
}
