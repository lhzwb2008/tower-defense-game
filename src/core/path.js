// Enemy route: waypoints turned into a polyline with rounded corners and arc-length lookup.

export class Path {
  constructor(pts, opt = {}) {
    this.width = opt.width ?? 1.9;
    this.flying = !!opt.flying;
    this.height = opt.height ?? 0;
    const radius = opt.radius ?? 1.7;
    const P = pts.map((p) => ({ x: p[0], z: p[1] }));
    const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const d1 = Math.hypot(a.x - b.x, a.z - b.z), d2 = Math.hypot(c.x - b.x, c.z - b.z);
      const r = Math.min(radius, d1 * 0.5, d2 * 0.5);
      const ux = (a.x - b.x) / d1, uz = (a.z - b.z) / d1, vx = (c.x - b.x) / d2, vz = (c.z - b.z) / d2;
      const A = { x: b.x + ux * r, z: b.z + uz * r }, B = { x: b.x + vx * r, z: b.z + vz * r };
      const steps = 10;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, it = 1 - t;
        out.push({ x: it * it * A.x + 2 * it * t * b.x + t * t * B.x, z: it * it * A.z + 2 * it * t * b.z + t * t * B.z });
      }
    }
    out.push(P[P.length - 1]);
    const pts2 = [out[0]];
    for (let i = 1; i < out.length; i++) {
      const q = pts2[pts2.length - 1];
      if (Math.hypot(out[i].x - q.x, out[i].z - q.z) > 0.05) pts2.push(out[i]);
    }
    const n = pts2.length;
    this.n = n;
    this.xs = new Float32Array(n);
    this.zs = new Float32Array(n);
    this.cum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.xs[i] = pts2[i].x; this.zs[i] = pts2[i].z;
      if (i > 0) this.cum[i] = this.cum[i - 1] + Math.hypot(this.xs[i] - this.xs[i - 1], this.zs[i] - this.zs[i - 1]);
    }
    this.length = this.cum[n - 1];
  }

  // Writes x, z and unit direction (dx, dz) for arc length s into out.
  at(s, out) {
    const { cum, xs, zs, n } = this;
    if (s <= 0) s = 0;
    if (s >= this.length) s = this.length - 1e-4;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const seg = cum[hi] - cum[lo] || 1;
    const t = (s - cum[lo]) / seg;
    const dx = xs[hi] - xs[lo], dz = zs[hi] - zs[lo];
    const len = Math.hypot(dx, dz) || 1;
    out.x = xs[lo] + dx * t; out.z = zs[lo] + dz * t;
    out.dx = dx / len; out.dz = dz / len;
    return out;
  }

  // Distance from a point to the polyline, and the arc length of the closest point.
  closest(x, z) {
    let best = Infinity, bestS = 0;
    const { xs, zs, cum } = this;
    for (let i = 0; i < this.n - 1; i++) {
      const ax = xs[i], az = zs[i], bx = xs[i + 1], bz = zs[i + 1];
      const vx = bx - ax, vz = bz - az;
      const l2 = vx * vx + vz * vz || 1;
      let t = ((x - ax) * vx + (z - az) * vz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + vx * t, pz = az + vz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; bestS = cum[i] + t * Math.sqrt(l2); }
    }
    return { d: best, s: bestS };
  }

  // Length of route inside a circle (used for pad coverage scoring).
  coverage(x, z, r, step = 0.25) {
    let c = 0;
    const o = {};
    for (let s = 0; s < this.length; s += step) {
      this.at(s, o);
      if ((o.x - x) ** 2 + (o.z - z) ** 2 <= r * r) c += step;
    }
    return c;
  }
}
