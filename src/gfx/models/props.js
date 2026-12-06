// Environment geometry: castle, portal, pads, vegetation, rocks, decor buildings, projectiles, coins.
import * as THREE from 'three';
import { GeoBuilder } from '../geo.js';

const PI = Math.PI;
const WOOD = 0x8a5a32, WOOD_D = 0x64401f, GOLD = 0xffc93a;
const col = (c) => new THREE.Color(c).getHex();
const GIFT_COLORS = [0xd8302a, 0x2a9a4a, 0x3a6ad8, 0xd8a02a];
let giftN = 0;

// ---------------------------------------------------------------- castle (gate faces +Z)
export function castleGeo(theme) {
  const g = new GeoBuilder();
  const wall = theme.lava || theme.night > 0.4 ? 0x8f8a9a : 0xd8d2c4, wallD = 0xa39c8e, roof = theme.lava ? 0x9a2a2a : theme.tree === 'crystal' ? 0x6a3ad8 : 0x3b6fd8;
  g.box(3.2, 0.3, 3.2, { at: [0, 0.15, 0], color: 0x8f8a80, grad: 0.4 });
  g.box(2.4, 1.7, 2.4, { at: [0, 1.15, 0], color: wall, grad: 0.35 });
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    g.box(0.26, 0.28, 0.2, { at: [-1.0 + k * 0.4, 2.12, s * 1.12], color: wall });
    g.box(0.2, 0.28, 0.26, { at: [s * 1.12, 2.12, -1.0 + k * 0.4], color: wall });
  }
  g.box(2.0, 0.08, 2.0, { at: [0, 2.0, 0], color: wallD });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.cyl(0.46, 0.54, 2.6, 10, { at: [x * 1.25, 1.3, z * 1.25], color: wall, grad: 0.35 });
    g.cyl(0.55, 0.55, 0.14, 10, { at: [x * 1.25, 2.62, z * 1.25], color: wallD });
    g.cone(0.62, 1.1, 10, { at: [x * 1.25, 3.25, z * 1.25], color: roof, top: 0x8fb8ff, grad: 0.2 });
    g.box(0.1, 0.22, 0.04, { at: [x * 1.25 + x * 0.47, 1.7, z * 1.25], rot: [0, PI / 2, 0], color: 0x2a2420 });
    g.box(0.03, 0.5, 0.03, { at: [x * 1.25, 4.0, z * 1.25], color: 0x6a6a6a });
  }
  g.cyl(0.6, 0.6, 1.25, 12, { at: [0, 0.62, 1.15], rot: [PI / 2, 0, 0], scale: [1, 1, 1], color: wallD, open: false });
  g.box(1.0, 1.0, 0.2, { at: [0, 0.6, 1.22], color: 0x5a3a24 });
  g.cyl(0.5, 0.5, 0.2, 12, { at: [0, 1.1, 1.22], rot: [PI / 2, 0, 0], color: 0x5a3a24 });
  for (let k = 0; k < 4; k++) g.box(0.04, 1.4, 0.03, { at: [-0.36 + k * 0.24, 0.75, 1.33], color: 0x2a2420 });
  g.cyl(0.55, 0.7, 0.35, 8, { at: [0, 2.2, 0], color: wallD });
  g.cyl(0.3, 0.45, 0.25, 8, { at: [0, 2.45, 0], color: GOLD, emit: 0.4 });
  return g.build();
}
export function castleFlagGeo() {
  const g = new GeoBuilder();
  g.box(0.02, 0.32, 0.55, { at: [0, 0, 0.27], color: 0xff4a4a, grad: 0.2 });
  return g.build();
}
export function coreGeo() {
  const g = new GeoBuilder();
  g.octa(0.42, { scale: [0.75, 1.4, 0.75], color: 0x7ae8ff, emit: 1.8 });
  g.octa(0.22, { scale: [0.8, 1.4, 0.8], color: 0xffffff, emit: 3 });
  return g.build();
}

// ---------------------------------------------------------------- spawn portal (opening faces +Z)
export function portalGeo(theme) {
  const g = new GeoBuilder();
  const st = theme.lava ? 0x3a3034 : 0x6f6a78;
  for (const s of [-1, 1]) {
    g.box(0.5, 2.4, 0.6, { at: [s * 1.35, 1.2, 0], color: st, grad: 0.4 });
    g.box(0.62, 0.3, 0.72, { at: [s * 1.35, 0.15, 0], color: 0x4f4a58 });
    g.box(0.1, 1.2, 0.05, { at: [s * 1.35, 1.3, 0.31], color: 0xc85aff, emit: 2 });
  }
  g.box(3.3, 0.45, 0.7, { at: [0, 2.55, 0], color: st });
  g.octa(0.2, { at: [0, 2.6, 0.38], color: 0xff5ad8, emit: 2.4 });
  for (const s of [-1, 1]) g.cone(0.15, 0.5, 4, { at: [s * 1.5, 2.95, 0], color: 0x4f4a58 });
  return g.build();
}

// ---------------------------------------------------------------- build pad
export function padGeo() {
  const g = new GeoBuilder();
  g.cyl(1.22, 1.32, 0.18, 6, { at: [0, 0.07, 0], color: 0x8f8a80, grad: 0.5 });
  g.cyl(1.02, 1.1, 0.06, 6, { at: [0, 0.18, 0], color: 0xa29c90 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2;
    g.box(0.16, 0.12, 0.16, { at: [Math.cos(a) * 1.18, 0.2, Math.sin(a) * 1.18], rot: [0, -a, 0], color: 0x9a9488 });
  }
  return g.build();
}
export function padRingGeo() {
  const geo = new THREE.RingGeometry(0.78, 0.94, 6, 1);
  geo.rotateX(-PI / 2);
  geo.rotateY(PI / 6);
  return geo;
}

// ---------------------------------------------------------------- vegetation
function jitterVerts(geo, amt, seed) {
  const p = geo.attributes.position;
  let s = seed;
  for (let i = 0; i < p.count; i++) {
    s = (s * 16807) % 2147483647;
    const r = s / 2147483647 - 0.5;
    p.setXYZ(i, p.getX(i) * (1 + r * amt), p.getY(i) * (1 + r * amt * 0.6), p.getZ(i) * (1 - r * amt));
  }
  return geo;
}

export function treeGeo(theme, v) {
  const g = new GeoBuilder();
  const L = theme.leaf, T = theme.trunk;
  const kind = theme.tree;
  if (kind === 'round') {
    g.cyl(0.11, 0.17, 1.0, 6, { at: [0, 0.5, 0], color: T, grad: 0.4 });
    const blobs = v === 0 ? [[0, 1.45, 0, 0.72], [0.35, 1.2, 0.15, 0.45], [-0.3, 1.25, -0.1, 0.5]]
      : v === 1 ? [[0, 1.55, 0, 0.62], [0, 2.05, 0, 0.42]] : [[0, 1.35, 0, 0.8], [0.4, 1.6, -0.2, 0.42]];
    blobs.forEach(([x, y, z, r], i) => g.add(jitterVerts(new THREE.IcosahedronGeometry(r, 1), 0.18, 7 + i + v * 3), { at: [x, y, z], color: L[(i + v) % 4], top: L[3], grad: 0.45 }));
  } else if (kind === 'pine') {
    g.cyl(0.09, 0.14, 0.7, 6, { at: [0, 0.35, 0], color: T });
    const tiers = 3 + (v % 2);
    for (let k = 0; k < tiers; k++) {
      const r = 0.75 - k * 0.15, y = 0.75 + k * 0.48;
      g.cone(r, 0.85, 7, { at: [0, y + 0.35, 0], rot: [0, k * 0.5, 0], color: L[k % 3], grad: 0.5 });
      if (theme.snowCap) g.cone(r * 0.62, 0.4, 7, { at: [0, y + 0.6, 0], rot: [0, k * 0.5, 0], color: 0xf4f8ff });
    }
  } else if (kind === 'palm') {
    let x = 0, y = 0;
    for (let k = 0; k < 6; k++) { g.cyl(0.1 - k * 0.008, 0.13 - k * 0.008, 0.45, 6, { at: [x, y + 0.22, 0], rot: [0, 0, -0.08 * k], color: k % 2 ? T : 0x7a5838 }); x += 0.04 * k; y += 0.44; }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2 + v;
      g.box(1.1, 0.04, 0.26, { at: [x + Math.cos(a) * 0.5, y + 0.05, Math.sin(a) * 0.5], rot: [0, -a, -0.45], color: L[k % 4], grad: 0.2 });
    }
    g.sphere(0.12, 6, 5, { at: [x, y - 0.05, 0.08], color: 0x6b4a2a });
  } else if (kind === 'cactus') {
    const h = 1.1 + v * 0.3;
    g.cyl(0.2, 0.24, h, 8, { at: [0, h / 2, 0], color: L[0], top: L[3], grad: 0.3 });
    g.sphere(0.2, 8, 6, { at: [0, h, 0], color: L[1] });
    for (const s of v === 1 ? [1] : [-1, 1]) {
      g.cyl(0.12, 0.12, 0.35, 7, { at: [s * 0.3, h * 0.5, 0], rot: [0, 0, PI / 2], color: L[0] });
      g.cyl(0.12, 0.12, 0.5, 7, { at: [s * 0.46, h * 0.5 + 0.25, 0], color: L[1] });
      g.sphere(0.12, 6, 5, { at: [s * 0.46, h * 0.5 + 0.5, 0], color: L[1] });
    }
    g.sphere(0.06, 6, 5, { at: [0.05, h + 0.18, 0], color: 0xff7aa0, emit: 0.3 });
  } else if (kind === 'dead') {
    g.cyl(0.08, 0.18, 1.6, 6, { at: [0, 0.8, 0], rot: [0, 0, 0.08], color: T, grad: 0.4 });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + v;
      g.cyl(0.03, 0.06, 0.8, 5, { at: [Math.cos(a) * 0.28, 1.25 + k * 0.18, Math.sin(a) * 0.28], rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], color: T });
    }
    g.add(jitterVerts(new THREE.IcosahedronGeometry(0.42, 0), 0.3, 11 + v), { at: [0.1, 1.75, 0], color: L[v % 4], grad: 0.3 });
    if (theme.glowShrooms) for (let k = 0; k < 3; k++) {
      g.cyl(0.03, 0.04, 0.16, 5, { at: [0.3 - k * 0.22, 0.08, 0.25 + k * 0.05], color: 0xe8e0c8 });
      g.sphere(0.09, 7, 5, { at: [0.3 - k * 0.22, 0.17, 0.25 + k * 0.05], scale: [1, 0.55, 1], color: [0x7affd8, 0xc8ff7a, 0xb8a0ff][k], emit: 1.6 });
    }
  } else if (kind === 'spike') {
    for (let k = 0; k < 3 + v; k++) {
      const a = k * 2.4 + v, r = k ? 0.32 : 0;
      g.cone(0.22 - k * 0.03, 1.4 - k * 0.2, 5, { at: [Math.cos(a) * r, 0.7 - k * 0.1, Math.sin(a) * r], rot: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2], color: 0x2a2224, top: 0x4a3a3a });
      if (k === 0) g.box(0.03, 0.6, 0.03, { at: [0, 0.5, 0.18], color: 0xff5a1a, emit: 1.6 });
    }
  } else if (kind === 'crystal') {
    for (let k = 0; k < 3 + v; k++) {
      const a = k * 2.3 + v, r = k ? 0.3 : 0, hh = 1.6 - k * 0.25;
      g.octa(0.24, { at: [Math.cos(a) * r, hh * 0.5, Math.sin(a) * r], scale: [0.7, hh * 1.4, 0.7], rot: [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25], color: L[k % 4], emit: k === 0 ? 0.45 : 0.15 });
    }
  }
  return g.build();
}

export function rockGeo(theme, v) {
  const g = new GeoBuilder();
  g.add(jitterVerts(new THREE.DodecahedronGeometry(0.55, 0), 0.35, 3 + v * 5), { at: [0, 0.22, 0], scale: [1, 0.7, 0.85], color: theme.rock[v % 2], top: theme.snowCap ? 0xf4f8ff : theme.rock[0], topPow: theme.snowCap ? 4 : 1.5, grad: 0.45 });
  if (v === 1) g.add(jitterVerts(new THREE.DodecahedronGeometry(0.3, 0), 0.3, 9), { at: [0.45, 0.12, 0.2], color: theme.rock[1], grad: 0.4 });
  if (theme.lava && v === 2) g.box(0.04, 0.03, 0.5, { at: [0, 0.42, 0], rot: [0, 0.6, 0], color: 0xff6a1a, emit: 2 });
  return g.build();
}

export function bushGeo(theme, v) {
  const g = new GeoBuilder();
  const c = theme.bush;
  const n = 2 + (v % 2);
  for (let k = 0; k < n; k++) g.add(jitterVerts(new THREE.IcosahedronGeometry(0.28 - k * 0.04, 0), 0.25, 5 + k + v * 4), { at: [Math.cos(k * 2.2) * 0.2 * k, 0.2, Math.sin(k * 2.2) * 0.2 * k], color: c, top: theme.leaf[3], grad: 0.5 });
  if (v === 2 && !theme.lava) for (let k = 0; k < 3; k++) g.sphere(0.05, 5, 4, { at: [Math.cos(k * 2) * 0.22, 0.38, Math.sin(k * 2) * 0.22], color: theme.flowers[0], emit: 0.15 });
  return g.build();
}

export function flowerGeo(theme, v) {
  const g = new GeoBuilder();
  const c = theme.flowers[v % theme.flowers.length];
  for (let k = 0; k < 3; k++) {
    const x = Math.cos(k * 2.1) * 0.12, z = Math.sin(k * 2.1) * 0.12, h = 0.22 + (k % 2) * 0.08;
    g.box(0.02, h, 0.02, { at: [x, h / 2, z], color: 0x3f7a2a });
    g.ico(0.055, 0, { at: [x, h + 0.02, z], color: c, emit: theme.night ? 0.3 : 0.1 });
  }
  return g.build();
}

export function grassGeo(theme) {
  const g = new GeoBuilder();
  const [a, b] = [theme.grass[2], theme.grass[1]];
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * PI + 0.3;
    const h = 0.28 + (k % 2) * 0.1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.04, 0, 0, 0.04, 0, 0, 0.0, h, 0.03], 3));
    g.add(geo, { at: [Math.cos(ang) * 0.06, 0, Math.sin(ang) * 0.06], rot: [0, ang, (k - 1.5) * 0.15], color: a, top: b, topPow: 1, grad: 0.5, jitter: 0.06 });
  }
  return g.build();
}

export function pebbleGeo(theme, v) {
  const g = new GeoBuilder();
  g.add(jitterVerts(new THREE.DodecahedronGeometry(0.2, 0), 0.4, 13 + v), { at: [0, 0.05, 0], scale: [1, 0.45, 0.8], color: theme.rock[v % 2], grad: 0.3 });
  return g.build();
}

// ---------------------------------------------------------------- decor buildings
export function propGeo(t, theme) {
  const g = new GeoBuilder();
  const wall = 0xf0e6d2, roofR = 0xc8553d;
  switch (t) {
    case 'house': case 'cabin': case 'hut': {
      const w = t === 'hut' ? 1.6 : 2.0, wc = t === 'cabin' ? 0x8a5a32 : t === 'hut' ? 0x7a6a48 : wall;
      g.box(w, 1.2, 1.6, { at: [0, 0.6, 0], color: wc, grad: 0.35 });
      const roof = t === 'cabin' ? 0x5a4a3a : t === 'hut' ? 0x9a8a4a : roofR;
      g.add(new THREE.CylinderGeometry(0.01, 1.3, 1.0, 4, 1), { at: [0, 1.7, 0], rot: [0, PI / 4, 0], scale: [w * 0.75, 1, 1.25], color: roof, grad: 0.25 });
      if (theme.snowCap) g.add(new THREE.CylinderGeometry(0.01, 0.64, 0.47, 4, 1), { at: [0, 1.97, 0], rot: [0, PI / 4, 0], scale: [w * 0.75, 1, 1.25], color: 0xf4f8ff });
      g.box(0.4, 0.7, 0.05, { at: [0.3, 0.35, 0.81], color: 0x5a3a24 });
      g.box(0.35, 0.35, 0.05, { at: [-0.45, 0.75, 0.81], color: 0xffe08a, emit: theme.night ? 1.6 : 0.4 });
      g.box(0.25, 0.6, 0.25, { at: [-0.5, 2.0, -0.3], color: 0x8a7a6a });
      break;
    }
    case 'barn':
      g.box(2.6, 1.6, 2.0, { at: [0, 0.8, 0], color: 0xb8402e, grad: 0.35 });
      g.add(new THREE.CylinderGeometry(0.01, 1.6, 1.0, 4, 1), { at: [0, 2.1, 0], rot: [0, PI / 4, 0], scale: [1.15, 1, 0.9], color: 0x5a4a3a });
      g.box(0.9, 1.1, 0.05, { at: [0, 0.55, 1.01], color: 0xf4ecd8 });
      g.box(0.05, 1.1, 0.06, { at: [0, 0.55, 1.03], rot: [0, 0, 0.7], color: 0xf4ecd8 });
      break;
    case 'windmill':
      g.cyl(0.6, 0.9, 2.6, 8, { at: [0, 1.3, 0], color: wall, grad: 0.35 });
      g.cone(0.8, 0.9, 8, { at: [0, 3.05, 0], color: roofR });
      g.box(0.3, 0.6, 0.05, { at: [0, 0.3, 0.88], color: 0x5a3a24 });
      break;
    case 'well':
      g.cyl(0.5, 0.55, 0.5, 10, { at: [0, 0.25, 0], color: 0xa7a39b, grad: 0.4 });
      g.cyl(0.42, 0.42, 0.05, 10, { at: [0, 0.48, 0], color: 0x3a7ac8, emit: 0.2 });
      for (const s of [-1, 1]) g.box(0.08, 1.0, 0.08, { at: [s * 0.45, 0.8, 0], color: WOOD });
      g.add(new THREE.CylinderGeometry(0.01, 0.75, 0.5, 4, 1), { at: [0, 1.5, 0], rot: [0, PI / 4, 0], color: roofR });
      break;
    case 'fence':
      for (let k = 0; k < 5; k++) g.box(0.08, 0.6, 0.08, { at: [0, 0.3, -2 + k], color: WOOD });
      for (const y of [0.25, 0.48]) g.box(0.05, 0.06, 4.1, { at: [0, y, 0], color: WOOD_D });
      break;
    case 'hay':
      g.cyl(0.45, 0.45, 0.7, 10, { at: [0, 0.45, 0], rot: [0, 0, PI / 2], color: 0xe9c65a, grad: 0.3 });
      g.cyl(0.4, 0.4, 0.6, 10, { at: [0.5, 0.4, 0.6], rot: [PI / 2, 0, 0], color: 0xdab84e, grad: 0.3 });
      break;
    case 'snowman':
      g.sphere(0.42, 10, 8, { at: [0, 0.38, 0], color: 0xf8fbff });
      g.sphere(0.3, 10, 8, { at: [0, 0.95, 0], color: 0xf8fbff });
      g.sphere(0.22, 10, 8, { at: [0, 1.38, 0], color: 0xf8fbff });
      g.cone(0.05, 0.25, 5, { at: [0, 1.38, 0.3], rot: [PI / 2, 0, 0], color: 0xff7a2a });
      g.cyl(0.16, 0.2, 0.25, 8, { at: [0, 1.66, 0], color: 0x2a2a2a });
      g.box(0.5, 0.08, 0.08, { at: [0, 1.18, 0.12], color: 0xd23b3b });
      break;
    case 'ruin': case 'column': case 'obelisk': case 'totem': {
      if (t === 'ruin') {
        for (let k = 0; k < 3; k++) g.cyl(0.24, 0.27, 0.9 + (k % 2) * 1.1, 8, { at: [-0.8 + k * 0.8, (0.9 + (k % 2) * 1.1) / 2, 0], color: 0xd6cdbb, grad: 0.4 });
        g.box(1.0, 0.25, 0.5, { at: [-0.4, 2.1, 0], rot: [0, 0, 0.1], color: 0xd6cdbb });
        g.box(0.8, 0.3, 0.6, { at: [0.6, 0.15, 0.6], rot: [0, 0.5, 0], color: 0xc4bba8 });
      } else if (t === 'column') {
        g.cyl(0.3, 0.34, 2.2, 10, { at: [0, 1.1, 0], color: 0xe0d2b4, grad: 0.4 });
        g.box(0.8, 0.22, 0.8, { at: [0, 2.3, 0], color: 0xd6c6a6 });
        g.box(0.8, 0.22, 0.8, { at: [0, 0.11, 0], color: 0xc4b494 });
      } else if (t === 'obelisk') {
        g.box(0.6, 3.0, 0.6, { at: [0, 1.5, 0], scale: [1, 1, 1], color: theme.tree === 'crystal' ? 0x3a2f5a : 0xd8c49a, grad: 0.4 });
        g.octa(0.35, { at: [0, 3.25, 0], scale: [0.85, 0.8, 0.85], color: theme.tree === 'crystal' ? 0xc89aff : GOLD, emit: 1.4 });
        g.box(0.1, 1.2, 0.02, { at: [0, 1.6, 0.31], color: theme.tree === 'crystal' ? 0xc89aff : 0x8a6a3a, emit: theme.tree === 'crystal' ? 1.6 : 0 });
      } else {
        for (let k = 0; k < 3; k++) g.box(0.5, 0.5, 0.5, { at: [0, 0.25 + k * 0.5, 0], rot: [0, k * 0.3, 0], color: [0x7a5a3a, 0x9a6a3a, 0x6a4a2a][k] });
        glowPair(g, 0.12, 1.32, 0.26, 0x7aff9a);
      }
      break;
    }
    // ---- Christmas challenge
    case 'xtree': {
      g.cyl(0.18, 0.22, 0.5, 6, { at: [0, 0.25, 0], color: 0x6a4a36 });
      for (let k = 0; k < 4; k++) g.cone(1.3 - k * 0.27, 1.1, 8, { at: [0, 0.9 + k * 0.72, 0], color: 0x2f7a52, top: 0x4a9a6a, grad: 0.3 });
      const lights = [0xff3a4a, 0xffd23a, 0x5ab8ff, 0xffffff, 0x7aff7a];
      for (let k = 0; k < 26; k++) {
        const y = 0.7 + (k / 26) * 2.8, rr = 1.15 * (1 - (y - 0.4) / 3.6) + 0.06, a = k * 2.4;
        g.sphere(0.08, 6, 5, { at: [Math.sin(a) * rr, y, Math.cos(a) * rr], color: lights[k % lights.length], emit: 2.6, jitter: 0 });
      }
      g.octa(0.28, { at: [0, 3.95, 0], scale: [1, 1.3, 0.5], color: 0xffd23a, emit: 2.6 });
      for (const [x, z, c] of [[0.8, 0.6, 0xd8302a], [-0.7, 0.7, 0x2a9a4a], [0.2, -0.9, 0x3a6ad8]]) {
        g.box(0.42, 0.34, 0.42, { at: [x, 0.17, z], rot: [0, x, 0], color: c });
        g.box(0.44, 0.36, 0.08, { at: [x, 0.17, z], rot: [0, x, 0], color: 0xffd23a, emit: 0.3 });
      }
      break;
    }
    case 'gift': {
      const c = GIFT_COLORS[giftN++ % GIFT_COLORS.length]; // each pile a different colour
      g.box(0.6, 0.5, 0.6, { at: [0, 0.25, 0], color: c, grad: 0.2 });
      g.box(0.62, 0.52, 0.1, { at: [0, 0.25, 0], color: 0xffd23a, emit: 0.3 });
      g.box(0.1, 0.52, 0.62, { at: [0, 0.25, 0], color: 0xffd23a, emit: 0.3 });
      for (const s of [-1, 1]) g.torus(0.1, 0.035, 5, 10, { at: [s * 0.09, 0.56, 0], rot: [0, 0, s * 0.6], color: 0xffd23a, emit: 0.3 });
      g.box(0.4, 0.3, 0.4, { at: [0.5, 0.15, 0.3], rot: [0, 0.6, 0], color: 0xffffff });
      g.box(0.42, 0.32, 0.07, { at: [0.5, 0.15, 0.3], rot: [0, 0.6, 0], color: 0xd8302a });
      break;
    }
    case 'cane':
      for (let k = 0; k < 6; k++) g.cyl(0.07, 0.07, 0.2, 8, { at: [0, 0.1 + k * 0.2, 0], color: k % 2 ? 0xffffff : 0xe8303a });
      g.add(new THREE.TorusGeometry(0.18, 0.07, 6, 12, PI), { at: [0.18, 1.2, 0], color: 0xe8303a });
      break;
    case 'lamp':
      g.cyl(0.05, 0.07, 1.6, 6, { at: [0, 0.8, 0], color: 0x2a2a34 });
      g.box(0.26, 0.3, 0.26, { at: [0, 1.75, 0], color: 0x2a2a34 });
      g.box(0.2, 0.24, 0.2, { at: [0, 1.75, 0], color: 0xffd88a, emit: 3 });
      g.torus(0.16, 0.05, 5, 10, { at: [0, 1.3, 0.06], color: 0x2f7a52 });
      g.sphere(0.05, 5, 4, { at: [0, 1.15, 0.12], color: 0xd8302a, emit: 1 });
      break;
    case 'tent':
      g.add(new THREE.CylinderGeometry(0.01, 1.2, 1.5, 6, 1), { at: [0, 0.75, 0], color: 0xd8c8a8, grad: 0.35 });
      g.box(0.04, 0.6, 0.04, { at: [0, 1.7, 0], color: WOOD });
      g.box(0.02, 0.25, 0.4, { at: [0, 1.85, 0.2], color: 0xd2452f });
      break;
    case 'banner':
      g.box(0.08, 2.4, 0.08, { at: [0, 1.2, 0], color: WOOD });
      g.box(0.04, 1.0, 0.6, { at: [0, 1.75, 0.32], color: 0x2f5fbf, grad: 0.25 });
      g.octa(0.1, { at: [0, 2.5, 0], color: GOLD, emit: 0.8 });
      break;
    case 'pyramid':
      g.add(new THREE.ConeGeometry(2.4, 2.6, 4, 1), { at: [0, 1.3, 0], rot: [0, PI / 4, 0], color: 0xe2c48a, grad: 0.4 });
      g.box(0.5, 0.7, 0.1, { at: [0, 0.35, 1.6], color: 0x3a2a1a });
      break;
    case 'lighthouse':
      g.cyl(0.7, 0.95, 3.6, 10, { at: [0, 1.8, 0], color: 0xf4f0e8, grad: 0.3 });
      for (let k = 0; k < 3; k++) g.cyl(0.75 - k * 0.05, 0.8 - k * 0.05, 0.4, 10, { at: [0, 0.8 + k * 1.1, 0], color: 0xd2452f });
      g.cyl(0.55, 0.55, 0.6, 8, { at: [0, 3.9, 0], color: 0xfff2b0, emit: 2.2 });
      g.cone(0.7, 0.6, 8, { at: [0, 4.5, 0], color: 0x2a2a2a });
      break;
    case 'mesa':
      g.add(jitterVerts(new THREE.CylinderGeometry(1.5, 2.1, 2.2, 7, 1), 0.15, 21), { at: [0, 1.1, 0], color: theme.cliff[0], top: theme.grass[0], topPow: 6, grad: 0.4 });
      break;
    case 'spire':
      g.cone(0.7, 3.2, 6, { at: [0, 1.6, 0], color: 0x2a2224, top: 0x3a2f30 });
      g.box(0.05, 2.0, 0.05, { at: [0, 1.3, 0.42], rot: [0.12, 0, 0], color: 0xff5a1a, emit: 2.4 });
      break;
    case 'brazier':
      g.cyl(0.3, 0.2, 0.6, 8, { at: [0, 0.3, 0], color: 0x3a3436 });
      g.cyl(0.42, 0.3, 0.2, 8, { at: [0, 0.7, 0], color: 0x4a4446 });
      g.cone(0.3, 0.5, 6, { at: [0, 1.0, 0], color: 0xffa030, emit: 2.6 });
      break;
    case 'crystal':
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3, r = k ? 0.6 : 0, hh = 2.6 - k * 0.35;
        g.octa(0.4, { at: [Math.cos(a) * r, hh * 0.5, Math.sin(a) * r], scale: [0.7, hh * 1.3, 0.7], rot: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], color: theme.leaf[k % 4], emit: 1.1 });
      }
      break;
    default:
      g.box(1, 1, 1, { at: [0, 0.5, 0], color: 0x888888 });
  }
  return g.build();
}
function glowPair(g, x, y, z, c) { for (const s of [-1, 1]) g.sphere(0.06, 6, 5, { at: [s * x, y, z], color: c, emit: 2 }); }

// ---------------------------------------------------------------- projectiles & pickups (forward = +Z)
export function projectileGeo(kind) {
  const g = new GeoBuilder();
  switch (kind) {
    case 'arrow':
      g.box(0.03, 0.03, 0.6, { color: 0xd8b07a });
      g.cone(0.05, 0.14, 4, { at: [0, 0, 0.36], rot: [PI / 2, 0, 0], color: 0xdfe6ee, emit: 0.5 });
      g.box(0.12, 0.01, 0.12, { at: [0, 0, -0.26], color: 0xffffff, emit: 0.5 });
      break;
    case 'bolt':
      g.cyl(0.04, 0.04, 1.0, 5, { rot: [PI / 2, 0, 0], color: 0x8a5a32 });
      g.cone(0.09, 0.26, 5, { at: [0, 0, 0.6], rot: [PI / 2, 0, 0], color: GOLD, emit: 1.2 });
      g.box(0.22, 0.01, 0.2, { at: [0, 0, -0.42], color: 0xff5a3c, emit: 0.4 });
      break;
    case 'shell':
      g.sphere(0.17, 10, 8, { color: 0x2a2a30 });
      g.sphere(0.06, 6, 5, { at: [0, 0.14, 0], color: 0xff9a3a, emit: 3 });
      break;
    case 'frost':
      g.octa(0.18, { scale: [0.8, 0.8, 1.6], color: 0xaaf0ff, emit: 1.6 });
      g.octa(0.1, { scale: [0.8, 0.8, 1.6], color: 0xffffff, emit: 3 });
      break;
    case 'wrench':
      g.box(0.06, 0.04, 0.42, { color: 0xaab2bc });
      g.torus(0.08, 0.035, 4, 8, { at: [0, 0, 0.24], rot: [PI / 2, 0, 0], color: 0xaab2bc });
      g.box(0.05, 0.05, 0.14, { at: [0, 0, -0.18], color: 0xd2452f });
      break;
    case 'bomb':
      g.sphere(0.22, 12, 10, { color: 0x26262c, top: 0x50505c });
      g.box(0.1, 0.08, 0.1, { at: [0, 0.22, 0], color: 0x8a7a5a });
      g.sphere(0.07, 6, 5, { at: [0, 0.32, 0], color: 0xffb020, emit: 4, jitter: 0 });
      break;
    case 'fireball':
      g.ico(0.34, 1, { color: 0xff5a20, emit: 3.2 });
      g.ico(0.2, 1, { color: 0xffe08a, emit: 5 });
      break;
  }
  return g.build();
}

// loot chest dropped by elites (normal / hard); faces +Z
export function chestGeo() {
  const g = new GeoBuilder();
  const wood = 0x9a5a2a, band = GOLD;
  g.box(0.9, 0.5, 0.6, { at: [0, 0.25, 0], color: wood, grad: 0.35 });
  g.cyl(0.3, 0.3, 0.9, 10, { at: [0, 0.5, 0], rot: [0, 0, PI / 2], color: 0xb06a32, open: false });
  for (const x of [-0.33, 0.33]) {
    g.box(0.1, 0.52, 0.64, { at: [x, 0.25, 0], color: band, emit: 0.35 });
    g.cyl(0.32, 0.32, 0.1, 10, { at: [x, 0.5, 0], rot: [0, 0, PI / 2], color: band, emit: 0.35 });
  }
  g.box(0.16, 0.2, 0.06, { at: [0, 0.45, 0.31], color: band, emit: 0.8 });
  g.box(0.06, 0.08, 0.03, { at: [0, 0.42, 0.35], color: 0x3a2410 });
  g.box(0.86, 0.04, 0.56, { at: [0, 0.505, 0], color: 0xffe9a0, emit: 2.5 });
  return g.build();
}

export function coinGeo() {
  const g = new GeoBuilder();
  g.cyl(0.2, 0.2, 0.06, 14, { rot: [PI / 2, 0, 0], color: 0xffc21a, emit: 0.18, jitter: 0 });
  g.cyl(0.13, 0.13, 0.075, 14, { rot: [PI / 2, 0, 0], color: 0xffe066, emit: 0.3, jitter: 0 });
  g.box(0.05, 0.11, 0.082, { color: 0xe8a40a, emit: 0.2, jitter: 0 });
  return g.build();
}

export function shieldBubbleGeo() { return new THREE.IcosahedronGeometry(0.75, 2); }
export { col };
// ---------------------------------------------------------------- item shop (sim.js shop): stall faces +Z
export function stallGeo() {
  const g = new GeoBuilder();
  const cloth = [0xe8473a, 0xfff2d8];
  g.box(1.9, 0.62, 0.8, { at: [0, 0.31, 0.1], color: WOOD, grad: 0.35 });
  g.box(2.0, 0.08, 0.9, { at: [0, 0.66, 0.1], color: 0xc58a4a });
  for (const x of [-0.88, 0.88]) g.box(0.1, 1.75, 0.1, { at: [x, 0.88, -0.32], color: WOOD_D });
  // striped awning sloping toward the front
  for (let k = 0; k < 6; k++) g.box(0.34, 0.06, 1.05, { at: [-0.85 + k * 0.34, 1.72, 0.05], rot: [0.35, 0, 0], color: cloth[k % 2], grad: 0.2 });
  for (let k = 0; k < 6; k++) g.cone(0.17, 0.2, 3, { at: [-0.85 + k * 0.34, 1.47, 0.58], rot: [PI, 0, 0], color: cloth[k % 2] });
  // goods on the counter: a coin pile and a potion
  for (let k = 0; k < 4; k++) g.cyl(0.13, 0.13, 0.04, 10, { at: [-0.55 + (k % 2) * 0.06, 0.73 + k * 0.045, 0.15], color: GOLD, emit: 0.3 });
  g.sphere(0.13, 8, 6, { at: [0.5, 0.83, 0.15], color: 0x6ad8ff, emit: 0.6 });
  g.cyl(0.04, 0.05, 0.12, 6, { at: [0.5, 0.99, 0.15], color: 0xd8c8a8 });
  // sign: a gold coin on a board
  g.box(0.75, 0.42, 0.05, { at: [0, 1.95, 0.34], rot: [0.35, 0, 0], color: 0x6a4424 });
  g.cyl(0.15, 0.15, 0.04, 14, { at: [0, 1.96, 0.38], rot: [PI / 2 + 0.35, 0, 0], color: GOLD, emit: 0.7 });
  return g.build();
}
// what each item looks like floating over its circle (and the dynamite left on the road)
export function itemGeo(id) {
  const g = new GeoBuilder();
  if (id === 'freeze') {
    g.octa(0.3, { at: [0, 0, 0], scale: [0.7, 1.4, 0.7], color: 0x9ff0ff, emit: 0.8 });
    for (const s of [-1, 1]) g.octa(0.15, { at: [s * 0.26, -0.12, 0], scale: [0.7, 1.4, 0.7], rot: [0, 0, s * 0.5], color: 0xc8f8ff, emit: 0.6 });
  } else if (id === 'meteor') {
    g.dodeca(0.28, { color: 0x6a3a2a });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; g.sphere(0.09, 6, 5, { at: [Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.12], color: 0xff7a2a, emit: 2.2 }); }
  } else if (id === 'rage') {
    g.cyl(0.26, 0.26, 0.32, 12, { color: 0xd8452f, grad: 0.3 });
    for (const y of [-0.15, 0.15]) g.cyl(0.28, 0.28, 0.05, 12, { at: [0, y, 0], color: GOLD, emit: 0.3 });
    g.cyl(0.25, 0.25, 0.02, 12, { at: [0, 0.17, 0], color: 0xfff2d8 });
    for (const s of [-1, 1]) g.cyl(0.025, 0.025, 0.42, 5, { at: [s * 0.12, 0.33, 0], rot: [0, 0, s * 0.5], color: WOOD });
  } else if (id === 'repair') {
    for (const s of [-1, 1]) g.sphere(0.17, 10, 8, { at: [s * 0.13, 0.08, 0], color: 0xff4d5e, emit: 0.5 });
    g.cone(0.3, 0.36, 4, { at: [0, -0.18, 0], rot: [PI, PI / 4, 0], scale: [1, 1, 0.55], color: 0xff4d5e, emit: 0.5 });
  } else if (id === 'dynamite') {
    for (const [x, z] of [[-0.11, 0], [0.11, 0], [0, 0.1]]) g.cyl(0.08, 0.08, 0.42, 8, { at: [x, 0, z], color: 0xd8302a, grad: 0.3 });
    g.box(0.36, 0.06, 0.26, { at: [0, 0.05, 0.03], color: 0x3a2a1a });
    g.cyl(0.015, 0.015, 0.2, 4, { at: [0, 0.3, 0], rot: [0, 0, 0.4], color: 0x3a2a1a });
    g.sphere(0.04, 5, 4, { at: [0.05, 0.39, 0], color: 0xffd23a, emit: 3 });
  }
  return g.build();
}
// refresh circle: two curved arrows
export function refreshGeo() {
  const g = new GeoBuilder();
  for (const s of [0, PI]) {
    g.add(new THREE.TorusGeometry(0.24, 0.05, 6, 14, PI * 0.75), { rot: [0, 0, s], color: GOLD, emit: 0.9 });
    g.cone(0.11, 0.18, 6, { at: [Math.cos(s) * 0.24 * -1, Math.sin(s) * -0.24 + (s ? 0.06 : -0.06), 0], rot: [0, 0, s + PI], color: GOLD, emit: 0.9 });
  }
  return g.build();
}
