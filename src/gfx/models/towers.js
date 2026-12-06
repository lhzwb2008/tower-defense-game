// Procedural tower models. Each returns { group, head, barrel, spin, muzzleY } where head yaws toward targets.
import * as THREE from 'three';
import { GeoBuilder } from '../geo.js';
import { vcMat } from '../materials.js';

const PI = Math.PI;
let MAT = null, METAL = null;
function mats() {
  if (!MAT) { MAT = vcMat({ rough: 0.82 }); METAL = vcMat({ rough: 0.38, metal: 0.65, env: 1.0 }); }
  return { mat: MAT, metal: METAL };
}
function mesh(g, mat) {
  const m = new THREE.Mesh(g.build(), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const GOLD = 0xffc93a;
const STONE = 0xa7a39b, STONE_D = 0x857f76, WOOD = 0x8a5a32, WOOD_D = 0x64401f;

function base(g, lv, r = 0.85, color = STONE) {
  g.cyl(r * 0.95, r, 0.26, 8, { at: [0, 0.13, 0], color: STONE_D, grad: 0.45 });
  g.cyl(r * 0.88, r * 0.95, 0.1, 8, { at: [0, 0.31, 0], color });
  if (lv >= 1) g.cyl(r * 0.965, r * 0.965, 0.05, 8, { at: [0, 0.255, 0], color: GOLD, emit: 0.35 });
  if (lv >= 2) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    g.octa(0.06, { at: [Math.cos(a) * r * 0.97, 0.2, Math.sin(a) * r * 0.97], color: 0x7ae0ff, emit: 1.5 });
  }
}
function banner(g, x, y, z, color, rotY = 0, h = 0.5) {
  g.box(0.03, h + 0.2, 0.03, { at: [x, y + h / 2, z], color: WOOD_D });
  g.box(0.02, h * 0.7, 0.28, { at: [x, y + h * 0.55, z + 0.15], rot: [0, rotY, 0], color, grad: 0.2 });
}

function archer(h, y, lv) {
  h.cyl(0.11, 0.15, 0.3, 8, { at: [0, y + 0.15, 0], color: lv >= 2 ? 0x2d7a4a : 0x3f8f4f });
  h.sphere(0.12, 10, 8, { at: [0, y + 0.42, 0], color: 0xf0c29a });
  h.cone(0.15, 0.24, 8, { at: [0, y + 0.56, -0.02], color: lv >= 2 ? 0x2d7a4a : 0x3f8f4f });
  h.add(new THREE.TorusGeometry(0.24, 0.022, 4, 10, PI), { at: [0.0, y + 0.3, 0.2], rot: [0, 0, -PI / 2], color: lv >= 2 ? GOLD : WOOD, emit: lv >= 2 ? 0.3 : 0 });
  h.box(0.01, 0.48, 0.01, { at: [0, y + 0.3, 0.2], color: 0xeeeeee });
}

const BUILD = {
  arrow(lv) {
    const g = new GeoBuilder(), h = new GeoBuilder();
    base(g, lv);
    const H = 1.45 + lv * 0.35, top = 0.35 + H;
    if (lv === 0) {
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.13, H, 0.13, { at: [x * 0.4, 0.35 + H / 2, z * 0.4], color: WOOD, grad: 0.3 });
      for (const s of [-1, 1]) {
        g.box(0.85, 0.07, 0.05, { at: [0, 0.35 + H * 0.45, s * 0.42], rot: [0, 0, 0.55], color: WOOD_D });
        g.box(0.05, 0.07, 0.85, { at: [s * 0.42, 0.35 + H * 0.45, 0], rot: [0.55, 0, 0], color: WOOD_D });
      }
    } else {
      g.cyl(0.48, 0.6, H, 8, { at: [0, 0.35 + H / 2, 0], color: 0xbcb5a8, grad: 0.4 });
      g.cyl(0.5, 0.5, 0.08, 8, { at: [0, 0.35 + H * 0.35, 0], color: STONE_D });
      for (const a of [0, PI / 2, PI, -PI / 2]) g.box(0.09, 0.26, 0.04, { at: [Math.sin(a) * 0.52, 0.35 + H * 0.62, Math.cos(a) * 0.52], rot: [0, a, 0], color: 0x2a2420 });
    }
    g.box(1.2, 0.14, 1.2, { at: [0, top, 0], color: WOOD });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.box(0.18, 0.26, 0.18, { at: [x * 0.5, top + 0.2, z * 0.5], color: lv ? 0xbcb5a8 : WOOD });
      g.box(0.06, 0.9, 0.06, { at: [x * 0.47, top + 0.55, z * 0.47], color: WOOD_D });
    }
    const roofC = lv === 2 ? 0x2c8f55 : 0x58a54a;
    g.cone(0.95, 0.75 + lv * 0.2, 4, { at: [0, top + 1.32 + lv * 0.1, 0], rot: [0, PI / 4, 0], color: roofC, top: 0x8fd37a, grad: 0.25 });
    if (lv >= 1) { banner(g, 0.62, top - 0.9, 0, 0x3f8f4f, 0, 0.6); banner(g, -0.62, top - 0.9, 0, 0x3f8f4f, 0, 0.6); }
    if (lv >= 2) g.octa(0.13, { at: [0, top + 1.85, 0], scale: [1, 1.6, 1], color: GOLD, emit: 1.2 });
    archer(h, 0, lv);
    return { body: g, head: h, headY: top + 0.07, muzzleY: top + 0.45 };
  },
  cannon(lv) {
    const g = new GeoBuilder(), h = new GeoBuilder(), b = new GeoBuilder();
    base(g, lv, 0.92);
    const H = 0.8 + lv * 0.2, top = 0.35 + H;
    g.cyl(0.74, 0.84, H, 10, { at: [0, 0.35 + H / 2, 0], color: 0xa29a8c, grad: 0.45 });
    g.cyl(0.76, 0.76, 0.09, 10, { at: [0, 0.35 + H * 0.45, 0], color: lv >= 1 ? 0x4a4a52 : STONE_D });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      g.box(0.26, 0.22, 0.2, { at: [Math.cos(a) * 0.68, top + 0.1, Math.sin(a) * 0.68], rot: [0, -a, 0], color: 0xb0a898 });
    }
    if (lv >= 1) for (const s of [-1, 1]) g.box(0.03, 0.42, 0.3, { at: [s * 0.86, 0.35 + H * 0.62, 0], color: 0xd2452f, grad: 0.2 });
    if (lv >= 2) g.cyl(0.78, 0.78, 0.05, 10, { at: [0, 0.35 + H * 0.78, 0], color: GOLD, emit: 0.4 });
    h.box(0.52, 0.18, 0.62, { at: [0, 0.09, 0], color: WOOD });
    for (const s of [-1, 1]) h.cyl(0.16, 0.16, 0.06, 10, { at: [s * 0.3, 0.1, 0.1], rot: [0, 0, PI / 2], color: WOOD_D });
    const rr = 0.13 + lv * 0.025;
    const barrels = lv === 2 ? [-0.14, 0.14] : [0];
    for (const x of barrels) {
      b.cyl(rr, rr * 1.3, 0.9, 10, { at: [x, 0.0, 0.2], rot: [PI / 2, 0, 0], color: 0x2e2f36, top: 0x50525c });
      b.torus(rr * 1.05, 0.035, 5, 10, { at: [x, 0.0, 0.64], color: lv >= 1 ? GOLD : 0x50525c, emit: lv >= 1 ? 0.3 : 0 });
      b.sphere(rr * 1.2, 8, 6, { at: [x, 0, -0.27], color: 0x2e2f36 });
      if (lv >= 2) b.cyl(rr * 0.7, rr * 0.7, 0.02, 8, { at: [x, 0, 0.66], rot: [PI / 2, 0, 0], color: 0xff7a2a, emit: 1.6 });
    }
    return { body: g, head: h, barrel: b, barrelY: 0.34, headY: top + 0.02, muzzleY: top + 0.4, metalBarrel: true };
  },
  frost(lv) {
    const g = new GeoBuilder(), s = new GeoBuilder();
    base(g, lv, 0.8, 0xdce8f2);
    const H = 1.25 + lv * 0.35, top = 0.35 + H;
    g.cyl(0.26, 0.48, H, 6, { at: [0, 0.35 + H / 2, 0], color: 0xe9f1f8, top: 0xbfe3ff, grad: 0.3 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      g.cone(0.09, 0.5 + (k % 2) * 0.25, 4, { at: [Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55], rot: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], color: 0x9fe6ff, emit: 0.35 });
    }
    g.cyl(0.42, 0.3, 0.16, 6, { at: [0, top, 0], color: 0xbfe3ff });
    g.torus(0.38, 0.04, 4, 12, { at: [0, top + 0.1, 0], rot: [PI / 2, 0, 0], color: 0x7fe3ff, emit: 1.4 });
    s.octa(0.3, { at: [0, 0, 0], scale: [0.75, 1.55, 0.75], color: 0x9feeff, emit: 1.1 });
    s.octa(0.17, { at: [0, 0, 0], scale: [0.8, 1.5, 0.8], color: 0xffffff, emit: 2.5 });
    if (lv >= 1) for (let k = 0; k < 3 + lv; k++) {
      const a = (k / (3 + lv)) * PI * 2;
      s.octa(0.09, { at: [Math.cos(a) * 0.55, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.55], scale: [0.7, 1.5, 0.7], color: 0xc8f6ff, emit: 1.6 });
    }
    return { body: g, spin: s, spinY: top + 0.75 + lv * 0.08, muzzleY: top + 0.75 };
  },
  tesla(lv) {
    const g = new GeoBuilder(), s = new GeoBuilder();
    base(g, lv, 0.8, 0x6a6470);
    const H = 1.35 + lv * 0.35, top = 0.35 + H;
    g.cyl(0.2, 0.34, H, 8, { at: [0, 0.35 + H / 2, 0], color: 0x3c3a46, grad: 0.3 });
    const rings = 3 + lv;
    for (let k = 0; k < rings; k++) {
      const y = 0.6 + (k / rings) * (H - 0.4);
      g.torus(0.36 - k * 0.025, 0.06, 6, 14, { at: [0, y, 0], rot: [PI / 2, 0, 0], color: 0xd2843f, top: 0xf0a860 });
    }
    if (lv >= 1) for (const sx of [-1, 1]) {
      g.box(0.08, 0.6, 0.08, { at: [sx * 0.5, top - 0.15, 0], rot: [0, 0, sx * 0.35], color: 0x3c3a46 });
      g.sphere(0.09, 8, 6, { at: [sx * 0.62, top + 0.15, 0], color: 0xc9a7ff, emit: 1.8 });
    }
    if (lv >= 2) {
      g.box(0.08, 0.6, 0.08, { at: [0, top - 0.15, -0.5], rot: [-0.35, 0, 0], color: 0x3c3a46 });
      g.sphere(0.09, 8, 6, { at: [0, top + 0.15, -0.62], color: 0xc9a7ff, emit: 1.8 });
    }
    g.cyl(0.14, 0.2, 0.25, 8, { at: [0, top + 0.05, 0], color: 0xd2843f });
    s.ico(0.26 + lv * 0.04, 1, { at: [0, 0, 0], color: 0xb48cff, emit: 1.6 });
    s.ico(0.15 + lv * 0.03, 1, { at: [0, 0, 0], color: 0xffffff, emit: 3 });
    return { body: g, spin: s, spinY: top + 0.42 + lv * 0.04, muzzleY: top + 0.42 };
  },
  ballista(lv) {
    const g = new GeoBuilder(), h = new GeoBuilder();
    base(g, lv, 0.9);
    const H = 0.55 + lv * 0.25, top = 0.35 + H;
    g.box(1.25, H, 1.25, { at: [0, 0.35 + H / 2, 0], color: lv ? 0xb9b2a6 : WOOD, grad: 0.4 });
    g.box(1.35, 0.1, 1.35, { at: [0, top, 0], color: WOOD_D });
    if (lv >= 1) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.2, 0.3, 0.2, { at: [x * 0.58, top + 0.15, z * 0.58], color: 0xb9b2a6 });
    if (lv >= 2) g.box(1.37, 0.05, 1.37, { at: [0, top - 0.12, 0], color: GOLD, emit: 0.35 });
    h.cyl(0.18, 0.24, 0.35, 8, { at: [0, 0.17, 0], color: WOOD_D });
    h.box(0.2, 0.16, 1.4, { at: [0, 0.42, 0.05], color: WOOD, top: 0xa87444 });
    const span = 0.85 + lv * 0.12;
    for (const sx of [-1, 1]) {
      h.box(span, 0.1, 0.1, { at: [sx * span / 2, 0.45, 0.55], rot: [0, sx * 0.4, 0], color: lv >= 2 ? 0x5a3a24 : WOOD_D });
      h.box(0.06, 0.12, 0.12, { at: [sx * span * 0.95, 0.45, 0.35], color: lv >= 1 ? GOLD : 0x7d8590, emit: lv >= 1 ? 0.3 : 0 });
      if (lv >= 2) h.box(span * 0.8, 0.08, 0.08, { at: [sx * span * 0.4, 0.58, 0.5], rot: [0, sx * 0.45, 0], color: WOOD_D });
    }
    h.box(span * 1.9, 0.015, 0.015, { at: [0, 0.46, 0.15], color: 0xeeeeee });
    h.cyl(0.03, 0.03, 1.1, 5, { at: [0, 0.52, 0.3], rot: [PI / 2, 0, 0], color: 0x6b4423 });
    h.cone(0.07, 0.2, 5, { at: [0, 0.52, 0.92], rot: [PI / 2, 0, 0], color: lv >= 1 ? GOLD : 0x9aa2ae, emit: lv >= 1 ? 0.5 : 0 });
    return { body: g, head: h, headY: top + 0.05, muzzleY: top + 0.55 };
  },
  flame(lv) {
    const g = new GeoBuilder(), h = new GeoBuilder();
    base(g, lv, 0.85, 0x4a4446);
    const H = 1.1 + lv * 0.3, top = 0.35 + H;
    g.cyl(0.46, 0.64, H, 6, { at: [0, 0.35 + H / 2, 0], color: 0x3e383b, grad: 0.35 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + 0.3;
      g.box(0.05, H * 0.6, 0.03, { at: [Math.cos(a) * 0.56, 0.35 + H * 0.45, Math.sin(a) * 0.56], rot: [0, -a, (k % 2 ? 0.2 : -0.2)], color: 0xff6a1a, emit: 2 });
    }
    g.cyl(0.6, 0.5, 0.18, 6, { at: [0, top, 0], color: 0x2c2729 });
    h.cyl(0.32, 0.4, 0.34, 8, { at: [0, 0.17, 0], color: 0x2c2729 });
    h.box(0.32, 0.28, 0.55, { at: [0, 0.32, 0.3], color: 0x3e383b });
    h.box(0.24, 0.16, 0.06, { at: [0, 0.3, 0.58], color: 0xffb040, emit: 2.5 });
    if (lv >= 1) for (const sx of [-1, 1]) h.cone(0.06, 0.3, 4, { at: [sx * 0.16, 0.55, 0.15], rot: [-0.5, 0, sx * 0.4], color: 0xe8d8c8 });
    if (lv >= 2) h.sphere(0.1, 8, 6, { at: [0, 0.6, -0.1], color: 0xff7a2a, emit: 2.2 });
    return { body: g, head: h, headY: top + 0.08, muzzleY: top + 0.4 };
  },
  mine(lv) {
    const g = new GeoBuilder();
    g.dodeca(1.0, { at: [0, 0.25, -0.25], scale: [1.25, 0.75, 1.0], color: 0x8a7a68, top: 0x9e8e7a, grad: 0.4 });
    g.dodeca(0.5, { at: [0.75, 0.2, -0.55], color: 0x7a6a58 });
    for (const sx of [-1, 1]) g.box(0.14, 1.0, 0.14, { at: [sx * 0.42, 0.5, 0.45], color: WOOD });
    g.box(1.1, 0.16, 0.18, { at: [0, 1.02, 0.45], color: WOOD_D });
    g.box(0.72, 0.85, 0.1, { at: [0, 0.43, 0.38], color: 0x1a1412 });
    for (const sx of [-1, 1]) g.box(0.04, 0.04, 1.2, { at: [sx * 0.18, 0.04, 1.0], color: 0x6a6a72 });
    for (let k = 0; k < 4; k++) g.box(0.55, 0.03, 0.08, { at: [0, 0.02, 0.5 + k * 0.3], color: WOOD_D });
    g.box(0.5, 0.3, 0.42, { at: [0.0, 0.25, 1.2], color: 0x6a5a48 });
    for (let k = 0; k < 5 + lv * 2; k++) g.dodeca(0.08 + (k % 3) * 0.02, { at: [-0.15 + (k % 3) * 0.15, 0.42 + (k % 2) * 0.05, 1.08 + Math.floor(k / 3) * 0.12], color: GOLD, emit: 0.5 });
    g.box(0.12, 0.16, 0.12, { at: [0.5, 1.1, 0.5], color: 0xffd27a, emit: 2.2 });
    if (lv >= 1) { g.cone(0.75, 0.5, 4, { at: [0, 1.35, 0.4], rot: [0, PI / 4, 0], color: 0xb55a3a }); g.box(0.4, 0.22, 0.04, { at: [0, 1.25, 0.66], color: WOOD }); }
    if (lv >= 2) {
      g.box(0.08, 1.4, 0.08, { at: [-0.85, 0.7, 0.3], color: WOOD });
      g.box(0.9, 0.08, 0.08, { at: [-0.45, 1.38, 0.3], color: WOOD });
      for (let k = 0; k < 6; k++) g.dodeca(0.12, { at: [-0.9 + (k % 3) * 0.2, 0.12, 0.9 + Math.floor(k / 3) * 0.2], color: GOLD, emit: 0.6 });
    }
    return { body: g, muzzleY: 1.2 };
  },
};

export function buildTower(type, lv) {
  const { mat, metal } = mats();
  const spec = BUILD[type](lv);
  const group = new THREE.Group();
  group.add(mesh(spec.body, mat));
  let head = null, barrel = null, spin = null;
  if (spec.head) {
    head = new THREE.Group();
    head.position.y = spec.headY;
    head.add(mesh(spec.head, mat));
    group.add(head);
    if (spec.barrel) {
      barrel = new THREE.Group();
      barrel.position.y = spec.barrelY;
      barrel.add(mesh(spec.barrel, spec.metalBarrel ? metal : mat));
      head.add(barrel);
    }
  }
  if (spec.spin) {
    spin = new THREE.Group();
    spin.position.y = spec.spinY;
    const m = mesh(spec.spin, mat);
    m.castShadow = false;
    spin.add(m);
    group.add(spin);
  }
  return { group, head, barrel, spin, muzzleY: spec.muzzleY, spinY: spec.spinY };
}

// Merged geometry of a tower (for hologram previews and UI portraits).
export function towerGeometry(type, lv = 0) {
  const spec = BUILD[type](lv);
  const parts = [spec.body.build()];
  const add = (gb, y) => { if (!gb) return; const geo = gb.build(); geo.translate(0, y, 0); parts.push(geo); };
  add(spec.head, spec.headY);
  add(spec.barrel, (spec.headY || 0) + (spec.barrelY || 0));
  add(spec.spin, spec.spinY);
  return parts;
}
