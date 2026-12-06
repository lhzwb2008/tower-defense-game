// Models of each level's own enemies, mini bosses and bosses, and of the Christmas challenge (defs.js).
// Same conventions as creatures.js: merged geometry facing +Z, animation part ids 1/2 legs, 3/4 arms,
// 5/6 wings, 7 tail, 8 head nod, 9 jiggle.
const PI = Math.PI;

function eyes(g, x, y, z, r, o = {}) {
  for (const s of [-1, 1]) {
    g.sphere(r, 8, 6, { at: [s * x, y, z], color: o.white ?? 0xffffff, part: o.part ?? 0, pivot: o.pivot, emit: 0.08, jitter: 0 });
    g.sphere(r * 0.52, 6, 5, { at: [s * x, y + r * 0.05, z + r * 0.62], color: o.pupil ?? 0x111111, part: o.part ?? 0, pivot: o.pivot, jitter: 0 });
  }
}
function glow(g, x, y, z, r, color, o = {}) {
  for (const s of [-1, 1]) g.sphere(r, 6, 5, { at: [s * x, y, z], color, emit: o.emit ?? 1.6, part: o.part ?? 0, pivot: o.pivot, jitter: 0 });
}
// two legs (parts 1 / 2) under a body
function legs(g, x, h, w, color, d = w) {
  for (const s of [-1, 1]) g.box(w, h, d, { at: [s * x, h / 2, 0], color, part: s < 0 ? 1 : 2, pivot: [s * x, h, 0] });
}
// two arms (parts 3 / 4) hanging from shoulders at (±x, y)
function arms(g, x, y, len, w, color) {
  for (const s of [-1, 1]) g.box(w, len, w, { at: [s * x, y - len / 2, 0], color, part: s < 0 ? 3 : 4, pivot: [s * x, y, 0] });
}
function wings(g, span, y, color, o = {}) {
  for (const s of [-1, 1]) {
    const pts = [[0, 0], [s * span * 0.6, span * 0.22], [s * span, 0.02], [s * span * 0.75, -span * 0.12], [s * span * 0.4, -span * 0.08], [s * 0.1, -span * 0.12]];
    g.shape(pts, 0.03, { at: [s * (o.x ?? 0.1), y, o.z ?? 0], rot: [PI / 2, 0, 0], color, part: s < 0 ? 5 : 6, pivot: [s * (o.x ?? 0.1), y, 0], flat: true });
  }
}
function crown(g, y, r, H = {}) {
  g.cyl(r, r * 0.92, 0.12, 8, { ...H, at: [0, y, 0], color: 0xffc93a, emit: 0.5 });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; g.cone(0.05, 0.14, 4, { ...H, at: [Math.sin(a) * r * 0.9, y + 0.12, Math.cos(a) * r * 0.9], color: 0xffd84a, emit: 0.6 }); }
  g.sphere(0.04, 6, 5, { ...H, at: [0, y + 0.02, r], color: 0xff3a5a, emit: 1.5 });
}

export const FOE_PARAMS = {
  hopper: { leg: 0.9, arm: 0, bob: 0.2, step: 5 },
  mole: { leg: 0.7, arm: 0.5, bob: 0.03, step: 9 },
  crow: { wing: 0.9, bob: 0.1, step: 4, flap: true },
  yeti: { leg: 0.6, arm: 0.5, bob: 0.08, step: 5 },
  sprite: { leg: 0.4, arm: 0.5, bob: 0.14, step: 5 },
  mummy: { leg: 0.4, arm: 0.15, bob: 0.04, step: 5 },
  hawk: { wing: 0.8, bob: 0.12, step: 3, flap: true },
  boulder: { leg: 0.7, arm: 0.3, bob: 0.05, step: 6, rough: 0.9 },
  wraith: { arm: 0.3, bob: 0.12, step: 2 },
  toad: { leg: 0.5, jig: 1, bob: 0.06, step: 6 },
  snake: { tail: 0.6, jig: 1, bob: 0.02, step: 8 },
  imp: { arm: 0.5, jig: 1, bob: 0.1, step: 4 },
  assassin: { leg: 0.7, arm: 0.6, bob: 0.05, step: 8 },
  skeleton: { leg: 0.6, arm: 0.4, bob: 0.05, step: 7 },
  slimeQueen: { jig: 1, bob: 0.05, step: 4 },
  goblinChief: { leg: 0.6, arm: 0.5, bob: 0.06, step: 4.5 },
  beetleQueen: { leg: 0.7, bob: 0.02, step: 8, metal: 0.25 },
  scarecrow: { arm: 0.2, bob: 0.16, step: 3, jig: 0.5 },
  alphaWolf: { leg: 0.75, tail: 0.5, bob: 0.07, step: 4.5 },
  frostGiant: { leg: 0.45, arm: 0.35, bob: 0.07, step: 2.8 },
  general: { leg: 0.5, arm: 0.3, bob: 0.05, step: 5, metal: 0.55, rough: 0.45 },
  ram: { leg: 0, arm: 0, bob: 0.03, step: 3, metal: 0.4, rough: 0.6 },
  sorcerer: { leg: 0.3, arm: 0.4, bob: 0.06, step: 5 },
  harpy: { wing: 0.85, bob: 0.14, step: 3, flap: true },
  eagle: { wing: 0.6, tail: 0.3, bob: 0.2, step: 2, flap: true, flapRate: 3.4 },
  twoHead: { leg: 0.5, arm: 0.45, bob: 0.1, step: 3.4 },
  twin: { leg: 0.5, arm: 0.45, bob: 0.09, step: 3.6 },
  bigToad: { leg: 0.5, jig: 1, bob: 0.06, step: 4 },
  hydra: { leg: 0.4, tail: 0.4, jig: 0.6, bob: 0.06, step: 3 },
  lavaGiant: { leg: 0.4, arm: 0.35, bob: 0.08, step: 2.8, rough: 0.9 },
  lavaLord: { leg: 0.45, arm: 0.4, bob: 0.07, step: 2.8 },
  deathKnight: { leg: 0.5, arm: 0.3, bob: 0.05, step: 5, metal: 0.6, rough: 0.4 },
  // Christmas challenge
  gingerbread: { leg: 0.8, arm: 0.6, bob: 0.1, step: 8 },
  elf: { leg: 0.8, arm: 0.6, bob: 0.08, step: 8 },
  snowfoe: { arm: 0.3, jig: 0.6, bob: 0.04, step: 4 },
  snowball: { jig: 1, bob: 0.06, step: 8 },
  reindeer: { leg: 0.7, tail: 0.3, bob: 0.15, step: 3, flap: true, flapRate: 5 },
  gift: { leg: 0.7, jig: 0.6, bob: 0.1, step: 7 },
  nutcracker: { leg: 0.5, arm: 0.35, bob: 0.05, step: 5, metal: 0.2 },
  krampus: { leg: 0.5, arm: 0.45, tail: 0.4, bob: 0.08, step: 3.2 },
};
export const FOE_SCALE = {
  hopper: 1.3, mole: 1.3, crow: 1.3, yeti: 1.2, sprite: 1.25, mummy: 1.2, hawk: 1.35, boulder: 1.2, wraith: 1.2, toad: 1.3,
  snake: 1.3, imp: 1.2, assassin: 1.2, skeleton: 1.2,
  slimeQueen: 1.6, goblinChief: 1.6, beetleQueen: 1.7, scarecrow: 1.5, alphaWolf: 1.7, frostGiant: 1.5, general: 1.5, ram: 1.4,
  sorcerer: 1.5, harpy: 1.6, eagle: 1.8, twoHead: 1.35, twin: 1.4, bigToad: 1.6, hydra: 1.5, lavaGiant: 1.4, lavaLord: 1.4, deathKnight: 1.5,
  gingerbread: 1.25, elf: 1.25, snowfoe: 1.2, snowball: 1.3, reindeer: 1.35, gift: 1.3, nutcracker: 1.5, krampus: 1.5,
};

export const FOE_BUILD = {
  // ---------------------------------------------------------------- level enemies
  hopper(g) {
    const fur = 0xf3ebe0;
    for (const s of [-1, 1]) g.box(0.12, 0.2, 0.26, { at: [s * 0.13, 0.1, -0.05], color: 0xe2d6c6, part: s < 0 ? 1 : 2, pivot: [s * 0.13, 0.2, -0.05] });
    g.sphere(0.26, 12, 10, { at: [0, 0.33, -0.04], scale: [1, 0.95, 1.15], color: fur, grad: 0.25 });
    g.sphere(0.2, 12, 10, { at: [0, 0.58, 0.16], color: fur });
    for (const s of [-1, 1]) {
      g.box(0.07, 0.36, 0.04, { at: [s * 0.08, 0.92, 0.1], rot: [-0.15, 0, s * 0.18], color: fur });
      g.box(0.04, 0.28, 0.02, { at: [s * 0.08, 0.92, 0.125], rot: [-0.15, 0, s * 0.18], color: 0xff9aa8 });
    }
    eyes(g, 0.09, 0.62, 0.32, 0.05, { pupil: 0x3a1a2a });
    g.sphere(0.035, 6, 5, { at: [0, 0.55, 0.36], color: 0xff7a9a });
    g.sphere(0.09, 8, 6, { at: [0, 0.32, -0.32], color: 0xffffff });
  },
  mole(g) {
    legs(g, 0.12, 0.12, 0.1, 0x3a2418);
    g.sphere(0.28, 12, 10, { at: [0, 0.3, 0], scale: [1, 0.85, 1.25], color: 0x6a4a36, top: 0x8a6448, grad: 0.3 });
    g.sphere(0.07, 8, 6, { at: [0, 0.3, 0.38], color: 0xff8aa0, emit: 0.2 });
    eyes(g, 0.09, 0.4, 0.3, 0.035);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.cone(0.025, 0.12, 4, { at: [s * (0.2 + k * 0.03), 0.18, 0.28], rot: [PI / 2, 0, 0], color: 0xf0e0c0, part: s < 0 ? 3 : 4, pivot: [s * 0.2, 0.3, 0.2] });
    g.cyl(0.2, 0.22, 0.08, 10, { at: [0, 0.52, 0.02], color: 0xffc93a });
    g.sphere(0.17, 10, 6, { at: [0, 0.55, 0.02], scale: [1, 0.6, 1], color: 0xffd84a });
  },
  crow(g) {
    g.sphere(0.16, 10, 8, { at: [0, 0, 0], scale: [0.9, 0.9, 1.3], color: 0x1f2028, top: 0x3a3c4a });
    g.sphere(0.11, 8, 6, { at: [0, 0.08, 0.18], color: 0x24252e });
    g.cone(0.04, 0.14, 5, { at: [0, 0.06, 0.32], rot: [PI / 2, 0, 0], color: 0xffc23a });
    glow(g, 0.05, 0.12, 0.25, 0.022, 0xff3a3a, { emit: 2 });
    g.cone(0.08, 0.2, 4, { at: [0, 0.02, -0.26], rot: [-PI / 2, 0, 0], scale: [1.4, 1, 0.4], color: 0x1f2028 });
    wings(g, 0.48, 0.03, 0x15161c);
  },
  yeti(g) {
    const fur = 0xeef4fb;
    legs(g, 0.13, 0.22, 0.14, 0xcfdbe8);
    g.ico(0.36, 1, { at: [0, 0.56, 0], scale: [1, 1.05, 0.9], color: fur, top: 0xffffff, grad: 0.25 });
    g.sphere(0.2, 10, 8, { at: [0, 0.66, 0.22], scale: [1, 0.9, 0.6], color: 0x8fb0d8 });
    eyes(g, 0.08, 0.72, 0.32, 0.05, { pupil: 0x1a2a4a });
    g.box(0.12, 0.03, 0.02, { at: [0, 0.6, 0.34], color: 0x2a3a5a });
    for (const s of [-1, 1]) g.cone(0.05, 0.14, 5, { at: [s * 0.18, 0.92, 0.05], rot: [0, 0, -s * 0.5], color: 0xcfe0f0 });
    arms(g, 0.36, 0.7, 0.4, 0.14, fur);
  },
  sprite(g) {
    const leaf = 0xe8642a;
    legs(g, 0.06, 0.2, 0.04, 0x6a3a1a);
    const pts = [[0, 0.5], [0.12, 0.3], [0.3, 0.38], [0.22, 0.15], [0.38, 0.05], [0.18, -0.02], [0.2, -0.2], [0, -0.1], [-0.2, -0.2], [-0.18, -0.02], [-0.38, 0.05], [-0.22, 0.15], [-0.3, 0.38], [-0.12, 0.3]];
    g.shape(pts, 0.06, { at: [0, 0.42, -0.03], color: leaf, emit: 0.15 });
    g.shape(pts.map(([x, y]) => [x * 0.7, y * 0.7]), 0.07, { at: [0, 0.46, -0.025], color: 0xffa040, emit: 0.3 });
    glow(g, 0.07, 0.62, 0.05, 0.035, 0xfff0a0, { emit: 2.2 });
    arms(g, 0.2, 0.5, 0.2, 0.03, 0x6a3a1a);
    g.cyl(0.015, 0.015, 0.16, 4, { at: [0, 0.97, -0.02], color: 0x6a3a1a });
  },
  mummy(g) {
    const wrap = 0xd8cba8, dark = 0xb0a280;
    legs(g, 0.09, 0.34, 0.12, dark);
    g.cyl(0.19, 0.17, 0.5, 9, { at: [0, 0.6, 0], color: wrap, grad: 0.3 });
    for (let k = 0; k < 5; k++) g.cyl(0.2, 0.2, 0.03, 9, { at: [0, 0.4 + k * 0.1, 0], rot: [0.2 * (k % 2 ? 1 : -1), 0, 0.15], color: dark });
    g.sphere(0.16, 10, 8, { at: [0, 0.98, 0], color: wrap });
    g.box(0.3, 0.04, 0.05, { at: [0, 1.02, 0.12], rot: [0, 0, 0.2], color: dark });
    glow(g, 0.06, 0.98, 0.14, 0.03, 0x6aff7a, { emit: 2.4 });
    for (const s of [-1, 1]) g.box(0.08, 0.08, 0.42, { at: [s * 0.24, 0.78, 0.2], color: wrap, part: s < 0 ? 3 : 4, pivot: [s * 0.24, 0.8, 0] });
  },
  hawk(g) {
    g.sphere(0.18, 10, 8, { at: [0, 0, 0], scale: [0.9, 0.85, 1.4], color: 0x5a6a8a, top: 0x8a9ac0 });
    g.sphere(0.12, 8, 6, { at: [0, 0.08, 0.24], color: 0xe8eef8 });
    g.cone(0.05, 0.14, 4, { at: [0, 0.03, 0.38], rot: [PI / 2 + 0.4, 0, 0], color: 0xffc23a });
    glow(g, 0.06, 0.12, 0.31, 0.025, 0xfff04a, { emit: 2 });
    for (const s of [-1, 1]) g.box(0.25, 0.02, 0.04, { at: [s * 0.35, 0.05, 0.02], color: 0x7ae0ff, emit: 2, part: s < 0 ? 5 : 6, pivot: [s * 0.1, 0.03, 0] });
    g.cone(0.1, 0.24, 4, { at: [0, 0, -0.34], rot: [-PI / 2, 0, 0], scale: [1.4, 1, 0.3], color: 0x46557a });
    wings(g, 0.62, 0.03, 0x46557a);
  },
  boulder(g) {
    legs(g, 0.16, 0.18, 0.13, 0x5a3a2a);
    g.dodeca(0.4, { at: [0, 0.55, 0], color: 0x9a6a4a, top: 0xb88a66, grad: 0.35 });
    for (const [x, y, z, r] of [[0.25, 0.7, 0.2, 0.15], [-0.28, 0.45, 0.15, 0.13], [0.05, 0.9, -0.15, 0.14]]) g.dodeca(r, { at: [x, y, z], color: 0x7a4a34 });
    for (const [x, y, rz] of [[0.12, 0.52, 0.6], [-0.1, 0.7, -0.4]]) g.box(0.03, 0.22, 0.03, { at: [x, y, 0.36], rot: [0, 0, rz], color: 0xff8a2a, emit: 2 });
    glow(g, 0.12, 0.62, 0.36, 0.04, 0xffb030, { emit: 2.2 });
    arms(g, 0.42, 0.62, 0.26, 0.13, 0x7a4a34);
  },
  wraith(g) {
    g.cone(0.34, 1.0, 9, { at: [0, 0.5, 0], color: 0xb8c4d0, top: 0xe8f0f8, grad: 0.6, emit: 0.35 });
    g.sphere(0.2, 10, 8, { at: [0, 0.96, 0.04], color: 0xd8e0ea, emit: 0.4 });
    g.sphere(0.17, 10, 8, { at: [0, 0.94, 0.1], scale: [1, 1, 0.8], color: 0x1a2230 });
    glow(g, 0.07, 0.96, 0.24, 0.035, 0x8af0ff, { emit: 3 });
    for (const s of [-1, 1]) g.cone(0.07, 0.42, 5, { at: [s * 0.3, 0.62, 0.08], rot: [0.5, 0, s * 0.7], color: 0xc8d2dc, emit: 0.3, part: s < 0 ? 3 : 4, pivot: [s * 0.22, 0.78, 0] });
  },
  toad(g) {
    const skin = 0x5aa84a;
    for (const s of [-1, 1]) g.box(0.16, 0.12, 0.3, { at: [s * 0.22, 0.08, -0.08], color: 0x3a7a34, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.12, -0.08] });
    g.sphere(0.3, 12, 10, { ...{ part: 9, pivot: [0, 0, 0] }, at: [0, 0.26, 0], scale: [1.1, 0.7, 1], color: skin, top: 0x7ac85a, grad: 0.3 });
    for (const [x, z] of [[0.12, -0.1], [-0.15, 0.05], [0.02, -0.22], [0.2, 0.08]]) g.sphere(0.05, 6, 5, { at: [x, 0.44, z], color: 0xb05ae0, emit: 0.6 });
    eyes(g, 0.15, 0.45, 0.18, 0.08, { white: 0xfff070, pupil: 0x111111 });
    g.box(0.3, 0.02, 0.02, { at: [0, 0.22, 0.3], color: 0x2a5a24 });
  },
  snake(g) {
    const sk = 0x4aa86a;
    for (let k = 0; k < 5; k++) g.sphere(0.12 - k * 0.012, 8, 6, { at: [Math.sin(k * 1.3) * 0.08, 0.1, -k * 0.16], color: k % 2 ? 0x3a8a54 : sk, part: k > 2 ? 7 : 0, pivot: [0, 0.1, -0.3] });
    g.sphere(0.14, 10, 8, { at: [0, 0.16, 0.16], scale: [1, 0.8, 1.2], color: sk });
    glow(g, 0.06, 0.22, 0.27, 0.028, 0xffe04a, { emit: 2 });
    for (const s of [-1, 1]) g.cone(0.015, 0.06, 4, { at: [s * 0.04, 0.09, 0.3], rot: [PI, 0, 0], color: 0xffffff });
  },
  imp(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    g.sphere(0.24, 12, 10, { ...P, at: [0, 0.55, 0], color: 0xffa020, emit: 1.6 });
    for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; g.cone(0.1, 0.42, 5, { ...P, at: [Math.sin(a) * 0.14, 0.82, Math.cos(a) * 0.14], rot: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], color: k % 2 ? 0xff5a1a : 0xffd03a, emit: 2.2 }); }
    g.cone(0.18, 0.5, 6, { ...P, at: [0, 0.28, 0], rot: [PI, 0, 0], color: 0xff6a1a, emit: 1.8 });
    glow(g, 0.08, 0.6, 0.2, 0.04, 0xffffff, { emit: 3, ...P });
    for (const s of [-1, 1]) g.cone(0.06, 0.3, 5, { at: [s * 0.3, 0.55, 0.05], rot: [0, 0, s * 1.2], color: 0xff7a2a, emit: 1.8, part: s < 0 ? 3 : 4, pivot: [s * 0.2, 0.6, 0] });
  },
  assassin(g) {
    const cloth = 0x2a1f3a;
    legs(g, 0.08, 0.32, 0.1, 0x1a1424);
    g.cone(0.24, 0.6, 8, { at: [0, 0.55, 0], color: cloth, top: 0x3e2e56, grad: 0.4 });
    g.sphere(0.15, 10, 8, { at: [0, 0.92, 0], color: 0x1a1424 });
    g.cone(0.18, 0.32, 8, { at: [0, 1.04, -0.04], rot: [-0.25, 0, 0], color: cloth });
    glow(g, 0.05, 0.93, 0.14, 0.025, 0xc06aff, { emit: 3 });
    g.box(0.3, 0.06, 0.03, { at: [0, 0.86, 0.13], color: 0x5a2a7a });
    for (const s of [-1, 1]) {
      g.box(0.07, 0.3, 0.07, { at: [s * 0.22, 0.62, 0], color: cloth, part: s < 0 ? 3 : 4, pivot: [s * 0.22, 0.76, 0] });
      g.box(0.03, 0.03, 0.34, { at: [s * 0.24, 0.48, 0.14], color: 0xc8d0e0, emit: 0.4, part: s < 0 ? 3 : 4, pivot: [s * 0.22, 0.76, 0] });
    }
  },
  skeleton(g) {
    const bone = 0xeee8d8;
    legs(g, 0.08, 0.36, 0.05, bone);
    g.box(0.24, 0.04, 0.12, { at: [0, 0.38, 0], color: bone });
    g.cyl(0.025, 0.025, 0.3, 5, { at: [0, 0.55, -0.02], color: bone });
    for (let k = 0; k < 4; k++) g.box(0.28 - k * 0.03, 0.03, 0.16, { at: [0, 0.58 + k * 0.07, 0], color: bone });
    g.sphere(0.15, 10, 8, { at: [0, 0.98, 0], color: bone });
    g.box(0.16, 0.08, 0.1, { at: [0, 0.86, 0.06], color: bone });
    for (const s of [-1, 1]) g.sphere(0.045, 6, 5, { at: [s * 0.06, 1.0, 0.12], color: 0x111111 });
    glow(g, 0.06, 1.0, 0.14, 0.02, 0x9a6aff, { emit: 3 });
    arms(g, 0.18, 0.78, 0.34, 0.04, bone);
    g.box(0.03, 0.4, 0.03, { at: [0.2, 0.42, 0.14], rot: [PI / 2.4, 0, 0], color: 0x8a8a90, part: 4, pivot: [0.18, 0.78, 0] });
  },
  // ---------------------------------------------------------------- mini bosses and bosses
  slimeQueen(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    g.sphere(0.6, 16, 12, { ...P, at: [0, 0.46, 0], scale: [1, 0.8, 1], color: 0xd85ad0, top: 0xff9af0, grad: 0.35 });
    for (const [x, z] of [[0.35, -0.3], [-0.4, -0.2]]) g.sphere(0.16, 8, 6, { ...P, at: [x, 0.3, z], color: 0xb84ab0 });
    g.sphere(0.1, 8, 6, { ...P, at: [-0.22, 0.78, 0.28], color: 0xffffff, emit: 0.4, jitter: 0 });
    eyes(g, 0.2, 0.6, 0.48, 0.1, P);
    g.box(0.2, 0.04, 0.02, { ...P, at: [0, 0.4, 0.56], color: 0x6a1a5a });
    crown(g, 0.98, 0.26, P);
  },
  goblinChief(g) {
    const skin = 0x6aa848;
    legs(g, 0.15, 0.4, 0.17, 0x3a2818);
    g.cyl(0.3, 0.38, 0.6, 9, { at: [0, 0.68, 0], color: 0x8a4a24, grad: 0.3 });
    g.cyl(0.42, 0.42, 0.12, 9, { at: [0, 0.42, 0], color: 0x2a1a10 });
    g.cone(0.5, 0.7, 9, { at: [0, 0.75, -0.08], color: 0x6a5a48, top: 0x9a8a70, open: true });
    const H = { part: 8, pivot: [0, 1.0, 0] };
    g.sphere(0.32, 12, 10, { ...H, at: [0, 1.25, 0.02], color: skin, grad: 0.2 });
    for (const s of [-1, 1]) g.cone(0.1, 0.38, 5, { ...H, at: [s * 0.36, 1.3, -0.02], rot: [0, 0, -s * PI / 2.2], color: skin });
    glow(g, 0.12, 1.3, 0.27, 0.055, 0xff5a2a, { ...H, emit: 2 });
    for (const s of [-1, 1]) g.cone(0.035, 0.12, 4, { ...H, at: [s * 0.1, 1.1, 0.29], color: 0xfff6dc });
    for (let k = 0; k < 5; k++) { const a = -0.8 + k * 0.4; g.cone(0.05, 0.26, 4, { ...H, at: [Math.sin(a) * 0.26, 1.58, Math.cos(a) * 0.12], color: 0xf0e8d0 }); }
    arms(g, 0.42, 0.95, 0.45, 0.14, skin);
    g.cyl(0.07, 0.15, 0.8, 7, { at: [0.45, 0.6, 0.25], rot: [PI / 2.5, 0, 0], color: 0x6b4423, part: 4, pivot: [0.42, 0.95, 0] });
    g.cone(0.08, 0.3, 6, { at: [-0.45, 0.6, 0.12], rot: [PI / 2, 0, 0.3], color: 0xe8d8b0, part: 3, pivot: [-0.42, 0.95, 0] });
  },
  beetleQueen(g) {
    g.sphere(0.38, 12, 10, { at: [0, 0.32, -0.1], scale: [1, 0.6, 1.4], color: 0x2a6a4a, top: 0x3a9a6a, grad: 0.3 });
    for (let k = 0; k < 3; k++) g.box(0.5 - k * 0.1, 0.02, 0.05, { at: [0, 0.54 - k * 0.02, -0.25 + k * 0.22], color: 0xffc93a, emit: 0.6 });
    g.box(0.03, 0.08, 0.9, { at: [0, 0.54, -0.08], color: 0x0a1a10 });
    g.sphere(0.2, 10, 8, { at: [0, 0.3, 0.42], color: 0x1d2a22 });
    for (const s of [-1, 1]) g.cone(0.04, 0.3, 4, { at: [s * 0.1, 0.32, 0.66], rot: [PI / 2, 0, s * 0.4], color: 0x1d2a22 });
    glow(g, 0.1, 0.36, 0.56, 0.045, 0xffcc33, { emit: 2 });
    crown(g, 0.52, 0.12);
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const z = -0.3 + k * 0.26, part = (k + (s > 0 ? 1 : 0)) % 2 ? 1 : 2;
      g.box(0.42, 0.05, 0.05, { at: [s * 0.42, 0.16, z], rot: [0, 0, s * 0.5], color: 0x1d2a22, part, pivot: [s * 0.2, 0.24, z] });
    }
  },
  scarecrow(g) {
    g.cyl(0.04, 0.05, 1.0, 5, { at: [0, 0.5, 0], color: 0x6a4a2a });
    g.cyl(0.26, 0.3, 0.55, 8, { at: [0, 1.05, 0], color: 0x5a7a3a, grad: 0.3 });
    for (let k = 0; k < 6; k++) g.cone(0.04, 0.22, 3, { at: [Math.sin(k) * 0.22, 0.72, Math.cos(k) * 0.22], rot: [PI, 0, 0], color: 0xe8c860 });
    g.box(0.06, 0.06, 1.2, { at: [0, 1.15, 0], rot: [0, PI / 2, 0], color: 0x6a4a2a });
    for (const s of [-1, 1]) { g.cyl(0.08, 0.13, 0.3, 6, { at: [s * 0.52, 1.12, 0], rot: [0, 0, s * PI / 2], color: 0x5a7a3a, part: s < 0 ? 3 : 4, pivot: [s * 0.25, 1.15, 0] }); for (let k = 0; k < 3; k++) g.cone(0.025, 0.16, 3, { at: [s * (0.68 + k * 0.02), 1.12 - k * 0.04, 0], rot: [0, 0, s * PI / 2], color: 0xe8c860, part: s < 0 ? 3 : 4, pivot: [s * 0.25, 1.15, 0] }); }
    const H = { part: 8, pivot: [0, 1.35, 0] };
    g.sphere(0.24, 10, 8, { ...H, at: [0, 1.52, 0], color: 0xc8a870 });
    glow(g, 0.09, 1.56, 0.2, 0.045, 0xff8a1a, { ...H, emit: 2.6 });
    g.box(0.24, 0.02, 0.02, { ...H, at: [0, 1.43, 0.22], rot: [0, 0, 0.1], color: 0x3a2a1a });
    g.cyl(0.42, 0.44, 0.04, 12, { ...H, at: [0, 1.7, 0], color: 0xd8b85a });
    g.cone(0.22, 0.36, 10, { ...H, at: [0, 1.88, 0], color: 0xc8a84a });
    g.sphere(0.1, 8, 6, { at: [0.5, 1.28, 0], color: 0x1f2028 });
    g.cone(0.025, 0.08, 4, { at: [0.5, 1.28, 0.1], rot: [PI / 2, 0, 0], color: 0xffc23a });
  },
  alphaWolf(g) {
    const fur = 0x4a4e58, mane = 0xe8ecf2;
    g.capsule(0.24, 0.6, { at: [0, 0.6, -0.04], rot: [PI / 2, 0, 0], color: fur, top: 0x6a6e78, grad: 0.35 });
    g.sphere(0.32, 10, 8, { at: [0, 0.72, 0.28], scale: [1, 1, 0.8], color: mane });
    const H = { part: 8, pivot: [0, 0.7, 0.4] };
    g.box(0.34, 0.3, 0.38, { ...H, at: [0, 0.8, 0.58], color: fur });
    g.box(0.2, 0.15, 0.26, { ...H, at: [0, 0.72, 0.84], color: 0x6a6e78 });
    g.sphere(0.05, 6, 5, { ...H, at: [0, 0.77, 0.98], color: 0x111111 });
    for (const s of [-1, 1]) g.cone(0.08, 0.22, 4, { ...H, at: [s * 0.12, 1.04, 0.52], color: 0x2a2e38 });
    glow(g, 0.1, 0.86, 0.77, 0.04, 0xff3a2a, { ...H, emit: 2.4 });
    g.box(0.02, 0.18, 0.02, { ...H, at: [0.1, 0.88, 0.78], rot: [0, 0, 0.4], color: 0xc8c8d0 });
    const L = [[-0.15, 0.36, 1], [0.15, 0.36, 2], [-0.15, -0.36, 2], [0.15, -0.36, 1]];
    for (const [x, z, part] of L) g.box(0.12, 0.46, 0.12, { at: [x, 0.25, z], color: 0x2a2e38, part, pivot: [x, 0.48, z] });
    g.cone(0.1, 0.5, 5, { at: [0, 0.7, -0.6], rot: [-PI / 2.4, 0, 0], color: fur, part: 7, pivot: [0, 0.66, -0.4] });
  },
  frostGiant(g) {
    const skin = 0x8ab8e8, ice = 0xc8f0ff;
    legs(g, 0.2, 0.55, 0.24, 0x5a7ab0);
    g.box(0.8, 0.7, 0.5, { at: [0, 0.95, 0], color: skin, top: 0xb0d8ff, grad: 0.3 });
    g.box(0.84, 0.12, 0.54, { at: [0, 0.62, 0], color: 0x4a5a7a });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.cone(0.07, 0.36, 5, { at: [s * (0.32 + k * 0.08), 1.38, -0.05 + k * 0.06], rot: [0, 0, -s * (0.3 + k * 0.2)], color: ice, emit: 0.8 });
    const H = { part: 8, pivot: [0, 1.3, 0] };
    g.box(0.36, 0.36, 0.34, { ...H, at: [0, 1.52, 0.04], color: skin });
    glow(g, 0.09, 1.58, 0.21, 0.045, 0x9af8ff, { ...H, emit: 3 });
    for (let k = 0; k < 5; k++) g.cone(0.04, 0.28, 4, { ...H, at: [-0.12 + k * 0.06, 1.28, 0.2], rot: [PI, 0, 0], color: ice, emit: 0.6 });
    for (const s of [-1, 1]) {
      const A = { part: s < 0 ? 3 : 4, pivot: [s * 0.5, 1.25, 0] };
      g.box(0.22, 0.7, 0.22, { ...A, at: [s * 0.55, 0.9, 0], color: skin });
      g.octa(0.18, { ...A, at: [s * 0.56, 0.5, 0.04], scale: [1, 1.4, 1], color: ice, emit: 1.2 });
    }
  },
  general(g) {
    const steel = 0x9aa4b4, gold = 0xffc93a;
    legs(g, 0.12, 0.4, 0.15, 0x5a6478);
    g.box(0.52, 0.52, 0.34, { at: [0, 0.72, 0], color: steel, grad: 0.3 });
    g.box(0.56, 0.06, 0.38, { at: [0, 0.98, 0], color: gold, emit: 0.3 });
    for (const s of [-1, 1]) g.sphere(0.15, 8, 6, { at: [s * 0.32, 0.98, 0], scale: [1, 0.7, 1], color: gold, emit: 0.3 });
    g.box(0.5, 0.8, 0.04, { at: [0, 0.6, -0.2], rot: [0.1, 0, 0], color: 0xb8242a });
    g.cyl(0.2, 0.22, 0.3, 8, { at: [0, 1.14, 0], color: steel });
    g.box(0.28, 0.04, 0.03, { at: [0, 1.15, 0.21], color: 0x111111 });
    glow(g, 0.06, 1.15, 0.22, 0.025, 0xff5533, { emit: 2 });
    g.box(0.06, 0.32, 0.36, { at: [0, 1.42, -0.04], color: 0xb8242a });
    arms(g, 0.34, 0.95, 0.36, 0.11, steel);
    g.cyl(0.025, 0.025, 1.6, 5, { at: [0.38, 0.75, 0.1], color: 0x6a4a2a, part: 4, pivot: [0.34, 0.95, 0] });
    g.box(0.04, 0.26, 0.2, { at: [0.38, 1.5, 0.16], color: 0xd8e0ea, emit: 0.3, part: 4, pivot: [0.34, 0.95, 0] });
  },
  ram(g) {
    const wood = 0x8a5a32, iron = 0x5a5e68;
    g.box(0.8, 0.25, 1.3, { at: [0, 0.45, 0], color: wood, grad: 0.3 });
    for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { g.cyl(0.24, 0.24, 0.1, 10, { at: [s * 0.45, 0.25, z], rot: [0, 0, PI / 2], color: 0x6a4424 }); g.cyl(0.08, 0.08, 0.12, 6, { at: [s * 0.45, 0.25, z], rot: [0, 0, PI / 2], color: iron }); }
    for (const z of [-0.5, 0.5]) for (const s of [-1, 1]) g.box(0.08, 0.7, 0.08, { at: [s * 0.32, 0.9, z], color: wood });
    g.box(0.8, 0.08, 1.2, { at: [0, 1.28, 0], rot: [0, 0, 0], color: 0x9a3a2a, grad: 0.2 });
    g.cyl(0.16, 0.16, 1.6, 8, { at: [0, 0.82, 0.15], rot: [PI / 2, 0, 0], color: 0x7a4a2a });
    g.sphere(0.26, 10, 8, { at: [0, 0.82, 0.98], scale: [1, 0.9, 1.1], color: iron, top: 0x8a8e98 });
    for (const s of [-1, 1]) g.torus(0.17, 0.05, 6, 10, { at: [s * 0.22, 0.92, 0.95], rot: [0, PI / 2, 0], color: 0xc8b88a });
    glow(g, 0.1, 0.88, 1.2, 0.035, 0xff4a2a, { emit: 2 });
  },
  sorcerer(g) {
    const robe = 0xd8b070;
    g.cone(0.36, 0.9, 9, { at: [0, 0.45, 0], color: robe, top: 0xe8c890, grad: 0.4 });
    g.box(0.4, 0.06, 0.3, { at: [0, 0.58, 0], color: 0x2a8ad8, emit: 0.3 });
    const H = { part: 8, pivot: [0, 0.9, 0] };
    g.sphere(0.16, 10, 8, { ...H, at: [0, 1.02, 0.02], color: 0x9a6a44 });
    g.sphere(0.21, 10, 8, { ...H, at: [0, 1.16, -0.02], scale: [1, 0.7, 1], color: 0xf0e8d8 });
    g.sphere(0.04, 6, 5, { ...H, at: [0, 1.18, 0.19], color: 0x2a8ad8, emit: 2 });
    glow(g, 0.06, 1.03, 0.15, 0.025, 0xffe07a, { ...H, emit: 2.4 });
    arms(g, 0.3, 0.85, 0.32, 0.09, robe);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * PI * 2; g.ico(0.08, 0, { at: [Math.sin(a) * 0.5, 1.2 + (k % 2) * 0.15, Math.cos(a) * 0.5], color: 0xffd23a, emit: 2.4 }); }
  },
  harpy(g) {
    g.sphere(0.2, 10, 8, { at: [0, 0, 0], scale: [0.9, 1.2, 0.9], color: 0x8a5a9a, top: 0xb88ac8 });
    g.sphere(0.13, 10, 8, { at: [0, 0.3, 0.05], color: 0xe8c0a8 });
    g.cone(0.17, 0.4, 8, { at: [0, 0.32, -0.12], rot: [-0.6, 0, 0], color: 0x3a1a4a });
    glow(g, 0.05, 0.32, 0.17, 0.025, 0xff4ad8, { emit: 2.6 });
    for (const s of [-1, 1]) g.cone(0.03, 0.16, 4, { at: [s * 0.08, -0.32, 0.06], rot: [PI, 0, 0], color: 0xffc23a });
    g.cone(0.12, 0.3, 4, { at: [0, -0.15, -0.25], rot: [-PI / 2.5, 0, 0], scale: [1.4, 1, 0.3], color: 0x6a3a7a });
    wings(g, 0.8, 0.12, 0x6a3a7a, { x: 0.14 });
  },
  eagle(g) {
    g.sphere(0.32, 12, 10, { at: [0, 0, 0], scale: [0.9, 0.85, 1.5], color: 0x3a4a7a, top: 0x5a6aa0 });
    g.sphere(0.22, 10, 8, { at: [0, 0.12, 0.42], color: 0xf0f2f8 });
    g.cone(0.08, 0.24, 4, { at: [0, 0.04, 0.66], rot: [PI / 2 + 0.5, 0, 0], color: 0xffc23a });
    glow(g, 0.1, 0.2, 0.57, 0.04, 0x9af0ff, { emit: 3 });
    for (let k = 0; k < 4; k++) g.box(0.04, 0.03, 0.3, { at: [-0.18 + k * 0.12, 0.25, -0.1], rot: [0, 0, (k % 2 ? 0.5 : -0.5)], color: 0x7ae0ff, emit: 2.4 });
    g.cone(0.18, 0.5, 4, { at: [0, 0, -0.62], rot: [-PI / 2, 0, 0], scale: [1.5, 1, 0.3], color: 0x2a3a6a, part: 7, pivot: [0, 0, -0.4] });
    wings(g, 1.4, 0.05, 0x2a3a6a, { x: 0.2 });
    for (const s of [-1, 1]) g.box(0.5, 0.03, 0.05, { at: [s * 0.85, 0.08, 0.06], color: 0xfff04a, emit: 2.4, part: s < 0 ? 5 : 6, pivot: [s * 0.2, 0.05, 0] });
  },
  twoHead(g) {
    const skin = 0x8a9a5c;
    legs(g, 0.22, 0.6, 0.24, 0x6a7a45);
    g.sphere(0.55, 12, 10, { at: [0, 1.0, 0.04], scale: [1.15, 0.95, 0.85], color: skin, top: 0xa6b86c, grad: 0.3 });
    g.cyl(0.55, 0.46, 0.3, 8, { at: [0, 0.62, 0], color: 0x6b4423 });
    for (const s of [-1, 1]) {
      const H = { part: 8, pivot: [s * 0.25, 1.4, 0] };
      g.sphere(0.24, 10, 8, { ...H, at: [s * 0.3, 1.62, 0.1], color: s < 0 ? skin : 0x9aa86a });
      glow(g, 0.08, 1.67, 0.3, 0.035, s < 0 ? 0xffe14a : 0xff6a3a, { ...H, emit: 1.6 });
      g.cone(0.04, 0.12, 4, { ...H, at: [s * 0.3, 1.5, 0.32], color: 0xfff6dc });
    }
    arms(g, 0.66, 1.3, 0.62, 0.22, skin);
    g.cyl(0.09, 0.22, 1.1, 7, { at: [0.7, 0.85, 0.42], rot: [PI / 2.3, 0, 0], color: 0x7a5232, part: 4, pivot: [0.66, 1.3, 0] });
  },
  twin(g) {
    const skin = 0xb8603a;
    legs(g, 0.2, 0.55, 0.22, 0x6a3a24);
    g.sphere(0.5, 12, 10, { at: [0, 0.98, 0.04], scale: [1.1, 0.95, 0.85], color: skin, top: 0xd8805a, grad: 0.3 });
    g.box(0.9, 0.1, 0.12, { at: [0, 1.15, 0.4], rot: [0, 0, 0.6], color: 0x3a2a1a });
    const H = { part: 8, pivot: [0, 1.36, 0] };
    g.sphere(0.25, 10, 8, { ...H, at: [0, 1.56, 0.12], color: skin });
    g.cone(0.07, 0.32, 5, { ...H, at: [0, 1.88, 0.1], color: 0xf0e0c0 });
    glow(g, 0.09, 1.6, 0.33, 0.04, 0xffd03a, { ...H, emit: 2 });
    for (const s of [-1, 1]) g.cone(0.04, 0.12, 4, { ...H, at: [s * 0.09, 1.46, 0.34], color: 0xfff6dc });
    arms(g, 0.6, 1.28, 0.6, 0.2, skin);
    for (const s of [-1, 1]) g.box(0.32, 0.26, 0.3, { at: [s * 0.62, 0.6, 0.08], color: 0x8a8e98, part: s < 0 ? 3 : 4, pivot: [s * 0.6, 1.28, 0] });
  },
  bigToad(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    for (const s of [-1, 1]) g.box(0.3, 0.2, 0.55, { at: [s * 0.45, 0.12, -0.15], color: 0x3a6a2a, part: s < 0 ? 1 : 2, pivot: [s * 0.45, 0.2, -0.15] });
    g.sphere(0.6, 14, 10, { ...P, at: [0, 0.48, 0], scale: [1.15, 0.72, 1], color: 0x4a8a3a, top: 0x6aa84a, grad: 0.3 });
    for (const [x, z] of [[0.25, -0.2], [-0.3, 0.05], [0.05, -0.42], [0.4, 0.15], [-0.15, -0.3]]) g.sphere(0.09, 6, 5, { ...P, at: [x, 0.82, z], color: 0x8a5ac8, emit: 0.4 });
    eyes(g, 0.3, 0.88, 0.32, 0.15, { white: 0xfff070, ...P });
    g.box(0.6, 0.03, 0.03, { ...P, at: [0, 0.42, 0.62], color: 0x2a4a1a });
    for (let k = 0; k < 6; k++) g.cone(0.05, 0.18, 4, { ...P, at: [-0.25 + k * 0.1, 1.0, -0.1], color: 0x3a7a34 });
  },
  hydra(g) {
    const sk = 0x2f8a6a, belly = 0xc8d88a;
    legs(g, 0.32, 0.3, 0.2, 0x1f6a4a, 0.3);
    g.sphere(0.55, 12, 10, { at: [0, 0.62, -0.1], scale: [1.1, 0.75, 1.2], color: sk, top: 0x3faa82, grad: 0.3 });
    g.sphere(0.4, 10, 8, { at: [0, 0.5, 0.15], scale: [1, 0.6, 1], color: belly });
    const heads = [[-0.42, 0.5], [-0.2, 0.25], [0, 0], [0.2, 0.25], [0.42, 0.5]];
    heads.forEach(([x, tilt], k) => {
      const H = { part: k === 2 ? 8 : 0, pivot: [0, 0.8, 0.2] };
      const top = 1.35 - Math.abs(x) * 0.5;
      g.cyl(0.07, 0.11, 0.7, 6, { ...H, at: [x * 0.8, (0.85 + top) / 2, 0.3], rot: [0.4, 0, -x * 0.9], color: sk });
      g.sphere(0.14, 8, 6, { ...H, at: [x * 1.1, top, 0.46], scale: [1, 0.8, 1.3], color: k % 2 ? 0x3faa82 : sk });
      glow(g, 0.05, top + 0.05, 0.58, 0.022, 0xffe04a, { ...H, emit: 2.2 });
    });
    g.cone(0.22, 0.9, 6, { at: [0, 0.5, -0.9], rot: [-PI / 2.2, 0, 0], color: sk, part: 7, pivot: [0, 0.5, -0.5] });
  },
  lavaGiant(g) {
    const rock = 0x2a2226, lava = 0xff6a1a;
    legs(g, 0.26, 0.6, 0.3, 0x1e181a);
    g.dodeca(0.62, { at: [0, 1.15, 0], scale: [1.15, 1, 0.9], color: rock, top: 0x3a3236, grad: 0.3 });
    for (const [x, y, rz] of [[0.1, 1.1, 0.4], [-0.2, 1.25, -0.6], [0.3, 0.9, 1.2], [-0.05, 1.45, 0.1]]) g.box(0.05, 0.4, 0.04, { at: [x, y, 0.55], rot: [0, 0, rz], color: lava, emit: 2.6 });
    g.cone(0.3, 0.4, 7, { at: [0, 1.78, 0], color: rock });
    g.sphere(0.2, 8, 6, { at: [0, 1.92, 0], color: lava, emit: 3 });
    glow(g, 0.14, 1.4, 0.55, 0.06, 0xffb030, { emit: 3 });
    for (const s of [-1, 1]) {
      const A = { part: s < 0 ? 3 : 4, pivot: [s * 0.7, 1.4, 0] };
      g.dodeca(0.28, { ...A, at: [s * 0.78, 1.35, 0], color: rock });
      g.box(0.3, 0.6, 0.3, { ...A, at: [s * 0.82, 0.9, 0.04], color: rock });
      g.dodeca(0.24, { ...A, at: [s * 0.84, 0.52, 0.08], color: 0x5a2a1a, emit: 0.4 });
    }
  },
  lavaLord(g) {
    const skin = 0x8a1a1a, lava = 0xff8a2a;
    for (const s of [-1, 1]) {
      g.box(0.2, 0.45, 0.24, { at: [s * 0.22, 0.42, -0.05], rot: [0.3, 0, 0], color: 0x5a1010, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.65, 0] });
      g.box(0.22, 0.12, 0.3, { at: [s * 0.22, 0.08, 0.06], color: 0x2a0a0a, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.65, 0] });
    }
    g.box(0.7, 0.75, 0.45, { at: [0, 1.05, 0], color: skin, top: 0xb82a1a, grad: 0.3 });
    for (let k = 0; k < 3; k++) g.box(0.5 - k * 0.1, 0.04, 0.04, { at: [0, 0.82 + k * 0.16, 0.24], color: lava, emit: 2.4 });
    const H = { part: 8, pivot: [0, 1.4, 0] };
    g.box(0.36, 0.34, 0.34, { ...H, at: [0, 1.6, 0.04], color: skin });
    for (const s of [-1, 1]) g.cone(0.08, 0.5, 5, { ...H, at: [s * 0.24, 1.9, 0], rot: [0, 0, -s * 0.6], color: 0x2a1a1a });
    glow(g, 0.09, 1.64, 0.22, 0.045, 0xffe04a, { ...H, emit: 3 });
    crown(g, 1.8, 0.2, H);
    for (const s of [-1, 1]) {
      const pts = [[0, 0], [s * 0.7, 0.5], [s * 1.0, 0.1], [s * 0.7, -0.1], [s * 0.4, -0.3]];
      g.shape(pts, 0.04, { at: [s * 0.25, 1.25, -0.25], rot: [0.3, 0, 0], color: 0x3a0a0a, flat: true });
      const A = { part: s < 0 ? 3 : 4, pivot: [s * 0.45, 1.35, 0] };
      g.box(0.18, 0.6, 0.18, { ...A, at: [s * 0.5, 1.05, 0], color: skin });
    }
    g.sphere(0.18, 8, 6, { at: [0.52, 0.65, 0.12], color: lava, emit: 3, part: 4, pivot: [0.45, 1.35, 0] });
  },
  deathKnight(g) {
    const arm = 0x2a2630, glowC = 0xb06aff;
    legs(g, 0.13, 0.45, 0.16, 0x1a1820);
    g.box(0.56, 0.56, 0.36, { at: [0, 0.78, 0], color: arm, top: 0x4a4458, grad: 0.3 });
    g.box(0.58, 0.05, 0.38, { at: [0, 1.06, 0], color: glowC, emit: 1.4 });
    for (const s of [-1, 1]) g.cone(0.14, 0.3, 5, { at: [s * 0.36, 1.12, 0], rot: [0, 0, -s * 0.8], color: arm });
    g.box(0.6, 0.9, 0.04, { at: [0, 0.6, -0.22], rot: [0.1, 0, 0], color: 0x3a1a5a });
    g.cyl(0.2, 0.22, 0.32, 8, { at: [0, 1.24, 0], color: arm });
    for (const s of [-1, 1]) g.cone(0.05, 0.24, 4, { at: [s * 0.16, 1.48, 0], rot: [0, 0, -s * 0.3], color: arm });
    g.box(0.26, 0.04, 0.03, { at: [0, 1.25, 0.21], color: glowC, emit: 3 });
    arms(g, 0.38, 1.0, 0.4, 0.13, arm);
    g.box(0.06, 1.0, 0.03, { at: [0.42, 0.75, 0.3], rot: [PI / 2.5, 0, 0], color: 0x8a6ac8, emit: 1.2, part: 4, pivot: [0.38, 1.0, 0] });
  },
  // ---------------------------------------------------------------- Christmas challenge
  gingerbread(g) {
    const dough = 0xb86a2a, icing = 0xffffff;
    legs(g, 0.1, 0.28, 0.13, dough, 0.08);
    g.box(0.38, 0.4, 0.1, { at: [0, 0.48, 0], color: dough, grad: 0.2 });
    g.cyl(0.21, 0.21, 0.1, 14, { at: [0, 0.84, 0], rot: [PI / 2, 0, 0], color: dough });
    for (const [y, c] of [[0.58, 0xff3a4a], [0.46, 0x3ac85a], [0.34, 0xffd23a]]) g.sphere(0.035, 6, 5, { at: [0, y, 0.06], color: c, emit: 0.6 });
    for (const s of [-1, 1]) g.sphere(0.03, 6, 5, { at: [s * 0.07, 0.88, 0.06], color: 0x2a1a10 });
    g.torus(0.07, 0.012, 4, 10, { at: [0, 0.8, 0.055], rot: [0, 0, PI], color: icing, emit: 0.3 });
    g.box(0.36, 0.02, 0.02, { at: [0, 0.29, 0.06], color: icing, emit: 0.3 });
    for (const s of [-1, 1]) g.box(0.24, 0.1, 0.08, { at: [s * 0.29, 0.6, 0], rot: [0, 0, s * 0.4], color: dough, part: s < 0 ? 3 : 4, pivot: [s * 0.18, 0.6, 0] });
  },
  elf(g) {
    const suit = 0x2a9a4a, skin = 0xf2c49b;
    legs(g, 0.08, 0.24, 0.09, 0xd8302a);
    g.cyl(0.15, 0.2, 0.34, 8, { at: [0, 0.42, 0], color: suit, grad: 0.3 });
    g.cyl(0.21, 0.21, 0.05, 8, { at: [0, 0.3, 0], color: 0x3a2a1a });
    g.box(0.06, 0.05, 0.02, { at: [0, 0.3, 0.21], color: 0xffd23a, emit: 0.4 });
    const H = { part: 8, pivot: [0, 0.6, 0] };
    g.sphere(0.17, 10, 8, { ...H, at: [0, 0.72, 0.01], color: skin });
    for (const s of [-1, 1]) g.cone(0.04, 0.2, 4, { ...H, at: [s * 0.2, 0.75, 0], rot: [0, 0, -s * PI / 2.3], color: skin });
    eyes(g, 0.06, 0.75, 0.14, 0.03, H);
    g.cone(0.17, 0.45, 8, { ...H, at: [0, 1.0, -0.06], rot: [-0.5, 0, 0], color: 0xd8302a });
    g.cyl(0.18, 0.18, 0.06, 8, { ...H, at: [0, 0.84, 0], color: 0xffffff });
    g.sphere(0.055, 6, 5, { ...H, at: [0, 1.15, -0.26], color: 0xffffff });
    arms(g, 0.2, 0.56, 0.24, 0.07, suit);
    g.sphere(0.18, 8, 6, { at: [0, 0.55, -0.25], scale: [1, 1.1, 0.8], color: 0x8a6a3a });
    g.sphere(0.06, 6, 5, { at: [0, 0.72, -0.25], color: 0xffc93a, emit: 1 });
  },
  snowfoe(g) {
    const snow = 0xf4f8ff, P = { part: 9, pivot: [0, 0, 0] };
    g.sphere(0.32, 12, 10, { ...P, at: [0, 0.3, 0], color: snow, top: 0xffffff, grad: 0.2 });
    g.sphere(0.24, 12, 10, { ...P, at: [0, 0.74, 0], color: snow });
    g.sphere(0.17, 10, 8, { ...P, at: [0, 1.08, 0], color: snow });
    for (const s of [-1, 1]) g.sphere(0.03, 6, 5, { ...P, at: [s * 0.06, 1.12, 0.15], color: 0x111111 });
    g.cone(0.035, 0.18, 5, { ...P, at: [0, 1.07, 0.24], rot: [PI / 2, 0, 0], color: 0xff7a1a });
    for (const y of [0.66, 0.78, 0.9]) g.sphere(0.025, 5, 4, { ...P, at: [0, y, 0.23], color: 0x222222 });
    g.cyl(0.13, 0.13, 0.2, 10, { ...P, at: [0, 1.3, 0], color: 0x1a1a22 });
    g.cyl(0.2, 0.2, 0.03, 10, { ...P, at: [0, 1.2, 0], color: 0x1a1a22 });
    g.box(0.27, 0.04, 0.27, { ...P, at: [0, 1.24, 0], color: 0xd8302a });
    for (const s of [-1, 1]) g.cyl(0.015, 0.02, 0.4, 4, { at: [s * 0.36, 0.82, 0], rot: [0, 0, -s * 1.0], color: 0x6a4a2a, part: s < 0 ? 3 : 4, pivot: [s * 0.2, 0.75, 0] });
    g.torus(0.2, 0.04, 6, 12, { ...P, at: [0, 0.94, 0], rot: [PI / 2, 0, 0], color: 0xd8302a });
  },
  snowball(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    g.ico(0.24, 1, { ...P, at: [0, 0.24, 0], color: 0xf4f8ff, top: 0xffffff, grad: 0.15 });
    for (const s of [-1, 1]) { g.sphere(0.035, 6, 5, { ...P, at: [s * 0.08, 0.3, 0.21], color: 0x111111 }); g.box(0.08, 0.02, 0.02, { ...P, at: [s * 0.08, 0.36, 0.21], rot: [0, 0, s * -0.5], color: 0x111111 }); }
  },
  reindeer(g) {
    const fur = 0x8a5a34;
    g.capsule(0.17, 0.45, { at: [0, 0, -0.02], rot: [PI / 2, 0, 0], color: fur, top: 0xa87a4a, grad: 0.3 });
    const H = { part: 8, pivot: [0, 0.1, 0.3] };
    g.box(0.2, 0.22, 0.3, { ...H, at: [0, 0.22, 0.42], color: fur });
    g.sphere(0.07, 8, 6, { ...H, at: [0, 0.2, 0.6], color: 0xff2a2a, emit: 3 });
    eyes(g, 0.07, 0.3, 0.52, 0.035, H);
    for (const s of [-1, 1]) {
      g.cyl(0.02, 0.025, 0.32, 4, { ...H, at: [s * 0.1, 0.48, 0.36], rot: [0, 0, -s * 0.4], color: 0xd8c0a0 });
      g.cyl(0.015, 0.02, 0.16, 4, { ...H, at: [s * 0.18, 0.56, 0.4], rot: [0.6, 0, -s * 1.0], color: 0xd8c0a0 });
    }
    const L = [[-0.1, 0.22, 1], [0.1, 0.22, 2], [-0.1, -0.24, 2], [0.1, -0.24, 1]];
    for (const [x, z, part] of L) g.box(0.06, 0.3, 0.06, { at: [x, -0.24, z], rot: [0.6, 0, 0], color: 0x5a3a24, part, pivot: [x, -0.1, z] });
    g.cyl(0.18, 0.18, 0.04, 10, { at: [0, 0.12, 0.06], rot: [PI / 2, 0, 0], color: 0xd8302a });
    g.sphere(0.04, 6, 5, { at: [0, 0.0, 0.19], color: 0xffd23a, emit: 1.2 });
    g.sphere(0.06, 6, 5, { at: [0, 0.05, -0.3], color: 0xffffff, part: 7, pivot: [0, 0.05, -0.25] });
  },
  gift(g) {
    const P = { part: 9, pivot: [0, 0, 0] };
    legs(g, 0.12, 0.14, 0.08, 0x2a1a10);
    g.box(0.5, 0.46, 0.5, { ...P, at: [0, 0.38, 0], color: 0xd8302a, grad: 0.2 });
    g.box(0.52, 0.48, 0.09, { ...P, at: [0, 0.38, 0], color: 0xffd23a, emit: 0.3 });
    g.box(0.09, 0.48, 0.52, { ...P, at: [0, 0.38, 0], color: 0xffd23a, emit: 0.3 });
    for (const s of [-1, 1]) g.torus(0.1, 0.035, 5, 10, { ...P, at: [s * 0.09, 0.68, 0], rot: [0, 0, s * 0.6], color: 0xffd23a, emit: 0.3 });
    g.box(0.3, 0.06, 0.02, { ...P, at: [0, 0.48, 0.26], color: 0x111111 });
    glow(g, 0.1, 0.5, 0.26, 0.04, 0xfff04a, { ...P, emit: 2.4 });
    for (let k = 0; k < 4; k++) g.cone(0.025, 0.06, 3, { ...P, at: [-0.1 + k * 0.066, 0.44, 0.26], rot: [PI, 0, 0], color: 0xffffff });
  },
  nutcracker(g) {
    const coat = 0xc8242a, gold = 0xffc93a;
    legs(g, 0.12, 0.45, 0.13, 0xf0f0f0);
    for (const s of [-1, 1]) g.box(0.15, 0.14, 0.2, { at: [s * 0.12, 0.07, 0.03], color: 0x1a1a1a, part: s < 0 ? 1 : 2, pivot: [s * 0.12, 0.45, 0] });
    g.box(0.44, 0.5, 0.3, { at: [0, 0.72, 0], color: coat, grad: 0.25 });
    g.box(0.46, 0.06, 0.32, { at: [0, 0.5, 0], color: 0x1a1a1a });
    for (let k = 0; k < 3; k++) g.box(0.2, 0.03, 0.02, { at: [0, 0.62 + k * 0.1, 0.16], color: gold, emit: 0.4 });
    for (const s of [-1, 1]) g.box(0.14, 0.05, 0.18, { at: [s * 0.27, 0.97, 0], color: gold, emit: 0.4 });
    const H = { part: 8, pivot: [0, 1.0, 0] };
    g.box(0.3, 0.32, 0.28, { ...H, at: [0, 1.14, 0], color: 0xf2c49b });
    g.box(0.3, 0.12, 0.3, { ...H, at: [0, 1.02, 0.02], color: 0xf2c49b });
    g.box(0.24, 0.02, 0.02, { ...H, at: [0, 1.08, 0.16], color: 0x3a1a1a });
    for (let k = 0; k < 4; k++) g.box(0.04, 0.05, 0.02, { ...H, at: [-0.075 + k * 0.05, 1.04, 0.17], color: 0xffffff });
    g.box(0.32, 0.14, 0.12, { ...H, at: [0, 0.95, 0.1], color: 0xffffff });
    eyes(g, 0.07, 1.2, 0.15, 0.035, H);
    g.cyl(0.17, 0.17, 0.42, 10, { ...H, at: [0, 1.5, 0], color: 0x1a1a1a });
    g.box(0.06, 0.12, 0.02, { ...H, at: [0, 1.45, 0.17], color: gold, emit: 0.6 });
    g.cone(0.06, 0.2, 5, { ...H, at: [0, 1.8, 0], color: 0xffffff });
    arms(g, 0.29, 0.95, 0.38, 0.1, coat);
    g.box(0.03, 0.7, 0.03, { at: [0.32, 0.65, 0.3], rot: [PI / 2.3, 0, 0], color: 0xd8e0ea, emit: 0.4, part: 4, pivot: [0.29, 0.95, 0] });
  },
  krampus(g) {
    const fur = 0x3a2a24, skin = 0x5a1a1a;
    for (const s of [-1, 1]) {
      g.box(0.2, 0.42, 0.22, { at: [s * 0.22, 0.42, -0.06], rot: [0.35, 0, 0], color: fur, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.65, 0] });
      g.cone(0.1, 0.16, 5, { at: [s * 0.22, 0.08, 0.06], rot: [PI, 0, 0], color: 0x111111, part: s < 0 ? 1 : 2, pivot: [s * 0.22, 0.65, 0] });
    }
    g.sphere(0.55, 12, 10, { at: [0, 1.05, 0], scale: [1, 1.05, 0.8], color: fur, top: 0x5a463a, grad: 0.35 });
    for (let k = 0; k < 6; k++) g.cone(0.08, 0.2, 4, { at: [Math.sin(k) * 0.4, 0.62, Math.cos(k) * 0.3], rot: [PI, 0, 0], color: fur });
    // the sack of stolen presents
    g.sphere(0.36, 10, 8, { at: [0, 1.2, -0.48], scale: [1, 1.2, 0.8], color: 0x8a6a3a });
    for (const [x, c] of [[-0.12, 0xd8302a], [0.14, 0x2a9a4a]]) g.box(0.18, 0.18, 0.18, { at: [x, 1.62, -0.5], rot: [0.3, 0.4, 0.2], color: c });
    const H = { part: 8, pivot: [0, 1.45, 0] };
    g.sphere(0.27, 10, 8, { ...H, at: [0, 1.66, 0.18], color: skin });
    for (const s of [-1, 1]) {
      g.torus(0.2, 0.06, 6, 10, { ...H, at: [s * 0.3, 1.96, 0.05], rot: [0, PI / 2, s * 0.4], color: 0x2a2020 });
      g.cone(0.06, 0.22, 5, { ...H, at: [s * 0.48, 2.02, 0.12], rot: [0, 0, -s * 0.9], color: 0x2a2020 });
    }
    glow(g, 0.1, 1.72, 0.41, 0.045, 0xffd03a, { ...H, emit: 3 });
    g.box(0.07, 0.24, 0.03, { ...H, at: [0, 1.46, 0.42], rot: [0.4, 0, 0], color: 0xd8304a });
    for (const s of [-1, 1]) g.cone(0.03, 0.1, 4, { ...H, at: [s * 0.08, 1.56, 0.41], rot: [PI, 0, 0], color: 0xfff6dc });
    arms(g, 0.55, 1.35, 0.6, 0.17, fur);
    for (let k = 0; k < 5; k++) g.torus(0.05, 0.015, 4, 8, { at: [-0.58, 0.72 - k * 0.07, 0.05], rot: [k % 2 ? PI / 2 : 0, 0, 0], color: 0x9aa0a8, part: 3, pivot: [-0.55, 1.35, 0] });
    g.cyl(0.02, 0.05, 0.7, 5, { at: [0.6, 0.75, 0.25], rot: [PI / 2.5, 0, 0], color: 0x6a4a2a, part: 4, pivot: [0.55, 1.35, 0] });
    g.cone(0.07, 0.5, 4, { at: [0, 0.75, -0.55], rot: [-PI / 2.2, 0, 0], color: fur, part: 7, pivot: [0, 0.8, -0.35] });
  },
};
