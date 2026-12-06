// GPU-instanced particles (additive + alpha), lightning beams and ground decals.
import * as THREE from 'three';

// ---------------------------------------------------------------- procedural atlas (4x4 tiles)
export const TILE = { glow: 0, dot: 1, star: 2, smoke: 3, ring: 4, streak: 5, leaf: 6, flake: 7, plus: 8, glint: 9, chunk: 10, flame: 11, drop: 12, bolt: 13, heart: 14, coin: 15 };
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S * 4;
  const c = cv.getContext('2d');
  const at = (i, f) => { c.save(); c.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); f(); c.restore(); };
  const rad = (r0, r1, stops) => { const g = c.createRadialGradient(0, 0, r0, 0, 0, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  at(0, () => { c.fillStyle = rad(0, 31, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.75)'], [0.6, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(-32, -32, 64, 64); });
  at(1, () => { c.fillStyle = rad(0, 22, [[0, '#fff'], [0.7, '#fff'], [1, 'rgba(255,255,255,0)']]); c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); });
  at(2, () => {
    c.fillStyle = rad(0, 30, [[0, '#fff'], [0.15, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    c.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, r = k % 2 ? 6 : 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  });
  at(3, () => {
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, r = k ? 9 + (k % 3) * 3 : 0;
      c.fillStyle = rad(0, 16, [[0, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
      c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r); c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fill(); c.restore();
    }
  });
  at(4, () => { c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5; c.shadowColor = '#fff'; c.shadowBlur = 8; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.stroke(); });
  at(5, () => { c.fillStyle = rad(0, 30, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); c.scale(1, 0.18); c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); });
  at(6, () => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 24, 11, 0.5, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-18, -9); c.lineTo(18, 9); c.stroke(); });
  at(7, () => { c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.stroke(); } });
  at(8, () => { c.fillStyle = '#fff'; c.fillRect(-7, -22, 14, 44); c.fillRect(-22, -7, 44, 14); });
  at(9, () => { c.fillStyle = rad(0, 30, [[0, '#fff'], [0.1, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); c.beginPath(); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; c.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a + 0.785) * 4, Math.sin(a + 0.785) * 4); } c.fill(); });
  at(10, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-18, -12); c.lineTo(16, -18); c.lineTo(20, 10); c.lineTo(-8, 20); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(16, -18); c.lineTo(20, 10); c.lineTo(-8, 20); c.closePath(); c.fill(); });
  at(11, () => { c.fillStyle = rad(0, 28, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]); c.beginPath(); c.moveTo(0, -30); c.quadraticCurveTo(24, 0, 0, 28); c.quadraticCurveTo(-24, 0, 0, -30); c.fill(); });
  at(12, () => { c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(-2, -26, 4, 52); });
  at(13, () => { c.fillStyle = rad(0, 30, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); c.fillRect(-30, -5, 60, 10); });
  at(14, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 20); c.bezierCurveTo(-30, -2, -14, -26, 0, -10); c.bezierCurveTo(14, -26, 30, -2, 0, 20); c.fill(); });
  at(15, () => { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); });
  ATLAS = new THREE.CanvasTexture(cv);
  ATLAS.colorSpace = THREE.NoColorSpace;
  ATLAS.generateMipmaps = true;
  ATLAS.minFilter = THREE.LinearMipmapLinearFilter;
  return ATLAS;
}

const PVS = `
attribute vec3 iPos; attribute vec4 iCol; attribute vec3 iMisc;
varying vec2 vUv; varying vec4 vCol;
void main(){
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float c = cos(iMisc.y), s = sin(iMisc.y);
  vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iMisc.x;
  vec3 wp = iPos + right * p.x + up * p.y;
  float tile = iMisc.z;
  vUv = (vec2(mod(tile, 4.0), 3.0 - floor(tile / 4.0)) + uv) / 4.0;
  vCol = iCol;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const PFS = `
uniform sampler2D tAtlas; varying vec2 vUv; varying vec4 vCol;
void main(){ vec4 t = texture2D(tAtlas, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a); }`;

class Pool {
  constructor(max, blending) {
    this.max = max;
    this.n = 0;
    const N = max;
    this.px = new Float32Array(N); this.py = new Float32Array(N); this.pz = new Float32Array(N);
    this.vx = new Float32Array(N); this.vy = new Float32Array(N); this.vz = new Float32Array(N);
    this.life = new Float32Array(N); this.max_ = new Float32Array(N);
    this.s0 = new Float32Array(N); this.s1 = new Float32Array(N); this.rot = new Float32Array(N); this.vr = new Float32Array(N);
    this.c0 = new Float32Array(N * 4); this.c1 = new Float32Array(N * 4);
    this.tile = new Float32Array(N); this.grav = new Float32Array(N); this.drag = new Float32Array(N); this.fade = new Uint8Array(N);
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.index = q.index; geo.attributes.position = q.attributes.position; geo.attributes.uv = q.attributes.uv;
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iCol', this.aCol); geo.setAttribute('iMisc', this.aMisc);
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: { tAtlas: { value: atlas() } }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = blending === THREE.AdditiveBlending ? 10 : 9;
    this.geo = geo; this.mat = mat;
  }
  spawn(p) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.px[i] = p.x; this.py[i] = p.y; this.pz[i] = p.z;
    this.vx[i] = p.vx || 0; this.vy[i] = p.vy || 0; this.vz[i] = p.vz || 0;
    this.life[i] = this.max_[i] = p.life;
    this.s0[i] = p.s0; this.s1[i] = p.s1 ?? p.s0;
    this.rot[i] = p.rot || 0; this.vr[i] = p.vr || 0;
    const a = p.c0, b = p.c1 || p.c0;
    this.c0.set(a, i * 4); this.c1.set(b, i * 4);
    this.tile[i] = p.tile || 0; this.grav[i] = p.g || 0; this.drag[i] = p.drag ?? 1; this.fade[i] = p.fade ?? 1;
  }
  kill(i) {
    const j = --this.n;
    if (i === j) return;
    this.px[i] = this.px[j]; this.py[i] = this.py[j]; this.pz[i] = this.pz[j];
    this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j];
    this.life[i] = this.life[j]; this.max_[i] = this.max_[j]; this.s0[i] = this.s0[j]; this.s1[i] = this.s1[j];
    this.rot[i] = this.rot[j]; this.vr[i] = this.vr[j]; this.tile[i] = this.tile[j]; this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j]; this.fade[i] = this.fade[j];
    for (let k = 0; k < 4; k++) { this.c0[i * 4 + k] = this.c0[j * 4 + k]; this.c1[i * 4 + k] = this.c1[j * 4 + k]; }
  }
  update(dt) {
    const P = this.aPos.array, Cc = this.aCol.array, M = this.aMisc.array;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); i--; continue; }
      const d = Math.pow(this.drag[i], dt * 60);
      this.vx[i] *= d; this.vy[i] = this.vy[i] * d - this.grav[i] * dt; this.vz[i] *= d;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      this.rot[i] += this.vr[i] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const t = 1 - this.life[i] / this.max_[i];
      P[i * 3] = this.px[i]; P[i * 3 + 1] = this.py[i]; P[i * 3 + 2] = this.pz[i];
      for (let k = 0; k < 4; k++) Cc[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      const f = this.fade[i];
      const a = f === 1 ? (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85) : f === 2 ? 1 - t * t : 1 - t;
      Cc[i * 4 + 3] *= Math.max(0, a);
      M[i * 3] = this.s0[i] + (this.s1[i] - this.s0[i]) * t; M[i * 3 + 1] = this.rot[i]; M[i * 3 + 2] = this.tile[i];
    }
    this.geo.instanceCount = this.n;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aMisc.needsUpdate = true;
    this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, this.n * 3);
    this.aCol.clearUpdateRanges(); this.aCol.addUpdateRange(0, this.n * 4);
    this.aMisc.clearUpdateRanges(); this.aMisc.addUpdateRange(0, this.n * 3);
  }
}

// ---------------------------------------------------------------- lightning beams
class Beams {
  constructor(maxSeg = 600) {
    this.max = maxSeg;
    this.list = [];
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(maxSeg * 4 * 3);
    this.uv = new Float32Array(maxSeg * 4 * 2);
    this.col = new Float32Array(maxSeg * 4 * 4);
    const idx = new Uint16Array(maxSeg * 6);
    for (let i = 0; i < maxSeg; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      vertexShader: 'attribute vec4 color; varying vec2 vUv; varying vec4 vC; void main(){ vUv = uv; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; varying vec4 vC; void main(){ float d = abs(vUv.y * 2.0 - 1.0); float core = smoothstep(0.35, 0.0, d); float glow = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vC.rgb * (glow * 0.8 + core * 2.5), vC.a * glow); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.geo = geo;
  }
  // pts: [{x,y,z}], each consecutive pair becomes a jagged bolt
  add(pts, color, width = 0.22, life = 0.22, jag = 0.35) {
    const segs = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      const n = Math.max(3, Math.min(12, Math.round(len / 0.45)));
      const line = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, j = i === 0 || i === n ? 0 : jag;
        line.push(new THREE.Vector3(a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j));
      }
      segs.push(line);
    }
    this.list.push({ segs, color, width, life, max: life });
  }
  update(dt, cam) {
    const camPos = cam.position;
    let q = 0;
    const tmp = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = this.list.length - 1; i >= 0; i--) { const b = this.list[i]; b.life -= dt; if (b.life <= 0) this.list.splice(i, 1); }
    for (const b of this.list) {
      const a = Math.min(1, b.life / b.max * 1.6) * (0.7 + Math.random() * 0.3);
      for (const line of b.segs) for (let i = 0; i < line.length - 1 && q < this.max; i++, q++) {
        const p0 = line[i], p1 = line[i + 1];
        dir.subVectors(p1, p0);
        tmp.subVectors(camPos, p0);
        side.crossVectors(dir, tmp).normalize().multiplyScalar(b.width * 0.5);
        const o = q * 12;
        this.pos.set([p0.x - side.x, p0.y - side.y, p0.z - side.z, p0.x + side.x, p0.y + side.y, p0.z + side.z, p1.x - side.x, p1.y - side.y, p1.z - side.z, p1.x + side.x, p1.y + side.y, p1.z + side.z], o);
        this.uv.set([0, 0, 0, 1, 1, 0, 1, 1], q * 8);
        for (let k = 0; k < 4; k++) this.col.set([b.color[0], b.color[1], b.color[2], a], q * 16 + k * 4);
      }
    }
    this.geo.setDrawRange(0, q * 6);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.uv.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- ground decals (rings, scorch, auras)
class Ground {
  constructor(max, blending, tile) {
    this.max = max;
    this.list = [];
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    q.rotateX(-Math.PI / 2);
    geo.index = q.index; geo.attributes.position = q.attributes.position; geo.attributes.uv = q.attributes.uv;
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iCol', this.aCol);
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { tAtlas: { value: atlas() }, uTile: { value: tile } },
      vertexShader: 'attribute vec4 iPos; attribute vec4 iCol; uniform float uTile; varying vec2 vUv; varying vec4 vC; void main(){ vUv = (vec2(mod(uTile, 4.0), 3.0 - floor(uTile / 4.0)) + uv) / 4.0; vC = iCol; vec3 p = position * iPos.w + iPos.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform sampler2D tAtlas; varying vec2 vUv; varying vec4 vC; void main(){ vec4 t = texture2D(tAtlas, vUv); gl_FragColor = vec4(vC.rgb * t.rgb, vC.a * t.a); }',
      transparent: true, depthWrite: false, blending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.geo = geo;
  }
  add(d) { if (this.list.length < this.max) this.list.push({ ...d, t: 0 }); }
  update(dt) {
    let n = 0;
    const P = this.aPos.array, Cc = this.aCol.array;
    for (let i = this.list.length - 1; i >= 0; i--) { const d = this.list[i]; d.t += dt; if (d.t >= d.life) this.list.splice(i, 1); }
    for (const d of this.list) {
      const t = d.t / d.life;
      const s = d.s0 + (d.s1 - d.s0) * (d.ease ? 1 - (1 - t) * (1 - t) : t);
      P.set([d.x, d.y, d.z, s], n * 4);
      const a = d.hold ? (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) : 1 - t;
      Cc.set([d.c[0], d.c[1], d.c[2], d.c[3] * a], n * 4);
      n++;
    }
    this.geo.instanceCount = n;
    this.aPos.needsUpdate = this.aCol.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- presets
const R = () => Math.random();
const col = (hex, a = 1, mul = 1) => { const c = new THREE.Color(hex); return [c.r * mul, c.g * mul, c.b * mul, a]; };

export class FX {
  constructor(scene, q) {
    this.add = new Pool(Math.round(q.particles * 0.6), THREE.AdditiveBlending);
    this.alpha = new Pool(Math.round(q.particles * 0.4), THREE.NormalBlending);
    this.beams = new Beams();
    this.rings = new Ground(64, THREE.AdditiveBlending, TILE.ring);
    this.scorch = new Ground(48, THREE.NormalBlending, TILE.smoke);
    scene.add(this.add.mesh, this.alpha.mesh, this.beams.mesh, this.rings.mesh, this.scorch.mesh);
    this.scale = q.particles / 4000;
  }
  n(k) { return Math.max(1, Math.round(k * (0.5 + this.scale * 0.5))); }
  update(dt, cam) { this.add.update(dt); this.alpha.update(dt); this.beams.update(dt, cam); this.rings.update(dt); this.scorch.update(dt); }
  dispose() { for (const p of [this.add, this.alpha, this.beams, this.rings, this.scorch]) { p.mesh.geometry.dispose(); p.mesh.material.dispose(); } }

  burst(x, y, z, o) {
    const pool = o.alpha ? this.alpha : this.add;
    const n = this.n(o.n || 8);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, e = (o.up ?? 0.5) + (R() - 0.5) * (o.spreadY ?? 1);
      const sp = (o.speed || 3) * (0.4 + R() * 0.8);
      pool.spawn({
        x: x + (R() - 0.5) * (o.jit || 0), y: y + (R() - 0.5) * (o.jit || 0) * 0.5, z: z + (R() - 0.5) * (o.jit || 0),
        vx: Math.cos(a) * sp, vy: e * sp, vz: Math.sin(a) * sp,
        life: (o.life || 0.6) * (0.7 + R() * 0.6), s0: (o.s0 || 0.3) * (0.7 + R() * 0.6), s1: o.s1 ?? (o.s0 || 0.3) * 0.2,
        c0: o.c0, c1: o.c1, tile: o.tile ?? TILE.glow, g: o.g ?? 6, drag: o.drag ?? 0.94, rot: R() * 6.28, vr: (R() - 0.5) * (o.vr || 0), fade: o.fade ?? 1,
      });
    }
  }

  hit(x, y, z, color = '#ffe2a0') { this.burst(x, y, z, { n: 5, speed: 3.5, life: 0.28, s0: 0.22, c0: col(color, 1, 1.6), tile: TILE.star, g: 2 }); }
  arrowHit(x, y, z) { this.burst(x, y, z, { n: 4, speed: 2.5, life: 0.25, s0: 0.16, c0: col('#fff2c8', 1, 1.4), tile: TILE.dot, g: 6 }); }
  muzzle(x, y, z, color = '#ffd27a') { this.burst(x, y, z, { n: 6, speed: 2.2, life: 0.22, s0: 0.35, s1: 0.05, c0: col(color, 1, 2), up: 0.2, tile: TILE.glow, g: 0 }); }
  explosion(x, z, r) {
    this.burst(x, 0.4, z, { n: 16, speed: 3.5 * r, life: 0.5, s0: 0.9, s1: 0.2, c0: col('#ffd36a', 1, 3), c1: col('#ff4a1a', 1, 1.5), up: 0.6, tile: TILE.flame, g: -1.5, drag: 0.9 });
    this.burst(x, 0.6, z, { alpha: true, n: 12, speed: 2.2 * r, life: 1.2, s0: 0.7, s1: 1.8, c0: col('#5a5550', 0.75), c1: col('#9a948c', 0), up: 0.8, tile: TILE.smoke, g: -1.2, drag: 0.92, vr: 1 });
    this.burst(x, 0.3, z, { alpha: true, n: 8, speed: 5, life: 0.8, s0: 0.14, c0: col('#5a4a3a', 1), tile: TILE.chunk, g: 14, drag: 0.98, vr: 10, fade: 0, up: 1.2 });
    this.rings.add({ x, y: 0.12, z, s0: 0.5, s1: r * 2.6, life: 0.45, c: col('#ffb060', 1, 1.6), ease: 1 });
    this.scorch.add({ x, y: 0.06, z, s0: r * 1.6, s1: r * 1.7, life: 6, c: col('#1a1410', 0.55), hold: 1 });
  }
  frost(x, y, z, r, freeze) {
    this.burst(x, y, z, { n: freeze ? 22 : 12, speed: 3 * r, life: 0.6, s0: 0.3, s1: 0.05, c0: col('#bff4ff', 1, 2), c1: col('#5ac8ff', 1, 1), tile: TILE.flake, g: 2, vr: 4, up: 0.4 });
    this.burst(x, 0.4, z, { alpha: true, n: 6, speed: 1.4 * r, life: 1.0, s0: 0.6, s1: 1.6, c0: col('#e8fbff', 0.5), c1: col('#bfefff', 0), tile: TILE.smoke, g: -0.3, up: 0.2 });
    this.rings.add({ x, y: 0.12, z, s0: 0.3, s1: r * 2.2, life: 0.5, c: col('#8fe8ff', 1, 1.4), ease: 1 });
  }
  zap(pts) {
    this.beams.add(pts, [0.7, 0.55, 1.0], 0.34, 0.24, 0.45);
    this.beams.add(pts, [0.85, 0.9, 1.0], 0.12, 0.18, 0.3);
    for (let k = 1; k < pts.length; k++) this.burst(pts[k].x, pts[k].y, pts[k].z, { n: 5, speed: 3, life: 0.3, s0: 0.25, c0: col('#d8c8ff', 1, 2.2), tile: TILE.star, g: 0 });
  }
  death(x, y, z, color, big = 1) {
    this.burst(x, y + 0.3 * big, z, { alpha: true, n: 8 * big, speed: 2 * big, life: 0.7, s0: 0.5 * big, s1: 1.1 * big, c0: col('#ffffff', 0.85), c1: col('#d8d2c8', 0), up: 0.6, tile: TILE.smoke, g: -1, drag: 0.9, vr: 2 });
    this.burst(x, y + 0.3 * big, z, { n: 8 * big, speed: 3.5 * big, life: 0.5, s0: 0.2, c0: col(color, 1, 1.8), up: 0.9, tile: TILE.dot, g: 9 });
  }
  coinPop(x, y, z) { this.burst(x, y, z, { n: 3, speed: 1.5, life: 0.4, s0: 0.3, s1: 0.05, c0: col('#ffe066', 1, 2.2), tile: TILE.glint, g: 0 }); }
  coinGet(x, y, z) { this.burst(x, y, z, { n: 4, speed: 2, life: 0.35, s0: 0.28, c0: col('#ffe680', 1, 2.5), tile: TILE.star, g: -2 }); }
  dust(x, z, r = 1.2) {
    this.burst(x, 0.2, z, { alpha: true, n: 14, speed: 2.6 * r, life: 0.9, s0: 0.45, s1: 1.2, c0: col('#d9c8a8', 0.7), c1: col('#e8dcc4', 0), up: 0.15, spreadY: 0.3, tile: TILE.smoke, g: -0.4, drag: 0.88, vr: 2 });
    this.rings.add({ x, y: 0.15, z, s0: 0.8, s1: 3.6 * r, life: 0.5, c: col('#fff0c0', 0.9, 1.2), ease: 1 });
  }
  sparkleUp(x, z, color, n = 24) {
    for (let i = 0; i < this.n(n); i++) {
      const a = R() * Math.PI * 2, r = 0.4 + R() * 0.9;
      this.add.spawn({ x: x + Math.cos(a) * r, y: 0.2 + R() * 0.5, z: z + Math.sin(a) * r, vx: 0, vy: 2 + R() * 2.5, vz: 0, life: 0.8 + R() * 0.6, s0: 0.28, s1: 0.05, c0: col(color, 1, 2.4), tile: TILE.star, g: -0.5, drag: 0.97, rot: R() * 6, vr: 3 });
    }
  }
  hammer(x, y, z) { this.burst(x, y, z, { n: 5, speed: 2.8, life: 0.3, s0: 0.14, c0: col('#ffd27a', 1, 2.5), tile: TILE.dot, g: 10, up: 1.2 }); }
  heal(x, y, z) { this.add.spawn({ x: x + (R() - 0.5) * 0.4, y, z: z + (R() - 0.5) * 0.4, vy: 1.2, life: 0.8, s0: 0.24, s1: 0.12, c0: col('#7dff8a', 1, 2), tile: TILE.plus, g: 0, drag: 0.97 }); }
  stomp(x, z, r) {
    this.rings.add({ x, y: 0.15, z, s0: 1, s1: r * 2.2, life: 0.7, c: col('#ffb060', 1, 1.6), ease: 1 });
    this.rings.add({ x, y: 0.15, z, s0: 0.5, s1: r * 1.6, life: 0.9, c: col('#ffffff', 0.6, 1.2), ease: 1 });
    this.burst(x, 0.3, z, { alpha: true, n: 20, speed: 4.5, life: 1.0, s0: 0.6, s1: 1.6, c0: col('#c8b8a0', 0.8), c1: col('#e0d4c0', 0), up: 0.1, spreadY: 0.2, tile: TILE.smoke, g: -0.2, drag: 0.9 });
    this.burst(x, 0.3, z, { alpha: true, n: 10, speed: 5, life: 0.9, s0: 0.18, c0: col('#6a5a48', 1), tile: TILE.chunk, g: 14, drag: 0.98, vr: 9, fade: 0, up: 1.3 });
  }
  stunStars(x, y, z) { this.burst(x, y, z, { n: 3, speed: 1.2, life: 0.6, s0: 0.22, c0: col('#ffe066', 1, 2), tile: TILE.star, g: 0, up: 0.1 }); }
  flame(x, y, z, dx, dz, range) {
    for (let i = 0; i < this.n(3); i++) {
      const sp = range * (2.2 + R() * 1.2), sx = (R() - 0.5) * 0.9, sz = (R() - 0.5) * 0.9;
      this.add.spawn({ x, y, z, vx: (dx + sx * 0.55) * sp, vy: 0.3 + R() * 0.8, vz: (dz + sz * 0.55) * sp, life: 0.42 + R() * 0.15, s0: 0.25, s1: 1.1, c0: col('#ffe08a', 1, 2.6), c1: col('#ff3a10', 1, 1.2), tile: TILE.flame, g: -2, drag: 0.93, rot: R() * 6, vr: 3 });
    }
    if (R() < 0.3) this.alpha.spawn({ x: x + dx * range * 0.8, y: y + 0.5, z: z + dz * range * 0.8, vx: dx, vy: 1.2, vz: dz, life: 1.0, s0: 0.5, s1: 1.4, c0: col('#3a3430', 0.4), c1: col('#6a6460', 0), tile: TILE.smoke, g: -0.5, drag: 0.95, vr: 1 });
  }
  burn(x, y, z) { this.add.spawn({ x: x + (R() - 0.5) * 0.4, y: y + R() * 0.4, z: z + (R() - 0.5) * 0.4, vy: 1.4, life: 0.4, s0: 0.25, s1: 0.05, c0: col('#ffb040', 1, 2.4), c1: col('#ff3010', 1, 1), tile: TILE.flame, g: -1 }); }
  frostMist(x, y, z) { this.add.spawn({ x: x + (R() - 0.5) * 0.5, y: y + R() * 0.5, z: z + (R() - 0.5) * 0.5, vy: 0.3, life: 0.6, s0: 0.16, s1: 0.04, c0: col('#c8f4ff', 1, 1.8), tile: TILE.flake, g: 0, vr: 2 }); }
  portal(x, y, z) { this.add.spawn({ x: x + (R() - 0.5) * 2, y: y + R() * 2.2, z: z + (R() - 0.5) * 0.4, vx: (R() - 0.5) * 0.4, vy: 0.5 + R(), vz: (R() - 0.5) * 0.4, life: 1.2, s0: 0.14, s1: 0.02, c0: col('#ff6ae0', 1, 2), c1: col('#7a4aff', 1, 1.5), tile: TILE.glow, g: -0.2 }); }
  leak(x, y, z) {
    this.burst(x, y, z, { n: 18, speed: 4, life: 0.6, s0: 0.35, c0: col('#ff5a4a', 1, 2.4), tile: TILE.star, g: 2 });
    this.rings.add({ x, y: 0.2, z, s0: 1, s1: 6, life: 0.6, c: col('#ff4a3a', 1, 1.5), ease: 1 });
  }
  mineCoin(x, y, z) { this.burst(x, y, z, { n: 6, speed: 1.8, life: 0.5, s0: 0.25, s1: 0.05, c0: col('#ffe066', 1, 2.4), tile: TILE.star, g: 2, up: 1 }); }
  summon(x, y, z) { this.burst(x, y, z, { n: 24, speed: 4, life: 0.8, s0: 0.5, s1: 0.1, c0: col('#ff4ad8', 1, 2.2), c1: col('#5a2aff', 1, 1), tile: TILE.glow, g: 0 }); }
  // ---- difficulty mechanics
  fuse(x, y, z) { this.add.spawn({ x, y, z, vx: (R() - 0.5) * 1.5, vy: 1 + R(), vz: (R() - 0.5) * 1.5, life: 0.25, s0: 0.16, s1: 0.02, c0: col('#ffd070', 1, 3), tile: TILE.star, g: 4 }); }
  fireTrail(x, y, z) {
    this.add.spawn({ x: x + (R() - 0.5) * 0.3, y: y + (R() - 0.5) * 0.3, z: z + (R() - 0.5) * 0.3, vy: 0.4, life: 0.4, s0: 0.55, s1: 0.1, c0: col('#ffd070', 1, 2.6), c1: col('#ff3010', 1, 1.2), tile: TILE.flame, g: -1, rot: R() * 6, vr: 4 });
  }
  bombBlast(x, y, z) {
    this.burst(x, y, z, { n: 18, speed: 4.5, life: 0.5, s0: 0.8, s1: 0.2, c0: col('#ffd36a', 1, 3), c1: col('#ff4a1a', 1, 1.5), up: 0.5, tile: TILE.flame, g: -1, drag: 0.9 });
    this.burst(x, y, z, { alpha: true, n: 12, speed: 2.5, life: 1.4, s0: 0.7, s1: 1.9, c0: col('#3a3634', 0.8), c1: col('#7a7470', 0), up: 0.9, tile: TILE.smoke, g: -1.4, drag: 0.92, vr: 1 });
    this.burst(x, y, z, { alpha: true, n: 10, speed: 5.5, life: 0.9, s0: 0.16, c0: col('#4a3a2a', 1), tile: TILE.chunk, g: 14, drag: 0.98, vr: 10, fade: 0, up: 1.1 });
    this.rings.add({ x, y: 0.14, z, s0: 0.6, s1: 4.5, life: 0.45, c: col('#ff8a40', 1, 1.6), ease: 1 });
  }
  brokenSmoke(x, y, z) {
    this.alpha.spawn({ x: x + (R() - 0.5) * 0.6, y, z: z + (R() - 0.5) * 0.6, vx: 0.35, vy: 1.4 + R() * 0.7, vz: 0.1, life: 2.0, s0: 0.5, s1: 1.8, c0: col('#24201e', 0.75), c1: col('#6a6460', 0), tile: TILE.smoke, g: -0.2, drag: 0.97, vr: 1 });
    if (R() < 0.35) this.add.spawn({ x: x + (R() - 0.5) * 0.5, y: y - 0.3, z: z + (R() - 0.5) * 0.5, vy: 1.2, life: 0.5, s0: 0.35, s1: 0.05, c0: col('#ffb040', 1, 2.4), c1: col('#ff3010', 1, 1), tile: TILE.flame, g: -1 });
  }
  sparks(x, y, z) { this.burst(x, y, z, { n: 5, speed: 3.5, life: 0.35, s0: 0.12, s1: 0.02, c0: col('#ffd070', 1, 3), tile: TILE.dot, g: 12, up: 0.9 }); }
  repair(x, z, top) {
    this.sparkleUp(x, z, '#6ee07a', 26);
    this.burst(x, top, z, { n: 10, speed: 3, life: 0.5, s0: 0.3, s1: 0.05, c0: col('#c8ffb0', 1, 2.4), tile: TILE.plus, g: -1, up: 0.6 });
    this.rings.add({ x, y: 0.2, z, s0: 0.6, s1: 3.6, life: 0.5, c: col('#6ee07a', 1, 1.6), ease: 1 });
  }
  chestDrop(x, z) {
    this.rings.add({ x, y: 0.15, z, s0: 0.3, s1: 2.6, life: 0.6, c: col('#ffd23a', 1, 1.8), ease: 1 });
    this.burst(x, 0.6, z, { n: 14, speed: 3, life: 0.6, s0: 0.3, s1: 0.05, c0: col('#ffe680', 1, 2.6), tile: TILE.star, g: 2, up: 1 });
  }
  chestOpen(x, z, color) {
    this.burst(x, 0.7, z, { n: 30, speed: 5, life: 0.9, s0: 0.4, s1: 0.05, c0: col('#fff2b0', 1, 3), c1: col(color, 1, 1.6), tile: TILE.star, g: 1, up: 1.2 });
    this.rings.add({ x, y: 0.15, z, s0: 0.5, s1: 6, life: 0.7, c: col(color, 1, 1.8), ease: 1 });
    this.sparkleUp(x, z, color, 30);
  }
  meteor(x, y, z) {
    this.beams.add([{ x: x - 2.2, y: y + 11, z: z - 1.2 }, { x, y, z }], [1.0, 0.45, 0.9], 0.5, 0.3, 0);
    this.beams.add([{ x: x - 2.2, y: y + 11, z: z - 1.2 }, { x, y, z }], [1.0, 0.9, 0.7], 0.18, 0.25, 0);
    this.burst(x, y + 0.3, z, { n: 12, speed: 4, life: 0.5, s0: 0.7, s1: 0.15, c0: col('#ffd0ff', 1, 3), c1: col('#ff4ad8', 1, 1.5), up: 0.7, tile: TILE.flame, g: -1, drag: 0.9 });
    this.rings.add({ x, y: 0.13, z, s0: 0.4, s1: 3, life: 0.4, c: col('#ff7ae8', 1, 1.8), ease: 1 });
  }
  rage(x, y, z) { this.add.spawn({ x: x + (R() - 0.5) * 0.9, y: y + R() * 0.5, z: z + (R() - 0.5) * 0.9, vy: 1.6, life: 0.6, s0: 0.22, s1: 0.04, c0: col('#ff8a3a', 1, 2.6), tile: TILE.flame, g: -0.5 }); }
  haste(x, z) { this.add.spawn({ x: x + (R() - 0.5) * 0.4, y: 0.25 + R() * 0.4, z: z + (R() - 0.5) * 0.4, vy: 0.4, life: 0.45, s0: 0.22, s1: 0.03, c0: col('#9dffa8', 1, 2.2), tile: TILE.glow, g: 0 }); }
  shieldPop(x, y, z) { this.burst(x, y, z, { n: 18, speed: 4, life: 0.45, s0: 0.25, s1: 0.04, c0: col('#ffe680', 1, 2.6), tile: TILE.glint, g: 2, up: 0.4 }); }
  // ambient weather around the focus point
  ambient(kind, fx, fz, dt, half) {
    const R2 = () => (R() - 0.5) * half * 2.2;
    const rate = { pollen: 6, snow: 40, leaves: 6, rain: 90, dust: 8, fireflies: 7, embers: 18, motes: 10 }[kind] || 0;
    let n = rate * dt * (0.4 + this.scale * 0.6);
    while (n > 0) {
      if (n < 1 && R() > n) break;
      n -= 1;
      const x = fx + R2(), z = fz + R2() * 0.8;
      if (kind === 'snow') this.alpha.spawn({ x, y: 7, z, vx: 0.4, vy: -1.4, vz: 0.2, life: 5, s0: 0.12, tile: TILE.flake, c0: [1, 1, 1, 0.9], g: 0, drag: 1, vr: 1, fade: 1 });
      else if (kind === 'rain') this.alpha.spawn({ x, y: 8, z, vx: -1, vy: -16, vz: 0.5, life: 0.55, s0: 0.28, tile: TILE.drop, c0: [0.8, 0.88, 1, 0.28], g: 0, drag: 1, fade: 1 });
      else if (kind === 'leaves') this.alpha.spawn({ x, y: 6, z, vx: 0.8, vy: -0.9, vz: 0.3, life: 6, s0: 0.2, tile: TILE.leaf, c0: col(['#e0662d', '#f2b33a', '#c9452a'][Math.floor(R() * 3)], 1), g: 0, drag: 1, vr: 2.5, fade: 1 });
      else if (kind === 'pollen') this.add.spawn({ x, y: 0.5 + R() * 2.5, z, vx: 0.3, vy: 0.1, vz: 0.1, life: 4, s0: 0.08, tile: TILE.glow, c0: [1, 0.95, 0.7, 0.7], g: 0, drag: 1 });
      else if (kind === 'dust') this.alpha.spawn({ x, y: 0.3 + R() * 1.5, z, vx: 1.5, vy: 0.05, vz: 0.4, life: 3, s0: 0.5, s1: 1.2, tile: TILE.smoke, c0: [0.95, 0.85, 0.65, 0.12], g: 0, drag: 1, vr: 0.5 });
      else if (kind === 'fireflies') this.add.spawn({ x, y: 0.4 + R() * 1.8, z, vx: (R() - 0.5) * 0.5, vy: (R() - 0.5) * 0.3, vz: (R() - 0.5) * 0.5, life: 4, s0: 0.16, tile: TILE.glow, c0: [0.8, 1, 0.4, 1], g: 0, drag: 1 });
      else if (kind === 'embers') this.add.spawn({ x, y: 0.2, z, vx: (R() - 0.5) * 0.6, vy: 1 + R() * 1.6, vz: (R() - 0.5) * 0.6, life: 3, s0: 0.1, s1: 0.02, tile: TILE.glow, c0: [1, 0.55, 0.15, 1], g: -0.1, drag: 1 });
      else if (kind === 'motes') this.add.spawn({ x, y: 0.4 + R() * 3, z, vx: 0, vy: 0.3, vz: 0, life: 4, s0: 0.1, tile: TILE.star, c0: [0.8, 0.6, 1, 1], g: 0, drag: 1, vr: 1 });
    }
  }
}
export { col as fxColor };
