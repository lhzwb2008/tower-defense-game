// Procedural creature meshes. Enemies are single merged geometries with animation part ids:
// 1/2 legs, 3/4 arms, 5/6 wings, 7 tail, 8 head nod, 9 jiggle. Models face +Z.
import * as THREE from 'three';
import { GeoBuilder } from '../geo.js';
import { vcMat } from '../materials.js';
import { FOE_BUILD, FOE_PARAMS, FOE_SCALE } from './foes.js';

const PI = Math.PI;

function eyes(g, x, y, z, r, o = {}) {
  const part = o.part ?? 0, pivot = o.pivot;
  for (const s of [-1, 1]) {
    g.sphere(r, 8, 6, { at: [s * x, y, z], color: o.white ?? 0xffffff, part, pivot, emit: o.whiteEmit ?? 0.08, jitter: 0 });
    g.sphere(r * 0.52, 6, 5, { at: [s * x, y + r * 0.05, z + r * 0.62], color: o.pupil ?? 0x111111, part, pivot, emit: o.pupilEmit ?? 0, jitter: 0 });
  }
}
function glowEyes(g, x, y, z, r, color, o = {}) {
  for (const s of [-1, 1]) g.sphere(r, 6, 5, { at: [s * x, y, z], color, emit: o.emit ?? 1.2, part: o.part ?? 0, pivot: o.pivot, jitter: 0 });
}

export const CREATURE_PARAMS = {
  slime: { leg: 0, arm: 0, jig: 1, bob: 0.05, step: 5.5 },
  goblin: { leg: 0.7, arm: 0.6, bob: 0.06, step: 7 },
  beetle: { leg: 0.8, arm: 0, bob: 0.02, step: 14 },
  wolf: { leg: 0.75, arm: 0, tail: 0.5, bob: 0.07, step: 6 },
  knight: { leg: 0.55, arm: 0.35, bob: 0.05, step: 6, metal: 0.55, rough: 0.45 },
  bat: { wing: 0.9, bob: 0.12, step: 4, flap: true },
  shaman: { leg: 0.3, arm: 0.3, bob: 0.05, step: 6 },
  warden: { leg: 0.5, arm: 0.3, bob: 0.04, step: 6, metal: 0.3, rough: 0.5 },
  splitter: { jig: 1, bob: 0.04, step: 4 },
  ogre: { leg: 0.5, arm: 0.45, bob: 0.1, step: 3.6 },
  golem: { leg: 0.4, arm: 0.35, bob: 0.08, step: 2.6, rough: 0.9 },
  dragon: { wing: 0.6, tail: 0.35, bob: 0.25, step: 1.2, flap: true },
  bomber: { leg: 0.75, arm: 0.5, bob: 0.07, step: 7.5 },
  ...FOE_PARAMS,
};

const BUILD = {
  slime(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    g.sphere(0.36, 14, 10, { ...P, at: [0, 0.27, 0], scale: [1, 0.78, 1], color: 0x5fd35a, top: 0x9cf07a, grad: 0.35 });
    g.sphere(0.07, 8, 6, { ...P, at: [-0.13, 0.43, 0.12], color: 0xffffff, emit: 0.4, jitter: 0 });
    eyes(g, 0.12, 0.34, 0.26, 0.075, P);
  },
  goblin(g) {
    const skin = 0x84c95a;
    for (const s of [-1, 1]) g.box(0.11, 0.3, 0.13, { at: [s * 0.09, 0.15, 0], color: 0x4a3324, part: s < 0 ? 1 : 2, pivot: [s * 0.09, 0.3, 0] });
    g.cyl(0.16, 0.22, 0.36, 8, { at: [0, 0.47, 0], color: 0x9a5d2c, grad: 0.3 });
    g.cyl(0.225, 0.225, 0.06, 8, { at: [0, 0.33, 0], color: 0x3a281a });
    const H = { part: 8, pivot: [0, 0.66, 0] };
    g.sphere(0.21, 10, 8, { ...H, at: [0, 0.83, 0.01], color: skin, grad: 0.2 });
    for (const s of [-1, 1]) g.cone(0.07, 0.26, 5, { ...H, at: [s * 0.24, 0.87, -0.02], rot: [0, 0, -s * PI / 2.2], color: skin });
    g.cone(0.045, 0.12, 5, { ...H, at: [0, 0.8, 0.22], rot: [PI / 2, 0, 0], color: 0x6aa847 });
    glowEyes(g, 0.075, 0.87, 0.18, 0.04, 0xffe14a, { ...H, emit: 0.9 });
    for (const s of [-1, 1]) g.box(0.09, 0.3, 0.09, { at: [s * 0.25, 0.48, 0], color: skin, part: s < 0 ? 3 : 4, pivot: [s * 0.25, 0.62, 0] });
    g.cyl(0.05, 0.09, 0.5, 6, { at: [0.27, 0.44, 0.2], rot: [PI / 2.6, 0, 0], color: 0x6b4423, part: 4, pivot: [0.25, 0.62, 0] });
  },
  beetle(g) {
    g.sphere(0.17, 10, 8, { at: [0, 0.16, -0.02], scale: [1, 0.62, 1.3], color: 0xc2352b, top: 0xe8574a, grad: 0.3 });
    g.box(0.02, 0.06, 0.4, { at: [0, 0.26, -0.02], color: 0x1a1010 });
    g.sphere(0.1, 8, 6, { at: [0, 0.14, 0.2], color: 0x1d1a1c });
    glowEyes(g, 0.05, 0.17, 0.28, 0.025, 0xffcc33, { emit: 1.4 });
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const z = -0.12 + k * 0.12, part = (k + (s > 0 ? 1 : 0)) % 2 ? 1 : 2;
      g.box(0.2, 0.03, 0.03, { at: [s * 0.2, 0.08, z], rot: [0, 0, s * 0.5], color: 0x1d1a1c, part, pivot: [s * 0.1, 0.12, z] });
    }
  },
  wolf(g) {
    const fur = 0x8f949e, dark = 0x5b5f68;
    g.capsule(0.17, 0.42, { at: [0, 0.47, -0.02], rot: [PI / 2, 0, 0], color: fur, top: 0xb4b8c0, grad: 0.35 });
    const H = { part: 8, pivot: [0, 0.55, 0.3] };
    g.box(0.26, 0.24, 0.3, { ...H, at: [0, 0.62, 0.42], color: fur });
    g.box(0.15, 0.12, 0.2, { ...H, at: [0, 0.56, 0.62], color: 0xb4b8c0 });
    g.sphere(0.04, 6, 5, { ...H, at: [0, 0.6, 0.72], color: 0x111111 });
    for (const s of [-1, 1]) g.cone(0.06, 0.16, 4, { ...H, at: [s * 0.09, 0.8, 0.38], color: dark });
    glowEyes(g, 0.08, 0.67, 0.56, 0.032, 0xffd23a, { ...H, emit: 1.1 });
    const legs = [[-0.12, 0.28, 1], [0.12, 0.28, 2], [-0.12, -0.3, 2], [0.12, -0.3, 1]];
    for (const [x, z, part] of legs) g.box(0.09, 0.36, 0.09, { at: [x, 0.2, z], color: dark, part, pivot: [x, 0.38, z] });
    g.cone(0.07, 0.38, 5, { at: [0, 0.55, -0.48], rot: [-PI / 2.4, 0, 0], color: fur, part: 7, pivot: [0, 0.52, -0.32] });
  },
  knight(g) {
    const steel = 0xc3cad6, darkSteel = 0x6f7886;
    for (const s of [-1, 1]) g.box(0.13, 0.34, 0.15, { at: [s * 0.1, 0.17, 0], color: darkSteel, part: s < 0 ? 1 : 2, pivot: [s * 0.1, 0.34, 0] });
    g.box(0.44, 0.44, 0.3, { at: [0, 0.6, 0], color: steel, grad: 0.3 });
    g.box(0.46, 0.08, 0.32, { at: [0, 0.4, 0], color: 0x4a3a2a });
    g.cyl(0.17, 0.19, 0.26, 8, { at: [0, 0.97, 0], color: steel });
    g.cone(0.18, 0.12, 8, { at: [0, 1.16, 0], color: steel });
    g.box(0.24, 0.035, 0.03, { at: [0, 0.98, 0.18], color: 0x111111 });
    glowEyes(g, 0.05, 0.98, 0.19, 0.022, 0xff5533, { emit: 1.6 });
    g.box(0.05, 0.2, 0.28, { at: [0, 1.28, -0.02], color: 0xd23b3b });
    g.box(0.36, 0.44, 0.06, { at: [-0.29, 0.62, 0.16], color: 0x2f5fbf, part: 3, pivot: [-0.27, 0.8, 0] });
    g.box(0.12, 0.2, 0.065, { at: [-0.29, 0.66, 0.17], color: 0xffcc33, emit: 0.25, part: 3, pivot: [-0.27, 0.8, 0] });
    g.box(0.1, 0.32, 0.1, { at: [0.28, 0.58, 0], color: steel, part: 4, pivot: [0.28, 0.78, 0] });
    g.box(0.05, 0.55, 0.05, { at: [0.3, 0.55, 0.22], rot: [PI / 2.3, 0, 0], color: 0xe6ebf2, part: 4, pivot: [0.28, 0.78, 0] });
  },
  bat(g) {
    g.sphere(0.17, 10, 8, { at: [0, 0, 0], scale: [1, 1, 1.1], color: 0x6b4a92, top: 0x8e6ab8 });
    for (const s of [-1, 1]) g.cone(0.05, 0.14, 4, { at: [s * 0.08, 0.17, 0.03], color: 0x4a3270 });
    glowEyes(g, 0.065, 0.04, 0.15, 0.03, 0xff3344, { emit: 1.8 });
    for (const s of [-1, 1]) {
      const pts = s < 0 ? [[0, 0], [-0.62, 0.18], [-0.75, -0.05], [-0.5, -0.12], [-0.3, -0.05], [-0.12, -0.12]]
        : [[0, 0], [0.62, 0.18], [0.75, -0.05], [0.5, -0.12], [0.3, -0.05], [0.12, -0.12]];
      g.shape(pts, 0.03, { at: [s * 0.1, 0.02, 0.02], rot: [PI / 2, 0, 0], color: 0x3f2a5e, part: s < 0 ? 5 : 6, pivot: [s * 0.1, 0.02, 0], flat: true });
    }
  },
  shaman(g) {
    g.cone(0.3, 0.8, 8, { at: [0, 0.4, 0], color: 0x2f6b4a, grad: 0.45 });
    g.cyl(0.31, 0.31, 0.05, 8, { at: [0, 0.07, 0], color: 0xcaa24a, emit: 0.1 });
    const H = { part: 8, pivot: [0, 0.75, 0] };
    g.sphere(0.16, 10, 8, { ...H, at: [0, 0.86, 0.02], color: 0x2a2420 });
    g.cone(0.21, 0.42, 8, { ...H, at: [0, 1.0, -0.03], color: 0x2f6b4a });
    glowEyes(g, 0.06, 0.87, 0.15, 0.03, 0x7dff8a, { ...H, emit: 1.8 });
    g.box(0.08, 0.3, 0.08, { at: [0.25, 0.55, 0.05], color: 0x2f6b4a, part: 4, pivot: [0.24, 0.7, 0] });
    g.cyl(0.025, 0.03, 1.1, 5, { at: [0.3, 0.65, 0.12], color: 0x6b4423, part: 4, pivot: [0.24, 0.7, 0] });
    g.ico(0.09, 0, { at: [0.3, 1.24, 0.12], color: 0x6dff7a, emit: 2.2, part: 4, pivot: [0.24, 0.7, 0] });
  },
  warden(g) {
    const robe = 0x3557c8;
    for (const s of [-1, 1]) g.box(0.12, 0.3, 0.13, { at: [s * 0.1, 0.15, 0], color: 0x24356e, part: s < 0 ? 1 : 2, pivot: [s * 0.1, 0.3, 0] });
    g.cone(0.32, 0.5, 8, { at: [0, 0.4, 0], color: robe, grad: 0.3 });
    g.box(0.4, 0.38, 0.28, { at: [0, 0.72, 0], color: 0x4a6ee0 });
    g.box(0.42, 0.06, 0.3, { at: [0, 0.56, 0], color: 0xffcc33, emit: 0.2 });
    g.sphere(0.15, 10, 8, { at: [0, 1.04, 0], color: 0xe9c9a0 });
    g.cyl(0.17, 0.18, 0.14, 8, { at: [0, 1.14, 0], color: 0xffcc33, emit: 0.15 });
    g.cone(0.09, 0.22, 4, { at: [0, 1.3, 0], color: 0x7ae0ff, emit: 1.6 });
    glowEyes(g, 0.055, 1.05, 0.13, 0.026, 0x7ae0ff, { emit: 1.6 });
    for (const s of [-1, 1]) g.box(0.1, 0.3, 0.1, { at: [s * 0.26, 0.66, 0], color: robe, part: s < 0 ? 3 : 4, pivot: [s * 0.26, 0.82, 0] });
  },
  splitter(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    g.sphere(0.5, 14, 10, { ...P, at: [0, 0.4, 0], scale: [1, 0.82, 1], color: 0x9b5de5, top: 0xc792ff, grad: 0.35 });
    for (const [x, y, z, r] of [[0.32, 0.55, -0.15, 0.2], [-0.3, 0.6, -0.2, 0.18], [0.05, 0.75, -0.28, 0.16]]) g.sphere(r, 8, 6, { ...P, at: [x, y, z], color: 0x7d42c9 });
    g.sphere(0.08, 8, 6, { ...P, at: [-0.18, 0.66, 0.2], color: 0xffffff, emit: 0.4, jitter: 0 });
    eyes(g, 0.17, 0.5, 0.38, 0.085, P);
    g.sphere(0.06, 6, 5, { ...P, at: [0, 0.62, 0.42], color: 0xffffff, jitter: 0 });
    g.sphere(0.032, 6, 5, { ...P, at: [0, 0.62, 0.47], color: 0x111111, jitter: 0 });
  },
  ogre(g) {
    const skin = 0x8fa05c;
    for (const s of [-1, 1]) g.box(0.24, 0.6, 0.26, { at: [s * 0.22, 0.3, 0], color: 0x6f7d45, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.6, 0] });
    g.sphere(0.5, 12, 10, { at: [0, 0.98, 0.04], scale: [1, 0.95, 0.85], color: skin, top: 0xa6b86c, grad: 0.3 });
    g.cyl(0.5, 0.42, 0.3, 8, { at: [0, 0.6, 0], color: 0x6b4423 });
    const H = { part: 8, pivot: [0, 1.4, 0] };
    g.sphere(0.25, 10, 8, { ...H, at: [0, 1.58, 0.12], color: skin });
    for (const s of [-1, 1]) g.cone(0.04, 0.14, 4, { ...H, at: [s * 0.1, 1.5, 0.34], color: 0xfff6dc });
    glowEyes(g, 0.09, 1.64, 0.32, 0.035, 0xffe14a, { ...H, emit: 1.2 });
    for (const s of [-1, 1]) g.box(0.2, 0.62, 0.22, { at: [s * 0.6, 1.0, 0], color: skin, part: s < 0 ? 3 : 4, pivot: [s * 0.55, 1.3, 0] });
    g.cyl(0.09, 0.2, 1.1, 7, { at: [0.64, 0.9, 0.42], rot: [PI / 2.3, 0, 0], color: 0x7a5232, part: 4, pivot: [0.55, 1.3, 0] });
    for (let k = 0; k < 4; k++) g.cone(0.05, 0.12, 4, { at: [0.64 + (k % 2 ? 0.1 : -0.1), 0.85 + k * 0.08, 0.78 + k * 0.05], rot: [PI / 2, 0, 0], color: 0xcfcfcf, part: 4, pivot: [0.55, 1.3, 0] });
  },
  bomber(g) {
    const skin = 0x9fbf4a, coat = 0x7a2a2a;
    for (const s of [-1, 1]) g.box(0.11, 0.3, 0.13, { at: [s * 0.09, 0.15, 0], color: 0x2a2224, part: s < 0 ? 1 : 2, pivot: [s * 0.09, 0.3, 0] });
    g.cyl(0.17, 0.22, 0.36, 8, { at: [0, 0.47, 0], color: coat, grad: 0.3 });
    g.box(0.36, 0.05, 0.3, { at: [0, 0.4, 0], color: 0x3a2a1a });
    for (const s of [-1, 1]) g.box(0.05, 0.36, 0.05, { at: [s * 0.1, 0.5, 0.17], rot: [0.15, 0, 0], color: 0x4a3324 });
    // the bomb on its back, with a lit fuse
    g.sphere(0.24, 12, 10, { at: [0, 0.62, -0.3], color: 0x26262c, top: 0x4a4a56 });
    g.box(0.1, 0.08, 0.1, { at: [0, 0.88, -0.3], color: 0x8a7a5a });
    g.cyl(0.015, 0.015, 0.16, 4, { at: [0.03, 0.97, -0.3], rot: [0, 0, -0.4], color: 0xd8c8a0 });
    g.sphere(0.05, 6, 5, { at: [0.07, 1.06, -0.3], color: 0xffb020, emit: 3.2, jitter: 0 });
    g.box(0.06, 0.12, 0.02, { at: [0, 0.66, -0.06], color: 0xffd23a, emit: 0.6 });
    const H = { part: 8, pivot: [0, 0.66, 0] };
    g.sphere(0.2, 10, 8, { ...H, at: [0, 0.82, 0.02], color: skin, grad: 0.2 });
    for (const s of [-1, 1]) g.cone(0.065, 0.24, 5, { ...H, at: [s * 0.23, 0.86, -0.02], rot: [0, 0, -s * PI / 2.2], color: skin });
    g.cyl(0.21, 0.21, 0.07, 10, { ...H, at: [0, 0.9, 0.01], color: 0x3a2a1a });
    for (const s of [-1, 1]) g.cyl(0.06, 0.06, 0.05, 8, { ...H, at: [s * 0.075, 0.88, 0.19], rot: [PI / 2, 0, 0], color: 0xffa040, emit: 1.2 });
    g.cone(0.04, 0.1, 5, { ...H, at: [0, 0.78, 0.22], rot: [PI / 2, 0, 0], color: 0x7d9a3a });
    for (const s of [-1, 1]) g.box(0.085, 0.28, 0.085, { at: [s * 0.25, 0.5, 0], color: skin, part: s < 0 ? 3 : 4, pivot: [s * 0.25, 0.62, 0] });
    g.sphere(0.09, 8, 6, { at: [0.27, 0.34, 0.12], color: 0x26262c, part: 4, pivot: [0.25, 0.62, 0] });
    g.sphere(0.03, 5, 4, { at: [0.29, 0.43, 0.12], color: 0xffb020, emit: 2.6, part: 4, pivot: [0.25, 0.62, 0], jitter: 0 });
  },
  golem(g) {
    const stone = 0x8c8478, moss = 0x5f8a3a;
    for (const s of [-1, 1]) {
      g.box(0.5, 1.0, 0.55, { at: [s * 0.45, 0.5, 0], color: 0x6f685e, part: s < 0 ? 1 : 2, pivot: [s * 0.45, 1.0, 0] });
      g.box(0.6, 0.25, 0.7, { at: [s * 0.45, 0.12, 0.05], color: 0x5e584f, part: s < 0 ? 1 : 2, pivot: [s * 0.45, 1.0, 0] });
    }
    g.dodeca(0.9, { at: [0, 1.75, 0], scale: [1.15, 1, 0.9], color: stone, top: 0x9c9488, grad: 0.35 });
    g.dodeca(0.55, { at: [0, 2.55, 0.05], color: moss, scale: [1.3, 0.55, 1.1] });
    g.box(0.15, 0.6, 0.06, { at: [0, 1.8, 0.82], color: 0xff8a2a, emit: 2.2 });
    g.box(0.5, 0.12, 0.06, { at: [0, 1.95, 0.8], color: 0xff8a2a, emit: 2.2 });
    const H = { part: 8, pivot: [0, 2.6, 0] };
    g.dodeca(0.42, { ...H, at: [0, 2.9, 0.25], color: stone });
    glowEyes(g, 0.16, 2.95, 0.6, 0.08, 0xffa030, { ...H, emit: 2.4 });
    for (const s of [-1, 1]) {
      const A = { part: s < 0 ? 3 : 4, pivot: [s * 1.05, 2.2, 0] };
      g.dodeca(0.38, { ...A, at: [s * 1.15, 2.15, 0], color: moss });
      g.box(0.45, 1.1, 0.45, { ...A, at: [s * 1.2, 1.5, 0.05], color: stone });
      g.dodeca(0.42, { ...A, at: [s * 1.22, 0.85, 0.1], color: 0x6f685e });
      g.box(0.08, 0.5, 0.05, { ...A, at: [s * 1.2, 1.5, 0.29], color: 0xff8a2a, emit: 2.0 });
    }
  },
  dragon(g) {
    const hide = 0x3a2458, belly = 0x7a3a8a;
    g.capsule(0.55, 1.6, { at: [0, 0, 0], rot: [PI / 2, 0, 0], color: hide, top: 0x56357e, grad: 0.4 });
    g.capsule(0.4, 1.2, { at: [0, -0.22, 0.1], rot: [PI / 2, 0, 0], color: belly });
    for (let k = 0; k < 4; k++) g.box(0.5, 0.06, 0.12, { at: [0, -0.6, -0.5 + k * 0.38], color: 0xff4ad8, emit: 1.8 });
    const H = { part: 8, pivot: [0, 0.2, 1.1] };
    g.capsule(0.28, 0.6, { ...H, at: [0, 0.35, 1.35], rot: [PI / 2.6, 0, 0], color: hide });
    g.box(0.55, 0.4, 0.75, { ...H, at: [0, 0.6, 1.95], color: hide });
    g.box(0.4, 0.2, 0.4, { ...H, at: [0, 0.45, 2.35], color: 0x2a1840 });
    for (const s of [-1, 1]) g.cone(0.08, 0.55, 5, { ...H, at: [s * 0.2, 0.95, 1.75], rot: [-0.7, 0, s * 0.3], color: 0xe8d8ff });
    glowEyes(g, 0.2, 0.72, 2.25, 0.07, 0xff4ad8, { ...H, emit: 2.6 });
    for (let k = 0; k < 5; k++) g.cone(0.1, 0.3, 4, { at: [0, 0.55, 0.9 - k * 0.45], rot: [-0.4, 0, 0], color: 0xe8d8ff });
    g.cone(0.32, 2.4, 6, { at: [0, 0.05, -2.2], rot: [-PI / 2, 0, 0], color: hide, part: 7, pivot: [0, 0, -1.1] });
    for (const s of [-1, 1]) {
      const pts = [[0, 0], [s * 1.6, 0.9], [s * 3.0, 0.4], [s * 2.6, -0.2], [s * 1.9, -0.05], [s * 1.5, -0.6], [s * 0.9, -0.3], [s * 0.4, -0.7]];
      g.shape(pts, 0.05, { at: [s * 0.4, 0.3, 0.3], rot: [PI / 2, 0, 0], color: 0x2a1840, part: s < 0 ? 5 : 6, pivot: [s * 0.4, 0.3, 0.3] });
      g.box(0.08, 0.08, 1.7, { at: [s * 1.3, 0.34, 0.0], rot: [0, s * 1.25, 0], color: hide, part: s < 0 ? 5 : 6, pivot: [s * 0.4, 0.3, 0.3] });
    }
    for (const s of [-1, 1]) g.box(0.2, 0.5, 0.2, { at: [s * 0.4, -0.65, 0.5], color: hide, part: 1, pivot: [s * 0.4, -0.4, 0.5] });
  },
};

export const ENEMY_SCALE = { slime: 1.3, goblin: 1.25, beetle: 1.45, wolf: 1.25, knight: 1.2, bat: 1.35, shaman: 1.2, warden: 1.2, splitter: 1.2, ogre: 1.1, golem: 1, dragon: 1.1, bomber: 1.3, ...FOE_SCALE };
Object.assign(BUILD, FOE_BUILD);

export function buildCreatureGeo(type) {
  const g = new GeoBuilder();
  BUILD[type](g);
  const geo = g.build();
  if (!geo.attributes.aPart) {
    const n = geo.attributes.position.count;
    geo.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute('aPivot', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  }
  return geo;
}

// ---------------------------------------------------------------- builder hero
function limb(builder, mat) {
  const m = new THREE.Mesh(builder.build(), mat);
  m.castShadow = true;
  return m;
}

export function buildHero() {
  const mat = vcMat({ rough: 0.65, flat: false });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = 0xf2c49b, overall = 0x2f6fd6, shirt = 0xff8a3a, boot = 0x5a3a24, hat = 0xffc21a;

  const torso = new GeoBuilder();
  torso.cyl(0.2, 0.24, 0.42, 10, { at: [0, 0.62, 0], color: overall, grad: 0.25 });
  torso.box(0.3, 0.2, 0.05, { at: [0, 0.72, 0.2], color: overall });
  torso.box(0.06, 0.06, 0.02, { at: [-0.09, 0.8, 0.23], color: 0xffd34a, emit: 0.3 });
  torso.box(0.06, 0.06, 0.02, { at: [0.09, 0.8, 0.23], color: 0xffd34a, emit: 0.3 });
  torso.cyl(0.215, 0.215, 0.1, 10, { at: [0, 0.86, 0], color: shirt });
  torso.cyl(0.25, 0.25, 0.06, 10, { at: [0, 0.45, 0], color: 0x6b4423 });
  torso.box(0.1, 0.08, 0.05, { at: [0, 0.45, 0.24], color: 0xffd34a, emit: 0.3 });
  torso.box(0.28, 0.32, 0.16, { at: [0, 0.66, -0.22], color: 0x8a5a32 });
  torso.box(0.05, 0.45, 0.05, { at: [0.1, 0.85, -0.3], rot: [0.2, 0, 0], color: 0x9a9a9a, });
  torso.box(0.2, 0.06, 0.04, { at: [0.1, 1.06, -0.34], color: 0x9a9a9a });
  body.add(limb(torso, mat));

  const head = new THREE.Group();
  head.position.set(0, 0.92, 0);
  const hg = new GeoBuilder();
  hg.sphere(0.22, 14, 12, { at: [0, 0.2, 0], color: skin });
  hg.sphere(0.06, 8, 6, { at: [0, 0.17, 0.22], color: 0xf0a882 });
  hg.sphere(0.2, 10, 8, { at: [0, 0.06, 0.08], scale: [1, 0.7, 0.9], color: 0xd9742a });
  for (const s of [-1, 1]) {
    hg.sphere(0.035, 6, 5, { at: [s * 0.08, 0.24, 0.2], color: 0x1a1a1a, jitter: 0 });
    hg.sphere(0.012, 4, 3, { at: [s * 0.08 + 0.01, 0.255, 0.23], color: 0xffffff, emit: 0.5, jitter: 0 });
  }
  hg.sphere(0.25, 14, 8, { at: [0, 0.29, 0], scale: [1, 0.75, 1.02], color: hat, top: 0xffe07a });
  hg.cyl(0.3, 0.3, 0.035, 14, { at: [0, 0.29, 0.03], color: hat });
  hg.box(0.06, 0.07, 0.24, { at: [0, 0.42, 0], color: 0xffd34a });
  hg.cyl(0.05, 0.05, 0.04, 8, { at: [0, 0.37, 0.24], rot: [PI / 2, 0, 0], color: 0xfff6c0, emit: 2.5 });
  head.add(limb(hg, mat));
  body.add(head);

  const mkArm = (s) => {
    const a = new THREE.Group();
    a.position.set(s * 0.27, 0.84, 0);
    const ag = new GeoBuilder();
    ag.capsule(0.07, 0.22, { at: [0, -0.15, 0], color: shirt });
    ag.sphere(0.075, 8, 6, { at: [0, -0.33, 0], color: skin });
    if (s > 0) {
      ag.cyl(0.03, 0.035, 0.5, 6, { at: [0, -0.34, 0.2], rot: [PI / 2, 0, 0], color: 0x8a5a32 });
      ag.box(0.14, 0.14, 0.26, { at: [0, -0.34, 0.47], color: 0x7d8590, top: 0xb8c0cc });
    }
    a.add(limb(ag, mat));
    return a;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  body.add(armL, armR);

  const mkLeg = (s) => {
    const l = new THREE.Group();
    l.position.set(s * 0.1, 0.42, 0);
    const lg = new GeoBuilder();
    lg.cyl(0.075, 0.08, 0.3, 8, { at: [0, -0.16, 0], color: overall });
    lg.box(0.14, 0.1, 0.22, { at: [0, -0.36, 0.03], color: boot });
    l.add(limb(lg, mat));
    return l;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  body.add(legL, legR);
  return { root, body, head, armL, armR, legL, legR, mat };
}
