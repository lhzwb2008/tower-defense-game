// Story endings, played once the last campaign level or the Christmas level is won (game.js startEnding).
// About 16 s: a camera move from Tinker at the castle out to the whole sky, the castle crystal's light pillar,
// the other floating islands lighting up one by one, fireworks; for the campaign the shadow sky turns to dawn,
// for Christmas a reindeer sleigh flies past dropping gifts. Captions and the closing card are DOM (ui.cinema).
import * as THREE from 'three';
import { THEMES } from './themes.js';
import { GeoBuilder } from './geo.js';
import { vcMat } from './materials.js';
import { buildCreatureGeo } from './models/creatures.js';
import { TILE, fxColor as col } from './fx.js';

// seconds: captions (4 lines), the closing card, the end (then the result panel)
export const ENDING = { lines: [0.7, 3.9, 7.1, 10.3], fin: 13.4, end: 17.2 };
const PILLAR_T = 2.9, ISLES_T = 10.3, FIRE_T = 10.8, SLEIGH_T = 6.4;
const DAWN = { sky: ['#4f7fcc', '#ffc49e'], fog: '#ffd9bd', sun: '#ffe4bc', sunI: 2.7, hemi: ['#ffe8d2', '#6a5a86'], hemiI: 1.25, cloud: ['#fff2e4', '#b294c4'] };
const FIRE = { main: ['#ffd36a', '#7ad8ff', '#ff7ab8', '#b8ff7a', '#ffffff'], xmas: ['#ff3a4a', '#3aff7a', '#ffd23a', '#ffffff', '#7ad8ff'] };
const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;

const PILLAR_VS = 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }';
const PILLAR_FS = 'uniform vec3 uC; uniform float uA, uTime; varying vec2 vUv; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), vV)), 1.6); float h = pow(1. - vUv.y, 1.3) * smoothstep(0., 0.04, vUv.y); float r = 0.85 + 0.15 * sin(vUv.y * 40. - uTime * 6.); gl_FragColor = vec4(uC * e * h * r * uA, 1.); }';
function pillarMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color).multiplyScalar(3) }, uA: { value: 0 }, uTime: { value: 0 } },
    vertexShader: PILLAR_VS, fragmentShader: PILLAR_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

// a small floating island in the theme of an earlier level, with a castle and its crystal
function isleGeo(T, rng) {
  const g = new GeoBuilder(), r = 1;
  g.cyl(r, r * 0.96, 0.35, 10, { at: [0, 0, 0], color: T.grass[0], top: T.grass[1] });
  g.cyl(r * 0.96, r * 0.7, 0.5, 10, { at: [0, -0.42, 0], color: T.cliff[0] });
  g.cone(r * 0.7, 2.1, 9, { at: [0, -1.72, 0], rot: [Math.PI, 0, 0], color: T.cliff[1], grad: 0.5 });
  for (let k = 0; k < 4; k++) {
    const a = rng() * 6.28, d = 0.45 + rng() * 0.4;
    g.cone(0.16, 0.42, 5, { at: [Math.cos(a) * d, 0.38, Math.sin(a) * d], color: T.leaf[k % T.leaf.length] });
  }
  g.box(0.42, 0.5, 0.42, { at: [0, 0.42, 0], color: '#d8dce4' });
  for (const [x, z] of [[-1, -1], [1, 1]]) g.cone(0.13, 0.3, 6, { at: [x * 0.2, 0.82, z * 0.2], color: '#4a7ae0' });
  return g.build();
}

// Santa's sleigh pulled by four reindeer, facing +z
function sleighGroup(mat) {
  const g = new GeoBuilder();
  g.box(1.0, 0.45, 1.5, { at: [0, 0.4, 0], color: '#c8242a', grad: 0.3 });
  g.box(1.04, 0.14, 1.54, { at: [0, 0.66, 0], color: '#ffc93a', emit: 0.4 });
  g.box(1.0, 0.5, 0.25, { at: [0, 0.75, -0.7], color: '#c8242a' });
  for (const s of [-1, 1]) {
    g.box(0.08, 0.06, 1.9, { at: [s * 0.45, 0.02, 0.1], color: '#ffc93a', emit: 0.5 });
    g.torus(0.16, 0.035, 4, 8, { at: [s * 0.45, 0.15, 1.02], rot: [0, Math.PI / 2, 0], color: '#ffc93a', emit: 0.5 });
  }
  g.sphere(0.4, 8, 6, { at: [0.05, 0.85, -0.35], color: '#7a4a2a' });            // gift sack
  g.box(0.24, 0.24, 0.24, { at: [-0.3, 0.8, -0.45], color: '#3aa85a' });
  g.box(0.2, 0.2, 0.2, { at: [0.32, 0.78, -0.5], color: '#2a7ae0' });
  g.sphere(0.3, 8, 6, { at: [0, 0.9, 0.2], color: '#d8302a' });                // Santa
  g.sphere(0.18, 8, 6, { at: [0, 1.28, 0.25], color: '#f2c8a0' });
  g.sphere(0.16, 8, 6, { at: [0, 1.18, 0.36], color: '#ffffff' });
  g.cone(0.17, 0.32, 8, { at: [0, 1.5, 0.22], rot: [-0.3, 0, 0], color: '#d8302a' });
  g.sphere(0.06, 6, 5, { at: [0, 1.64, 0.17], color: '#ffffff' });
  for (const s of [-1, 1]) g.box(0.03, 0.03, 2.4, { at: [s * 0.22, 0.5, 2.1], color: '#ffc93a', emit: 0.8 });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(g.build(), mat));
  const deer = buildCreatureGeo('reindeer');
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(deer, mat);
    m.position.set((k % 2 ? 0.3 : -0.3), 0.55, 2.0 + Math.floor(k / 2) * 1.05);
    m.scale.setScalar(1.25);
    root.add(m);
  }
  return root;
}

export class EndingScene {
  // o: { world, fx, rig, grade, hero, builder, kind, sound(name, vol) }
  constructor(o) {
    Object.assign(this, o);
    const w = this.world, lay = w.lay;
    this.t = 0;
    this.T0 = w.theme;
    this.B = { x: lay.base.x, z: lay.base.z };
    this.C = { x: lay.W / 2, z: lay.H / 2 };
    this.S = Math.max(lay.W, lay.H);
    this.ang0 = Math.atan2(this.C.x - this.B.x, this.C.z - this.B.z); // from the castle toward the island
    this.group = new THREE.Group();
    w.scene.add(this.group);
    this.own = [];
    this.rockets = [];
    this.nextFire = FIRE_T;
    this.done = false;
    // Tinker in front of the castle, facing the camera, cheering
    const b = this.builder;
    for (const d of [2.6, 3.2, 2.1, 3.8]) {
      const x = this.B.x + Math.sin(this.ang0) * d, z = this.B.z + Math.cos(this.ang0) * d;
      if (lay.walkable(x, z)) { b.x = x; b.z = z; break; }
    }
    b.vx = b.vz = 0; b.dir = this.ang0; b.state = 'idle'; b.onPad = null;
    // the castle crystal's pillar
    this.pillar = this.mesh(new THREE.CylinderGeometry(0.5, 0.7, 70, 24, 1, true), pillarMat(o.kind === 'xmas' ? '#ffe08a' : '#bfe4ff'));
    this.pillar.position.set(this.B.x, 3.3 + 35, this.B.z);
    // the other islands, beyond the main one as seen from the closing camera
    const themes = o.kind === 'xmas' ? ['xmas', 'snow', 'xmas', 'snow', 'xmas', 'snow', 'xmas'] : ['meadow', 'farm', 'snow', 'autumn', 'desert', 'storm', 'canyon', 'swamp', 'lava'];
    let s = 7;
    const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const view = this.camAt(14.5).a + Math.PI; // direction from the island centre away from the closing camera
    this.isles = themes.map((th, i) => {
      const T = THEMES[th];
      const a = view + (i / (themes.length - 1) - 0.5) * 2.7 + (rng() - 0.5) * 0.15;
      const d = this.S * 1.3 + 25 + rng() * 35, sc = 4.5 + rng() * 2.5;
      const m = this.mesh(isleGeo(T, rng), this.vc || (this.vc = vcMat({ rough: 0.9 })));
      m.position.set(this.C.x + Math.sin(a) * d, -21 + rng() * 9, this.C.z + Math.cos(a) * d);
      m.scale.setScalar(sc);
      m.rotation.y = rng() * 6;
      const cry = this.mesh(new THREE.OctahedronGeometry(0.32 * sc, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.kind === 'xmas' ? ['#ff5a5a', '#5aff8a', '#ffd23a'][i % 3] : '#9ad8ff').multiplyScalar(0.25), fog: false }));
      cry.position.set(m.position.x, m.position.y + 1.25 * sc, m.position.z);
      const p = this.mesh(new THREE.CylinderGeometry(0.22 * sc, 0.3 * sc, 60, 16, 1, true), pillarMat(o.kind === 'xmas' ? ['#ff8a8a', '#8affb0', '#ffe08a'][i % 3] : '#bfe4ff'));
      p.position.set(cry.position.x, cry.position.y + 30, cry.position.z);
      return { m, cry, p, t: ISLES_T + 0.2 + i * 0.32, bob: rng() * 6, y: m.position.y, lit: false, base: cry.material.color.clone().multiplyScalar(4) };
    });
    if (o.kind === 'xmas') {
      this.sleigh = sleighGroup(this.vc);
      this.group.add(this.sleigh);
      this.sleigh.visible = false;
      this.sleigh.scale.setScalar(1.5);
      const a = this.camAt(10.5).a, px = Math.cos(a), pz = -Math.sin(a); // across the view
      const R = this.S * 0.85;
      this.sleighPath = [
        new THREE.Vector3(this.C.x - px * R, 12, this.C.z - pz * R),
        new THREE.Vector3(this.C.x - px * R * 0.2 - Math.sin(a) * 6, 6, this.C.z - pz * R * 0.2 - Math.cos(a) * 6),
        new THREE.Vector3(this.C.x + px * R * 0.45 + Math.sin(a) * 4, 7.5, this.C.z + pz * R * 0.45 + Math.cos(a) * 4),
        new THREE.Vector3(this.C.x + px * R * 1.1, 15, this.C.z + pz * R * 1.1),
      ];
      this.curve = new THREE.CatmullRomCurve3(this.sleighPath);
    }
    // what changes back into the theme (dawn) and the fog pushed out for the far islands
    const fog = w.scene.fog;
    this.fog0 = { near: fog.near, far: fog.far, color: fog.color.clone() };
    this.sun0 = { c: w.sun.color.clone(), i: w.sun.intensity };
    this.hemi0 = w.hemi ? { a: w.hemi.color.clone(), b: w.hemi.groundColor.clone(), i: w.hemi.intensity } : null;
    this.cloud0 = w.cloudMat ? { a: w.cloudMat.uniforms.uA.value.clone(), b: w.cloudMat.uniforms.uB.value.clone() } : null;
    this.exp0 = this.grade.uExposure.value;
    this.hero.cheer = 99;
  }
  mesh(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    this.group.add(m);
    this.own.push(geo); if (mat !== this.vc) this.own.push(mat);
    return m;
  }

  // the camera: around the castle first, then out to a slow orbit of the whole island
  camAt(t) {
    const S = this.S;
    const K = [ // t, pivot (0 castle .. 1 centre), angle offset, distance, height, look height
      [0, 0, -0.45, 11, 2.6, 1.5], [PILLAR_T + 0.3, 0, -0.05, 11, 4, 3.2], [6.6, 0.35, 0.3, 20, 9, 4],
      [10.2, 1, 0.55, S * 1.2, S * 0.48, -2], [ENDING.end, 1, 0.9, S * 1.42, S * 0.4, -1],
    ];
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], k = ease(clamp01((t - a[0]) / (b[0] - a[0])));
    const v = a.map((x, j) => lerp(x, b[j], k));
    const extra = Math.max(0, t - ENDING.end) * 0.04; // keeps turning behind the result panel
    const px = lerp(this.B.x, this.C.x, v[1]), pz = lerp(this.B.z, this.C.z, v[1]);
    const ang = this.ang0 + v[2] + extra;
    return { a: ang, x: px + Math.sin(ang) * v[3], y: v[4], z: pz + Math.cos(ang) * v[3], lx: px, ly: v[5], lz: pz };
  }

  // first press: straight to the closing card; second: to the result panel
  skip() { this.skipped = true; this.t = this.t < ENDING.fin ? ENDING.fin : Math.max(this.t, ENDING.end); }

  update(dt) {
    const t0 = this.t, t = (this.t += dt);
    const w = this.world, fx = this.fx;
    const c = this.camAt(t);
    this.rig.target.set(c.lx, 0, c.lz);
    this.rig.place(c.x, c.y, c.z, c.lx, c.ly, c.lz);
    const crossed = (at) => t0 < at && t >= at;
    // the crystal's pillar of light, with a shockwave over the island
    const pk = clamp01((t - PILLAR_T) / 1.4);
    this.pillar.material.uniforms.uA.value = ease(pk) * (0.9 + Math.sin(t * 3) * 0.08);
    this.pillar.material.uniforms.uTime.value = t;
    this.pillar.scale.set(0.3 + ease(pk) * 0.7, 1, 0.3 + ease(pk) * 0.7);
    if (crossed(PILLAR_T) && !this.skipped) {
      w.coreFlash = 1;
      this.sound('pillar', 0.9);
      fx.rings.add({ x: this.B.x, y: 0.3, z: this.B.z, s0: 1, s1: this.S * 1.6, life: 1.6, c: col(this.kind === 'xmas' ? '#ffe08a' : '#bfe4ff', 1, 1.8), ease: 1 });
      fx.sparkleUp(this.B.x, this.B.z, this.kind === 'xmas' ? '#ffe08a' : '#bfe4ff', 50);
    }
    if (t > PILLAR_T && t < ENDING.end && Math.random() < dt * 14) fx.sparkleUp(this.B.x + (Math.random() - 0.5) * 2, this.B.z + (Math.random() - 0.5) * 2, this.kind === 'xmas' ? '#ffd23a' : '#d8f0ff', 2);
    // campaign: the shadow sky clears into dawn
    const dk = this.kind === 'main' ? ease(clamp01((t - PILLAR_T - 0.6) / 6)) : 0;
    const fk = ease(clamp01((t - 6) / 4));
    this.applySky(dk, fk);
    // the other islands light up one by one
    for (const s of this.isles) {
      s.m.position.y = s.y + Math.sin(t * 0.6 + s.bob) * 0.4;
      s.cry.position.y = s.m.position.y + 1.25 * s.m.scale.x;
      s.cry.rotation.y += dt * 1.2;
      const k = clamp01((t - s.t) / 0.8);
      s.cry.material.color.copy(s.base).multiplyScalar(0.06 + ease(k) * (1 + Math.max(0, 1 - (t - s.t)) * 1.5));
      s.p.material.uniforms.uA.value = ease(k) * 0.7;
      s.p.material.uniforms.uTime.value = t + s.bob;
      s.p.position.y = s.cry.position.y + 30;
      if (!s.lit && t >= s.t) { s.lit = true; if (!this.skipped) this.sound('unlock', 0.35); }
    }
    // Christmas: the sleigh flies past, dropping gifts and a trail of glitter
    if (this.sleigh) {
      const sk = (t - SLEIGH_T) / 7;
      this.sleigh.visible = sk > 0 && sk < 1;
      if (this.sleigh.visible) {
        const p = this.curve.getPointAt(sk), q = this.curve.getTangentAt(sk);
        this.sleigh.position.copy(p);
        this.sleigh.rotation.set(-Math.asin(Math.max(-1, Math.min(1, q.y))) * 0.6, Math.atan2(q.x, q.z), Math.sin(t * 2) * 0.08);
        const back = p.clone().addScaledVector(q, -1.2);
        if (Math.random() < dt * 40) fx.add.spawn({ x: back.x, y: back.y + 0.5, z: back.z, vx: (Math.random() - 0.5) * 0.6, vy: -0.3, vz: (Math.random() - 0.5) * 0.6, life: 1.6, s0: 0.35, s1: 0.05, c0: col('#ffe08a', 1, 2.6), tile: TILE.star, g: 0.4, drag: 0.98, rot: 0, vr: 3 });
        if (Math.random() < dt * 5) {
          const cc = FIRE.xmas[Math.floor(Math.random() * 3)];
          fx.add.spawn({ x: back.x, y: back.y, z: back.z, vx: q.x * 2, vy: 0, vz: q.z * 2, life: 2.4, s0: 0.5, s1: 0.3, c0: col(cc, 1, 2.2), tile: TILE.glow, g: 4, drag: 0.99 });
        }
        if (crossed(SLEIGH_T + 0.4) && !this.skipped) this.sound('powerup', 0.5);
      }
    }
    // fireworks over the island
    if (t >= this.nextFire && t < ENDING.end + 6) {
      this.nextFire = t + (t < ENDING.end ? 0.32 + Math.random() * 0.4 : 0.9 + Math.random() * 0.9);
      const pal = FIRE[this.kind];
      this.rockets.push({ x: this.C.x + (Math.random() - 0.5) * this.S * 0.8, y: 1, z: this.C.z + (Math.random() - 0.5) * this.S * 0.5, vy: 10 + Math.random() * 2.5, fuse: 0.65 + Math.random() * 0.25, c: pal[Math.floor(Math.random() * pal.length)], c2: pal[Math.floor(Math.random() * pal.length)] });
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.fuse -= dt; r.y += r.vy * dt; r.vy -= 7 * dt;
      fx.add.spawn({ x: r.x, y: r.y, z: r.z, vy: -1, life: 0.5, s0: 0.6, s1: 0.04, c0: col('#ffe0a0', 1, 2.6), tile: TILE.glow, g: 0 });
      if (r.fuse > 0) continue;
      this.rockets.splice(i, 1);
      const n = fx.n(80);
      for (let k = 0; k < n; k++) {
        const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), sp = 8 + Math.random() * 2.5;
        fx.add.spawn({ x: r.x, y: r.y, z: r.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 1.4 + Math.random() * 0.7, s0: 0.95, s1: 0.12, c0: col(r.c, 1, 3), c1: col(r.c2, 1, 1), tile: k % 3 ? TILE.star : TILE.dot, g: 2.4, drag: 0.95, rot: 0, vr: 2 });
      }
      fx.add.spawn({ x: r.x, y: r.y, z: r.z, life: 0.35, s0: 9, s1: 3, c0: col(r.c, 0.9, 2.4), tile: TILE.glow, g: 0 });
      if (t < ENDING.end + 1) this.sound('firework', 0.55);
    }
    if (t >= ENDING.end) this.done = true;
  }

  // dk: dawn (0..1); fk: fog pushed out so the far islands show
  applySky(dk, fk) {
    const w = this.world, T = this.T0, fog = w.scene.fog;
    fog.near = lerp(this.fog0.near, 70, fk); fog.far = lerp(this.fog0.far, 420, fk);
    if (this.kind !== 'main' || dk === this.lastDk) return;
    this.lastDk = dk;
    const mixc = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), dk);
    fog.color.copy(this.fog0.color).lerp(new THREE.Color(DAWN.fog), dk);
    w.sun.color.copy(this.sun0.c).lerp(new THREE.Color(DAWN.sun), dk); w.sun.intensity = lerp(this.sun0.i, DAWN.sunI, dk);
    if (this.hemi0) { w.hemi.color.copy(this.hemi0.a).lerp(new THREE.Color(DAWN.hemi[0]), dk); w.hemi.groundColor.copy(this.hemi0.b).lerp(new THREE.Color(DAWN.hemi[1]), dk); w.hemi.intensity = lerp(this.hemi0.i, DAWN.hemiI, dk); }
    if (this.cloud0) { w.cloudMat.uniforms.uA.value.copy(this.cloud0.a).lerp(new THREE.Color(DAWN.cloud[0]), dk); w.cloudMat.uniforms.uB.value.copy(this.cloud0.b).lerp(new THREE.Color(DAWN.cloud[1]), dk); }
    this.grade.uExposure.value = lerp(this.exp0, 0.95, dk);
    const cv = w.skyCanvas;
    if (cv) {
      const ctx = cv.getContext('2d'), gr = ctx.createLinearGradient(0, 0, 0, cv.height);
      gr.addColorStop(0, '#' + mixc(T.sky[0], DAWN.sky[0]).getHexString()); gr.addColorStop(0.55, '#' + mixc(T.sky[1], DAWN.sky[1]).getHexString()); gr.addColorStop(1, '#' + fog.color.getHexString());
      ctx.fillStyle = gr; ctx.fillRect(0, 0, cv.width, cv.height);
      w.skyTex.needsUpdate = true;
    }
  }

  dispose() {
    this.world.scene.remove(this.group);
    for (const o of this.own) o.dispose();
    this.hero.cheer = 0;
  }
}
