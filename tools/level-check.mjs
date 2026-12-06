// Validates level geometry and dumps JSON for the PNG preview (tools/level-preview.py).
import { LEVELS, SPECIALS } from '../src/core/levels.js';
import { padOptions, routeReach, REACH_MIN } from '../src/core/difficulty.js';
import { Path } from '../src/core/path.js';
import { TOWERS, ENEMIES } from '../src/core/defs.js';
import fs from 'node:fs';

const out = [];
let problems = 0;
const warn = (lv, msg) => { problems++; console.log(`  [L${lv.id}] ${msg}`); };

for (const L of [...LEVELS, ...SPECIALS]) {
  console.log(`L${L.id} ${L.name}  ${L.size.join('x')}  waves=${L.waves.length}`);
  const [W, H] = L.size;
  const paths = L.paths.map((p) => new Path(p.pts, { width: p.w ?? 1.9 }));
  const air = (L.air || []).map((p) => new Path(p.pts, { flying: true, radius: 3 }));
  const ids = new Set();
  for (const p of L.pads) {
    if (ids.has(p.id)) warn(L, `duplicate pad id ${p.id}`);
    ids.add(p.id);
    if (!TOWERS[p.t]) warn(L, `pad ${p.id} unknown type ${p.t}`);
    if (typeof p.u === 'string' && !L.pads.find((q) => q.id === p.u)) warn(L, `pad ${p.id} unlock refers to missing ${p.u}`);
    if (p.x < 1.4 || p.z < 1.4 || p.x > W - 1.4 || p.z > H - 1.4) warn(L, `pad ${p.id} too close to the edge (${p.x},${p.z})`);
    let dmin = Infinity;
    for (const path of paths) dmin = Math.min(dmin, path.closest(p.x, p.z).d);
    if (dmin < 2.35) warn(L, `pad ${p.id} overlaps path (d=${dmin.toFixed(2)})`);
    for (const q of L.pads) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 3.0) warn(L, `pads ${p.id}/${q.id} too close`);
    for (const lk of L.lakes || []) if (Math.hypot(lk[0] - p.x, lk[1] - p.z) < lk[2] + 1.5) warn(L, `pad ${p.id} in lake`);
    const def = TOWERS[p.t];
    if (def && def.kind !== 'mine') {
      const r = def.levels[0].range;
      let cov = 0;
      for (const path of paths) cov += path.coverage(p.x, p.z, r);
      let acov = 0;
      if (def.air) for (const a of air) acov += a.coverage(p.x, p.z, r);
      p._cov = cov; p._acov = acov;
      console.log(`    pad ${p.id} ${p.t.padEnd(8)} u=${String(p.u ?? '-').padEnd(2)} dist=${dmin.toFixed(1)} cover=${cov.toFixed(1)}${acov ? ' air=' + acov.toFixed(1) : ''}`);
      if (cov + acov < 4) warn(L, `pad ${p.id} covers little route (${cov.toFixed(1)})`);
    }
  }
  // every tower a spot offers must reach the route from it
  const reach = routeReach(L);
  for (const p of padOptions(L)) for (const t of p.opts) {
    if (TOWERS[t].kind === 'mine' || t === p.t) continue;
    if (reach(p.x, p.z, t) < REACH_MIN) warn(L, `pad ${p.id} offers ${t} out of reach`);
  }
  for (const lk of L.lakes || []) {
    for (const path of paths) { const d = path.closest(lk[0], lk[1]).d; if (d < lk[2] + 1.3) warn(L, `lake at ${lk} too close to path (${d.toFixed(2)})`); }
    if (Math.hypot(lk[0] - L.base[0], lk[1] - L.base[1]) < lk[2] + 2.5) warn(L, `lake near base`);
  }
  for (const path of paths) {
    const end = { x: path.xs[path.n - 1], z: path.zs[path.n - 1] };
    if (Math.hypot(end.x - L.base[0], end.z - L.base[1]) > 2.6) warn(L, 'path end far from base');
  }
  for (const [wi, w] of L.waves.entries()) for (const g of w.groups) {
    if (!ENEMIES[g.e]) warn(L, `wave ${wi + 1} unknown enemy ${g.e}`);
    if (g.p >= paths.length) warn(L, `wave ${wi + 1} bad path ${g.p}`);
    if (ENEMIES[g.e]?.flying && g.air != null && g.air >= air.length) warn(L, `wave ${wi + 1} bad air lane`);
  }
  const sample = (path) => { const pts = []; const o = {}; for (let s = 0; s <= path.length; s += 0.5) { path.at(s, o); pts.push([o.x, o.z]); } return pts; };
  out.push({ id: L.id, name: L.name, size: L.size, base: L.base, start: L.start, pads: L.pads, lakes: L.lakes || [], hills: L.hills || [],
    forest: L.forest || [], props: L.props || [], paths: paths.map(sample), air: air.map(sample),
    lens: paths.map((p) => +p.length.toFixed(1)) });
  console.log(`    path lengths: ${paths.map((p) => p.length.toFixed(1)).join(', ')}`);
}
fs.mkdirSync('shots', { recursive: true });
fs.writeFileSync('shots/levels.json', JSON.stringify(out));
console.log(problems ? `${problems} problem(s)` : 'all levels OK');
