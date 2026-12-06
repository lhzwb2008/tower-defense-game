// Pacing report: how a level's pressure builds up wave by wave, from bot runs.
// Per wave: total enemy HP sent (relative to wave 1), peak enemies alive at once, gold left unspent when the
// wave starts (a big pile means the player has nothing to worry about) and castle lives lost.
// usage: node tools/pace.mjs [levelIds...] [--diff easy|normal|hard|all] [--seeds 4]
import { LEVELS } from '../src/core/levels.js';
import { Sim } from '../src/core/sim.js';
import { Bot } from '../src/core/bot.js';
import { applyDifficulty, DIFF_ORDER } from '../src/core/difficulty.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const only = argv.filter((a, i) => /^\d+$/.test(a) && !/^--/.test(argv[i - 1] || '')).map(Number);
const diffs = opt('--diff', 'normal') === 'all' ? DIFF_ORDER : opt('--diff', 'normal').split(',');
const seeds = Array.from({ length: +opt('--seeds', 4) }, (_, i) => i + 1);

export function pace(L, skill, seed) {
  const sim = new Sim(L, { seed });
  const bot = new Bot(sim, skill);
  const n = L.waves.length, w = Array.from({ length: n }, () => ({ hp: 0, peak: 0, bank: 0, lost: 0 }));
  let t = 0, lives = sim.lives, cur = -1;
  const seen = new Set();
  while (!sim.result && t < 3600) {
    bot.update(1 / 60);
    sim.step(1 / 60);
    t += 1 / 60;
    if (sim.wave - 1 !== cur && sim.phase === 'wave') { cur = sim.wave - 1; w[cur].bank = sim.gold; }
    if (cur >= 0) {
      const alive = sim.enemies.filter((e) => e.alive);
      w[cur].peak = Math.max(w[cur].peak, alive.length);
      for (const e of alive) if (!seen.has(e)) { seen.add(e); w[cur].hp += e.maxHp; }
      if (sim.lives < lives) { w[cur].lost += lives - sim.lives; lives = sim.lives; }
    }
    sim.events.length = 0;
  }
  return { w, win: !!sim.result?.win, lives: sim.lives, max: sim.maxLives, wave: sim.wave };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const d of diffs) {
    console.log(`\n== ${d} ==   per wave: enemy HP vs wave 1 | peak alive | unspent gold at start | lives lost (good bot, mean of ${seeds.length} seeds)`);
    for (const L0 of LEVELS) {
      if (only.length && !only.includes(L0.id)) continue;
      const L = applyDifficulty(L0, d);
      const runs = seeds.map((s) => pace(L, 'good', s)), cas = seeds.map((s) => pace(L, 'casual', s));
      const avg = (k, i) => runs.reduce((a, r) => a + r.w[i][k], 0) / runs.length;
      const hp1 = avg('hp', 0) || 1;
      const cols = L.waves.map((_, i) => `${(avg('hp', i) / hp1).toFixed(1)}x ${Math.round(avg('peak', i))} ${Math.round(avg('bank', i))}g ${avg('lost', i).toFixed(1)}`);
      const res = (rs) => rs.map((r) => (r.win ? `W${r.lives}` : `L@${r.wave}`)).join(' ');
      console.log(`L${L.id} ${L.name}  good: ${res(runs)}  casual: ${res(cas)}`);
      console.log('   ' + cols.join(' | '));
    }
  }
}
