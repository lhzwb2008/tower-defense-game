// Deterministic level layout: terrain height, water, decor placement, walkability.
// Shared by the simulation (collisions) and the renderer (meshes) so they always agree.
import { Path } from './path.js';
import { RNG, fbm, smoothstep, clamp } from './rng.js';
import { hasShop } from './defs.js';

export const WATER_Y = -0.28;
export const PAD_R = 1.35;
// A build spot with a tower choice (difficulty.js padOptions) gets one standing circle per tower around its
// upper side (screen up = -z), left to right with the default first; standing in a circle builds that tower
// on the spot itself. The arc turns away from roads, water and other spots when "up" has no room.
export const CELL_R = 0.62;      // standing circle radius
export const CELL_D = 2.3;       // circle centre to spot centre
const CELL_SPREAD = { 2: 0.62, 3: 0.92 }; // radians between neighbouring circles
// item shop next to the castle (sim.js shop): a stall with the item circles in an arc in front of it (+z,
// toward the camera) and the refresh circle at its side
export const SHOP_D = 2.1;
const SHOP_ARC = [-0.95, 0, 0.95], SHOP_REFRESH = 1.95; // angles from +z
const dirUp = (a) => [Math.sin(a), -Math.cos(a)];       // a = 0: up the screen (-z)

export function buildLayout(L) {
  const [W, H] = L.size;
  const paths = L.paths.map((p) => new Path(p.pts, { width: p.w ?? 1.9 }));
  // Flyers go straight for the castle. Levels without explicit air lanes get one per ground route start.
  const airExplicit = !!(L.air && L.air.length);
  const air = airExplicit
    ? L.air.map((p) => new Path(p.pts, { flying: true, height: 2.6, radius: 3 }))
    : paths.map((p) => new Path([[p.xs[0], p.zs[0]], [L.base[0], L.base[1]]], { flying: true, height: 2.6 }));
  const lakes = (L.lakes || []).map(([x, z, r]) => ({ x, z, r }));
  const hills = (L.hills || []).map(([x, z, r, h]) => ({ x, z, r, h }));
  const seed = L.id * 7919;
  const base = { x: L.base[0], z: L.base[1] };

  // Distance-to-path lookup on a coarse grid (0.25 units) so terrain/decor queries are cheap.
  const RES = 4;
  const gw = W * RES + 1, gh = H * RES + 1;
  const pathD = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i / RES, z = j / RES;
    let d = 99;
    for (const p of paths) { const c = p.closest(x, z).d; if (c < d) d = c; }
    pathD[j * gw + i] = d;
  }
  function pathDist(x, z) {
    const fi = clamp(x * RES, 0, gw - 1.001), fj = clamp(z * RES, 0, gh - 1.001);
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, tz = fj - j;
    const a = pathD[j * gw + i], b = pathD[j * gw + i + 1], c = pathD[(j + 1) * gw + i], d = pathD[(j + 1) * gw + i + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  const halfW = 0.95;

  function lakeDepth(x, z) {
    let m = 0;
    for (const lk of lakes) {
      const d = Math.hypot(x - lk.x, z - lk.z);
      const n = (fbm(x * 0.6, z * 0.6, seed + 3, 2) - 0.5) * 0.9;
      m = Math.max(m, smoothstep(lk.r + 0.5, lk.r - 0.9, d + n));
    }
    return m;
  }
  function isWater(x, z) {
    for (const lk of lakes) {
      const n = (fbm(x * 0.6, z * 0.6, seed + 3, 2) - 0.5) * 0.9;
      if (Math.hypot(x - lk.x, z - lk.z) + n < lk.r - 0.15) return true;
    }
    return false;
  }

  // flatness mask: 0 where the ground must stay flat (path, pads, base)
  function flatMask(x, z) {
    let m = smoothstep(halfW + 0.3, halfW + 2.2, pathDist(x, z));
    for (const p of L.pads) m = Math.min(m, smoothstep(PAD_R + 0.2, PAD_R + 1.6, Math.hypot(x - p.x, z - p.z)));
    m = Math.min(m, smoothstep(2.6, 4.5, Math.hypot(x - base.x, z - base.z)));
    for (const c of rings) m = Math.min(m, smoothstep(c.r + 0.15, c.r + 1.2, Math.hypot(x - c.x, z - c.z)));
    return m;
  }

  function heightAt(x, z) {
    let h = (fbm(x * 0.11, z * 0.11, seed, 4) - 0.45) * 0.75;
    h += (fbm(x * 0.5, z * 0.5, seed + 9, 2) - 0.5) * 0.12;
    const fm = flatMask(x, z);
    h *= fm;
    for (const hl of hills) {
      const d = Math.hypot(x - hl.x, z - hl.z);
      h += hl.h * smoothstep(hl.r + 1.4, hl.r - 0.2, d);
    }
    const pd = pathDist(x, z);
    const onPath = smoothstep(halfW + 0.35, halfW - 0.15, pd);
    h = h * (1 - onPath) - 0.05 * onPath;
    const ld = lakeDepth(x, z);
    h = h * (1 - ld) + (WATER_Y - 0.55) * ld;
    // soft rim toward the island edge
    const e = Math.min(x, z, W - x, H - z);
    h -= smoothstep(1.2, 0, e) * 0.15;
    return h;
  }

  // ---------- decor ----------
  const rng = new RNG(seed + 1);
  const decor = [];
  const colliders = [];
  const props = (L.props || []).map((p) => ({ ...p }));
  const PROP_R = { house: 1.5, barn: 1.9, windmill: 1.4, well: 0.8, fence: 0, hay: 0.6, cabin: 1.5, snowman: 0.5, ruin: 1.3, tent: 1.2,
    banner: 0.3, xtree: 1.3, gift: 0.5, cane: 0.25, lamp: 0.25, pyramid: 2.6, column: 0.55, obelisk: 0.6, lighthouse: 1.3, mesa: 2.2, hut: 1.3, totem: 0.5, spire: 0.9, brazier: 0.5, crystal: 1.0 };
  for (const p of props) { const r = PROP_R[p.t] ?? 1; if (r > 0) colliders.push({ x: p.x, z: p.z, r }); }
  colliders.push({ x: base.x, z: base.z, r: 1.75 });
  // Tinker starts next to the first open build spot (below it on screen, so the spot and its choice circles
  // above it are in view), not by the castle; L.start is the fallback when no side of the spot has room
  const start = (() => {
    const p = L.pads.find((q) => q.u == null);
    if (!p) return { x: L.start[0], z: L.start[1] };
    const ok = (x, z) => x > 1.2 && z > 1.2 && x < W - 1.2 && z < H - 1.2 && pathDist(x, z) > halfW + 0.6 && lakeDepth(x, z) < 0.01 && !isWater(x, z)
      && L.pads.every((q) => Math.hypot(x - q.x, z - q.z) > PAD_R + 0.6) && colliders.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + 0.6);
    for (const d of [2.7, 3.2, 3.8]) for (const a of [Math.PI, Math.PI - 0.5, Math.PI + 0.5, Math.PI - 1, Math.PI + 1, Math.PI / 2, -Math.PI / 2, 0]) {
      const x = p.x + Math.sin(a) * d, z = p.z - Math.cos(a) * d;
      if (ok(x, z)) return { x, z };
    }
    return { x: L.start[0], z: L.start[1] };
  })();

  // ---------- standing circles (tower choice, shop) ----------
  const rings = []; // every circle placed so far, for spacing and for keeping decor off them
  // strict: clear of the road shoulder and off hills; relaxed (crowded spots): may touch the shoulder
  function circleOk(x, z, r, strict, skipPad) {
    if (x < r + 0.5 || z < r + 0.5 || x > W - r - 0.5 || z > H - r - 0.5) return false;
    if (pathDist(x, z) < halfW + (strict ? r + 0.2 : r * 0.55 + 0.15)) return false;
    if (lakeDepth(x, z) > 0.02) return false;
    for (let k = 0; k < 6; k++) { const a = k * 1.047, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (lakeDepth(px, pz) > 0.02 || isWater(px, pz)) return false; }
    for (const p of L.pads) if (p !== skipPad && Math.hypot(x - p.x, z - p.z) < PAD_R + r + 0.35) return false;
    for (const c of rings) if (Math.hypot(x - c.x, z - c.z) < c.r + r + 0.25) return false;
    for (const c of colliders) if (Math.hypot(x - c.x, z - c.z) < c.r + r + 0.3) return false;
    if (strict) for (const hl of hills) if (Math.hypot(x - hl.x, z - hl.z) < hl.r + 1.4 + r) return false;
    if (Math.hypot(x - start.x, z - start.z) < r + 0.5) return false;
    return true;
  }
  const TURNS = [0]; for (let k = 1; k <= 12; k++) TURNS.push(k * 0.26, -k * 0.26); // preferred direction first
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // n circles at distance D around (x, z): an even arc facing `face` if one fits, else free directions
  // closest to `face` (at least `gap` apart). at(a, D) -> circle centre for angle a. Sorted left to right.
  function ring(n, spread, D, face, at, strict, skipPad, R = CELL_R) {
    const ok = (a) => { const [x, z] = at(a, D); return circleOk(x, z, R, strict, skipPad); };
    for (const turn of TURNS) {
      const as = Array.from({ length: n }, (_, i) => face + turn + (i - (n - 1) / 2) * spread);
      if (as.every(ok)) return as;
    }
    const gap = 2 * Math.asin(Math.min(1, (2 * R + 0.3) / (2 * D)));
    const free = [];
    for (let k = 0; k < 72; k++) { const a = face + wrap((k / 72) * 6.2832); if (ok(a)) free.push(a); }
    free.sort((p, q) => Math.abs(wrap(p - face)) - Math.abs(wrap(q - face)));
    const pick = [];
    for (const a of free) if (pick.every((q) => Math.abs(wrap(a - q)) >= gap)) { pick.push(a); if (pick.length === n) break; }
    return pick.length === n ? pick : null;
  }
  const padCells = new Map();
  for (const p of L.pads) {
    const opts = p.opts || [p.t];
    if (opts.length < 2) continue;
    const at = (a, D) => { const [dx, dz] = dirUp(a); return [p.x + dx * D, p.z + dz * D]; };
    let as = null, D = 0;
    for (const strict of [true, false]) for (const d of [CELL_D, CELL_D + 0.35, CELL_D + 0.7]) if (!as) { as = ring(opts.length, CELL_SPREAD[opts.length] || 0.8, d, 0, at, strict, p); D = d; }
    if (!as) continue; // no room around this spot: it keeps its default tower (level-check reports it)
    as.sort((p2, q) => at(p2, D)[0] - at(q, D)[0]); // left to right on screen, the default first
    const cs = opts.map((t, i) => { const [x, z] = at(as[i], D); return { t, x, z, r: CELL_R }; });
    rings.push(...cs);
    padCells.set(p.id, cs);
  }
  let shop = null;
  if (hasShop(L)) {
    // the castle (4 units tall) hides what stands just behind it (up the screen, -z)
    const hidden = (x, z, r) => z < base.z + 0.5 && base.z - z < 5 + r && Math.abs(x - base.x) < 2.2 + r;
    const okAt = (x, z, r, strict) => !hidden(x, z, r) && circleOk(x, z, r, strict);
    const cand = [];
    for (let r = 3.2; r <= 12; r += 0.3) for (let a = 0; a < 6.28; a += 0.12) cand.push([base.x + Math.cos(a) * r, base.z + Math.sin(a) * r]);
    cand.sort((p, q) => Math.hypot(p[0] - base.x, p[1] - base.z) - Math.hypot(q[0] - base.x, q[1] - base.z));
    // the item arc faces the camera (+z) when it can, else turns up to 180 degrees; the refresh circle sits beside it
    const TURN = [0]; for (let k = 1; k <= 12; k++) TURN.push(k * 0.26, -k * 0.26);
    search: for (const strict of [true, false]) for (const D of [SHOP_D, SHOP_D - 0.25]) for (const [x, z] of cand) {
      if (x < 2 || z < 2 || x > W - 2 || z > H - 2 || pathDist(x, z) < halfW + 1.1) continue;
      if (!okAt(x, z, 0.95, strict)) continue;
      const at = (a) => [x + Math.sin(a) * D, z + Math.cos(a) * D]; // a = 0: toward the camera (+z)
      for (const turn of TURN) {
        const as = SHOP_ARC.map((a) => a + turn);
        if (!as.every((a) => okAt(...at(a), CELL_R, strict))) continue;
        const side = [SHOP_REFRESH, -SHOP_REFRESH, SHOP_REFRESH + 0.4, -SHOP_REFRESH - 0.4].map((a) => a + turn).find((a) => okAt(...at(a), CELL_R, strict));
        if (side == null) continue;
        const cells = [...as.map((a, i) => ({ kind: 'item', i, a })), { kind: 'refresh', i: 3, a: side }].map((c) => { const [cx, cz] = at(c.a); return { kind: c.kind, i: c.i, x: cx, z: cz, r: CELL_R }; });
        shop = { x, z, r: 0.95, face: turn, cells };
        break search;
      }
    }
    if (shop) { rings.push(...shop.cells, { x: shop.x, z: shop.z, r: shop.r }); colliders.push({ x: shop.x, z: shop.z, r: 0.8 }); }
  }

  function clearOf(x, z, pad = 0) {
    if (x < 0.8 || z < 0.8 || x > W - 0.8 || z > H - 0.8) return false;
    if (pathDist(x, z) < halfW + 0.9 + pad) return false;
    for (const p of L.pads) if (Math.hypot(x - p.x, z - p.z) < PAD_R + 1.0 + pad) return false;
    if (Math.hypot(x - base.x, z - base.z) < 3.6 + pad) return false;
    if (Math.hypot(x - start.x, z - start.z) < 1.6 + pad) return false;
    for (const p of props) if (Math.hypot(x - p.x, z - p.z) < (PROP_R[p.t] ?? 1) + 0.8 + pad) return false;
    if (lakeDepth(x, z) > 0.05) return false;
    for (const c of rings) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.5 + pad) return false;
    return true;
  }
  const spaced = (x, z, list, dmin) => { for (const o of list) if ((o.x - x) ** 2 + (o.z - z) ** 2 < dmin * dmin) return false; return true; };

  const trees = [];
  for (const f of L.forest || []) {
    const [fx, fz, fr] = f;
    const n = Math.round(fr * fr * 1.1) + 2;
    for (let k = 0, tries = 0; k < n && tries < n * 12; tries++) {
      const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * fr;
      const x = fx + Math.cos(a) * d, z = fz + Math.sin(a) * d;
      if (!clearOf(x, z) || !spaced(x, z, trees, 1.05)) continue;
      trees.push({ x, z }); k++;
    }
  }
  const area = W * H;
  for (let k = 0, tries = 0; k < area * 0.018 && tries < 2000; tries++) {
    const x = rng.range(0.8, W - 0.8), z = rng.range(0.8, H - 0.8);
    if (!clearOf(x, z, 0.4) || !spaced(x, z, trees, 2.2)) continue;
    trees.push({ x, z }); k++;
  }
  for (const t of trees) {
    const s = rng.range(0.8, 1.25);
    decor.push({ k: 'tree', x: t.x, z: t.z, s, rot: rng.range(0, 6.28), v: rng.int(0, 2) });
    colliders.push({ x: t.x, z: t.z, r: 0.32 * s + 0.05 });
  }
  const rocks = [];
  for (let k = 0, tries = 0; k < area * 0.01 && tries < 1500; tries++) {
    const x = rng.range(0.8, W - 0.8), z = rng.range(0.8, H - 0.8);
    if (!clearOf(x, z, 0.1) || !spaced(x, z, trees, 1.0) || !spaced(x, z, rocks, 1.5)) continue;
    const s = rng.range(0.35, 0.95);
    rocks.push({ x, z }); k++;
    decor.push({ k: 'rock', x, z, s, rot: rng.range(0, 6.28), v: rng.int(0, 2) });
    if (s > 0.6) colliders.push({ x, z, r: 0.45 * s });
  }
  // small non-blocking details
  for (let k = 0, tries = 0; k < area * 0.11 && tries < 4000; tries++) {
    const x = rng.range(0.6, W - 0.6), z = rng.range(0.6, H - 0.6);
    if (!clearOf(x, z, -0.5)) continue;
    const bush = rng.chance(0.4);
    decor.push({ k: bush ? 'bush' : 'flower', x, z, s: bush ? rng.range(0.55, 0.9) : rng.range(0.7, 1.0), rot: rng.range(0, 6.28), v: rng.int(0, 2) }); k++;
  }
  // pebbles and edge stones along the route
  for (const p of paths) {
    const o = {};
    for (let s = 1; s < p.length - 2; s += rng.range(1.6, 3.2)) {
      p.at(s, o);
      const side = rng.chance(0.5) ? 1 : -1, off = halfW + rng.range(0.25, 0.7);
      const x = o.x - o.dz * off * side, z = o.z + o.dx * off * side;
      if (pathDist(x, z) < halfW + 0.1 || lakeDepth(x, z) > 0.05) continue;
      decor.push({ k: 'pebble', x, z, s: rng.range(0.25, 0.5), rot: rng.range(0, 6.28), v: rng.int(0, 2) });
    }
  }

  // ---------- walkability ----------
  const WG = 2; // cells per unit
  const ww = W * WG, wh = H * WG;
  const walk = new Uint8Array(ww * wh);
  for (let j = 0; j < wh; j++) for (let i = 0; i < ww; i++) {
    const x = (i + 0.5) / WG, z = (j + 0.5) / WG;
    walk[j * ww + i] = x > 0.45 && z > 0.45 && x < W - 0.45 && z < H - 0.45 && !isWater(x, z) ? 1 : 0;
  }
  function walkable(x, z) {
    const i = Math.floor(x * WG), j = Math.floor(z * WG);
    if (i < 0 || j < 0 || i >= ww || j >= wh) return false;
    return walk[j * ww + i] === 1;
  }

  return { W, H, L, start, padCells, shop, rings, paths, air, airExplicit, lakes, hills, base, props, decor, colliders, seed,
    heightAt, isWater, lakeDepth, pathDist, flatMask, walkable, walk, WG, ww, wh, halfW };
}
