// Pathfinding is shared by the menu bot, simulation tests and a player's explicit tap.
// The bot retains its original static grid. A tap also needs clearance around built towers.
export class WalkGrid {
  constructor(lay, towers = []) {
    // blocked grid includes static colliders inflated by the builder radius
    this.G = lay.WG;
    this.gw = lay.ww; this.gh = lay.wh;
    this.block = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = (i + 0.5) / this.G, z = (j + 0.5) / this.G;
      let b = lay.walk[j * this.gw + i] ? 0 : 1;
      if (!b) for (const c of lay.colliders) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 0.4) ** 2) { b = 1; break; }
      if (!b) for (const p of towers) if (p.tower && (p.x - x) ** 2 + (p.z - z) ** 2 < 1.16 ** 2) { b = 1; break; }
      this.block[j * this.gw + i] = b;
    }
  }

  cell(x, z) { return [Math.floor(x * this.G), Math.floor(z * this.G)]; }

  astar(sx, sz, tx, tz) {
    const { gw, gh, block } = this;
    const [si, sj] = this.cell(sx, sz);
    let [ti, tj] = this.cell(tx, tz);
    const idx = (i, j) => j * gw + i;
    if (ti < 0 || tj < 0 || ti >= gw || tj >= gh) return [];
    if (block[idx(ti, tj)]) {
      // nearest free cell to the target
      let best = null, bd = 1e9;
      for (let r = 1; r < 6 && !best; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = ti + di, j = tj + dj;
        if (i < 0 || j < 0 || i >= gw || j >= gh || block[idx(i, j)]) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = [i, j]; }
      }
      if (!best) return [];
      [ti, tj] = best;
    }
    const N = gw * gh;
    const g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [idx(si, sj)];
    g[open[0]] = 0;
    const h = (k) => Math.hypot((k % gw) - ti, Math.floor(k / gw) - tj);
    const f = new Float32Array(N).fill(1e9);
    f[open[0]] = h(open[0]);
    const goal = idx(ti, tj);
    let iter = 0;
    while (open.length && iter++ < 20000) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (cur === goal) break;
      closed[cur] = 1;
      const ci = cur % gw, cj = Math.floor(cur / gw);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) continue;
        const nk = idx(ni, nj);
        if (block[nk] || closed[nk]) continue;
        if (di && dj && (block[idx(ci + di, cj)] || block[idx(ci, cj + dj)])) continue;
        const ng = g[cur] + (di && dj ? 1.414 : 1);
        if (ng < g[nk]) {
          if (g[nk] >= 1e9) open.push(nk);
          g[nk] = ng; from[nk] = cur; f[nk] = ng + h(nk);
        }
      }
    }
    if (from[goal] < 0 && goal !== idx(si, sj)) return [];
    const out = [];
    for (let k = goal; k >= 0 && k !== idx(si, sj); k = from[k]) out.push({ x: ((k % gw) + 0.5) / this.G, z: (Math.floor(k / gw) + 0.5) / this.G });
    out.reverse();
    // drop intermediate points on straight runs
    const simp = [];
    for (let k = 0; k < out.length; k++) if (k === out.length - 1 || k % 3 === 2) simp.push(out[k]);
    return simp;
  }
}

// Follow waypoints through the same physics as manual movement. Only the selected spot can
// charge gold during the trip. A new command or manual input cancels the route immediately.
export class WalkTo {
  constructor(sim, target, pad = null) {
    this.target = target;
    this.pad = pad;
    const b = sim.builder;
    const grid = new WalkGrid(sim.lay, sim.pads);
    this.steps = grid.astar(b.x, b.z, target.x, target.z);
    this.steps.push(target);
    this.best = Infinity;
    this.stuck = 0;
    if (pad && b.lock === pad) b.lock = null; // tapping this tower again explicitly requests its next upgrade
  }
  move(sim, dt) {
    const b = sim.builder, p = this.pad;
    const stop = () => { sim.input.x = sim.input.z = 0; sim.walkTarget = null; return false; };
    if (p && b.onPad === p && (p.tower || this.target === p && !b.cell || b.cell === this.target)) {
      if (Math.hypot(b.x - this.target.x, b.z - this.target.z) < (p.tower ? 1.62 : b.cell ? 0.48 : 1.05)) return stop();
    }
    // Stop short of the tower collision circle, or right on the chosen pad/cell.
    while (this.steps.length > 1 && Math.hypot(this.steps[0].x - b.x, this.steps[0].z - b.z) < 0.41) {
      this.steps.shift(); this.best = Infinity; this.stuck = 0;
    }
    const next = this.steps[0], dx = next.x - b.x, dz = next.z - b.z, d = Math.hypot(dx, dz);
    if (d < 0.19 || this.stuck > 0.9) return stop();
    if (d < this.best - 0.04) { this.best = d; this.stuck = 0; } else this.stuck += dt;
    const scale = 1 / Math.max(d, 0.56);
    sim.input.x = dx * scale; sim.input.z = dz * scale;
    sim.walkTarget = this;
    return true;
  }
}
