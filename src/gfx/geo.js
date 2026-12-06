// GeoBuilder: merges primitives into one BufferGeometry with vertex colors, per-vertex glow (aEmit),
// and optional animation part ids + pivots (aPart, aPivot) used by the instanced creature shader.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.emit = []; this.part = []; this.piv = []; this.hasAnim = false; this.hasEmit = false; }

  // Generic: add any three geometry with transform/color options.
  add(geo, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (o.flat !== false && o.smooth !== true) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    _e.set(...(o.rot || [0, 0, 0]));
    _q.setFromEuler(_e);
    const sc = o.scale ?? 1;
    if (Array.isArray(sc)) _s.set(sc[0], sc[1], sc[2]); else _s.set(sc, sc, sc);
    _p.set(...(o.at || [0, 0, 0]));
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    if (o.post) g.applyMatrix4(o.post);
    const P = g.attributes.position, N = g.attributes.normal;
    _c.set(o.color ?? 0xffffff);
    const base = _c.clone();
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
    const span = maxY - minY || 1;
    const grad = o.grad ?? 0;           // darken toward the bottom (cheap ambient occlusion)
    const jit = o.jitter ?? 0.035;       // per-face color variation for a painted look
    const top = o.top != null ? new THREE.Color(o.top) : null; // optional top color blend
    const emit = o.emit ?? 0;
    const part = o.part ?? 0;
    const piv = o.pivot || [0, 0, 0];
    if (emit) this.hasEmit = true;
    if (part) this.hasAnim = true;
    let fj = 0;
    for (let i = 0; i < P.count; i++) {
      if (i % 3 === 0) fj = (rnd() - 0.5) * 2 * jit;
      const y = P.getY(i);
      const t = (y - minY) / span;
      _c.copy(base);
      if (top) _c.lerp(top, Math.pow(t, o.topPow ?? 1.5));
      const k = (1 - grad) + grad * t + fj;
      this.pos.push(P.getX(i), y, P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.col.push(Math.max(0, _c.r * k), Math.max(0, _c.g * k), Math.max(0, _c.b * k));
      this.emit.push(emit);
      this.part.push(part);
      this.piv.push(piv[0], piv[1], piv[2]);
    }
    g.dispose();
    return this;
  }

  box(w, h, d, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d, o.sw || 1, o.sh || 1, o.sd || 1), o); }
  cyl(rt, rb, h, seg = 8, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, o.hs || 1, !!o.open), o); }
  cone(r, h, seg = 8, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg, 1, !!o.open), o); }
  sphere(r, ws = 10, hs = 8, o = {}) { return this.add(new THREE.SphereGeometry(r, ws, hs), { smooth: true, ...o }); }
  ico(r, detail = 0, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, detail), o); }
  dodeca(r, o = {}) { return this.add(new THREE.DodecahedronGeometry(r, 0), o); }
  octa(r, o = {}) { return this.add(new THREE.OctahedronGeometry(r, 0), o); }
  torus(R, r, rs = 6, ts = 12, o = {}) { return this.add(new THREE.TorusGeometry(R, r, rs, ts), o); }
  capsule(r, len, o = {}) { return this.add(new THREE.CapsuleGeometry(r, len, 3, 8), { smooth: true, ...o }); }
  lathe(pts, seg = 10, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), o); }
  // flat triangle fan shape extruded (for wings, flags, leaves)
  shape(pts2d, depth = 0.04, o = {}) {
    const s = new THREE.Shape(pts2d.map((p) => new THREE.Vector2(p[0], p[1])));
    return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), o);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aEmit', new THREE.Float32BufferAttribute(this.emit, 1));
    if (this.hasAnim) {
      g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
      g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.piv, 3));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// Helper to apply a color to an existing geometry (used for hologram/ghost variants).
export function hexColor(h) { return new THREE.Color(h); }
