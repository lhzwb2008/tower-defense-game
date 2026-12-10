// Draws simulation entities: instanced enemies, health bars, coins, projectiles, shields, hero, towers.
import * as THREE from 'three';
import { buildCreatureGeo, CREATURE_PARAMS, ENEMY_SCALE, buildHero } from './models/creatures.js';
import { buildTower } from './models/towers.js';
import { coinGeo, projectileGeo, chestGeo } from './models/props.js';
import { creatureMat, vcMat, U } from './materials.js';
import { TOWERS, ENEMIES, CHIEF } from '../core/defs.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

// ---------------------------------------------------------------- enemies
// skin: { type: look } draws an enemy as another one (the December tutorial: slimes as gingerbread men)
export class EnemyLayer {
  constructor(scene, lay, skin = null) {
    this.scene = scene;
    this.lay = lay;
    this.look = skin ? (e) => skin[e.type] || e.type : (e) => e.type;
    this.types = new Map();
    this.dying = [];
  }
  ensure(type, need) {
    let T = this.types.get(type);
    if (T && T.cap >= need) return T;
    const cap = Math.max(16, Math.ceil(need * 1.5));
    if (!T) {
      const geo = buildCreatureGeo(type);
      const prm = CREATURE_PARAMS[type];
      const cm = creatureMat(prm);
      T = { geo, ...cm, prm, cap: 0, mesh: null, attr: null };
      this.types.set(type, T);
    } else { this.scene.remove(T.mesh); T.mesh.dispose(); }
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    T.geo.setAttribute('iAnim', attr);
    const mesh = new THREE.InstancedMesh(T.geo, T.mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = T.depth;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    for (let i = 0; i < cap; i++) mesh.setColorAt(i, _c.setRGB(1, 1, 1));
    mesh.count = 0;
    this.scene.add(mesh);
    T.mesh = mesh; T.attr = attr; T.cap = cap;
    return T;
  }
  kill(e) {
    this.dying.push({ type: this.look(e), x: e.x, y: this.yOf(e), z: e.z, yaw: e.vyaw ?? Math.atan2(e.dx, e.dz), s: this.scaleOf(e), t: 0, elite: e.elite, ph: e.dist });
  }
  yOf(e) { return e.flying ? e.y : this.lay.heightAt(e.x, e.z); }
  // a level's own boss types are modelled at size; grown ordinary enemies acting as chiefs are scaled up
  scaleOf(e) { return (ENEMY_SCALE[this.look(e)] || 1) * (e.elite ? 1.22 : 1) * (e.chief && !e.def.rank ? CHIEF[e.chief].size : 1); }
  update(dt, enemies, time) {
    const counts = new Map();
    for (const e of enemies) if (e.alive) counts.set(this.look(e), (counts.get(this.look(e)) || 0) + 1);
    for (const d of this.dying) counts.set(d.type, (counts.get(d.type) || 0) + 1);
    for (const [type, n] of counts) this.ensure(type, n);
    for (const T of this.types.values()) T.n = 0;
    for (const e of enemies) {
      if (!e.alive) continue;
      const T = this.types.get(this.look(e)), P = T.prm;
      const want = Math.atan2(e.dx, e.dz);
      if (e.vyaw == null) e.vyaw = want;
      let d = want - e.vyaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      e.vyaw += d * Math.min(1, dt * 9);
      e.age = (e.age || 0) + dt;
      const spawn = Math.min(1, e.age / 0.35);
      const pop = spawn < 1 ? 0.3 + 0.7 * (1 - Math.pow(1 - spawn, 3)) : 1;
      const ph = P.flap ? time * (P.flapRate || (e.type === 'dragon' ? 2.6 : 7.5)) + e.phase : e.dist * P.step + e.phase;
      let y = this.yOf(e);
      if (!P.flap) y += Math.abs(Math.sin(ph)) * P.bob;
      // underground (burrow): sink, coming up again smoothly
      e.sink = (e.sink || 0) + ((e.hidden ? 1 : 0) - (e.sink || 0)) * Math.min(1, dt * 10);
      y -= e.sink * e.def.h * 1.4;
      const s = this.scaleOf(e) * pop;
      _q.setFromAxisAngle(_up, e.vyaw);
      _p.set(e.x, y, e.z); _s.set(s, s, s);
      _m.compose(_p, _q, _s);
      const i = T.n++;
      T.mesh.setMatrixAt(i, _m);
      const a = T.attr.array;
      a[i * 4] = e.stunT > 0 && !e.frozen ? ph : ph;
      a[i * 4 + 1] = e.flash;
      a[i * 4 + 2] = e.frozen > 0 ? 2 : e.slowT > 0 ? 1 : 0;
      a[i * 4 + 3] = e.burnT > 0 ? 1 : 0;
      T.mesh.setColorAt(i, e.enraged ? _c.setRGB(1.5, 0.6, 0.5) : e.def.stealth && !e.seenBy ? _c.setRGB(0.6, 0.65, 0.75) : e.def.rank ? _c.setRGB(1, 1, 1) : e.chief ? (e.chief === 'king' ? _c.setRGB(1.35, 0.75, 1.3) : _c.setRGB(1.3, 0.8, 0.7)) : e.elite ? _c.setRGB(1.25, 1.05, 0.55) : _c.setRGB(1, 1, 1));
    }
    for (let k = this.dying.length - 1; k >= 0; k--) {
      const d = this.dying[k];
      d.t += dt;
      if (d.t > 0.32) { this.dying.splice(k, 1); continue; }
      const T = this.types.get(d.type);
      const u = d.t / 0.32;
      const s = d.s * (1 + u * 0.35) * (1 - u * u);
      _q.setFromAxisAngle(_up, d.yaw);
      _p.set(d.x, d.y + u * 0.2, d.z); _s.set(s * (1 + u * 0.4), s * (1 - u * 0.5), s * (1 + u * 0.4));
      _m.compose(_p, _q, _s);
      const i = T.n++;
      T.mesh.setMatrixAt(i, _m);
      const a = T.attr.array;
      a[i * 4] = d.ph; a[i * 4 + 1] = 1; a[i * 4 + 2] = 0; a[i * 4 + 3] = 0;
      T.mesh.setColorAt(i, _c.setRGB(1, 1, 1));
    }
    for (const T of this.types.values()) {
      T.mesh.count = T.n;
      T.mesh.instanceMatrix.needsUpdate = true;
      if (T.mesh.instanceColor) T.mesh.instanceColor.needsUpdate = true;
      T.attr.needsUpdate = true;
    }
  }
  dispose() { for (const T of this.types.values()) { T.mesh.dispose(); T.geo.dispose(); T.mat.dispose(); T.depth.dispose(); } }
}

// ---------------------------------------------------------------- health bars
export class HealthBars {
  constructor(scene, max = 300, skin = null) {
    this.skin = skin; // see EnemyLayer
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.index = q.index; geo.attributes.position = q.attributes.position; geo.attributes.uv = q.attributes.uv;
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aDat = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iDat', this.aDat);
    geo.instanceCount = 0;
    this.max = max;
    const mat = new THREE.ShaderMaterial({
      vertexShader: `attribute vec3 iPos; attribute vec4 iDat; varying vec2 vUv; varying vec4 vD;
        void main(){ vUv = uv; vD = iDat;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 wp = iPos + right * position.x * iDat.y + up * position.y * 0.13 * (0.7 + iDat.y * 0.3);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vD;
        void main(){
          vec2 p = vUv; float r = vD.x;
          float border = step(p.x, 0.03) + step(0.97, p.x) + step(p.y, 0.14) + step(0.86, p.y);
          vec3 fill = mix(vec3(1.0, 0.25, 0.2), vec3(0.35, 0.95, 0.3), smoothstep(0.25, 0.7, r));
          if (vD.z > 0.5 && vD.z < 1.5) fill = vec3(1.0, 0.8, 0.2);
          if (vD.z > 1.5) fill = vec3(0.45, 0.75, 1.0);
          vec3 c = p.x < r ? fill * (0.85 + 0.3 * p.y) : vec3(0.08, 0.06, 0.08);
          c = mix(c, vec3(0.02), clamp(border, 0.0, 1.0));
          gl_FragColor = vec4(c, vD.w);
        }`,
      transparent: true, depthWrite: false, depthTest: true,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.geo = geo;
    scene.add(this.mesh);
  }
  update(enemies, lay) {
    let n = 0;
    const P = this.aPos.array, D = this.aDat.array;
    for (const e of enemies) {
      if (!e.alive || e.hp >= e.maxHp - 0.01 || e.big || n >= this.max) continue;
      const k = this.skin?.[e.type] || e.type;
      const y = (e.flying ? e.y : lay.heightAt(e.x, e.z)) + ENEMIES[k].h * (ENEMY_SCALE[k] || 1) * (e.elite ? 1.22 : 1) + 0.3;
      P[n * 3] = e.x; P[n * 3 + 1] = y; P[n * 3 + 2] = e.z;
      D[n * 4] = Math.max(0, e.hp / e.maxHp);
      D[n * 4 + 1] = e.def.r > 0.6 ? 1.2 : 0.8;
      D[n * 4 + 2] = e.elite ? 1 : e.type === 'warden' ? 2 : 0;
      D[n * 4 + 3] = 0.95;
      n++;
    }
    this.geo.instanceCount = n;
    this.aPos.needsUpdate = this.aDat.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- coins
export class CoinLayer {
  constructor(scene, max = 700) {
    this.mesh = new THREE.InstancedMesh(coinGeo(), vcMat({ rough: 0.28, metal: 0.85, flat: false, env: 1.4 }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.max = max;
    scene.add(this.mesh);
  }
  update(coins, time) {
    let n = 0;
    for (let i = 0; i < coins.length && n < this.max; i++) {
      const c = coins[i];
      const spin = time * 4 + i * 0.7;
      const flying = c.st >= 2;
      const bob = c.st === 1 ? 0.12 + Math.sin(time * 3 + i) * 0.06 : 0;
      _e.set(0, spin, 0);
      _q.setFromEuler(_e);
      const s = flying ? 0.85 : c.v >= 10 ? 1.35 : 1;
      _p.set(c.x, c.y + bob, c.z); _s.set(s, s, s);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(n++, _m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- projectiles
export class ProjectileLayer {
  constructor(scene) {
    this.kinds = {};
    const mat = vcMat({ rough: 0.6 });
    for (const k of ['arrow', 'bolt', 'shell', 'frost', 'wrench', 'bomb', 'fireball']) {
      const m = new THREE.InstancedMesh(projectileGeo(k), mat, 256);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = k === 'shell' || k === 'bolt' || k === 'bomb';
      scene.add(m);
      this.kinds[k] = { mesh: m, n: 0 };
    }
    this.dir = new THREE.Vector3();
  }
  update(projectiles, time, fx) {
    for (const k in this.kinds) this.kinds[k].n = 0;
    for (const pr of projectiles) {
      const K = this.kinds[pr.kind];
      if (!K || K.n >= 256) continue;
      let dx, dy, dz;
      if (pr.kind === 'shell' || pr.kind === 'bomb' || pr.kind === 'fireball') { dx = pr.x - (pr.px ?? pr.x0); dy = pr.y - (pr.py ?? pr.y0); dz = pr.z - (pr.pz ?? pr.z0); pr.px = pr.x; pr.py = pr.y; pr.pz = pr.z; }
      else { dx = pr.vx ?? pr.tx - pr.x; dy = pr.vy ?? 0; dz = pr.vz ?? pr.tz - pr.z; }
      this.dir.set(dx, dy, dz);
      if (this.dir.lengthSq() < 1e-6) this.dir.set(0, 0, 1);
      this.dir.normalize();
      _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.dir);
      if (pr.kind === 'wrench' || pr.kind === 'bomb') { _e.set(time * (pr.kind === 'bomb' ? 9 : 18), 0, 0); _q.multiply(new THREE.Quaternion().setFromEuler(_e)); }
      const s = pr.kind === 'bolt' && pr.lv >= 2 ? 1.25 : pr.kind === 'fireball' ? 1 + Math.sin(time * 30) * 0.12 : 1;
      _p.set(pr.x, pr.y, pr.z); _s.set(s, s, s);
      _m.compose(_p, _q, _s);
      K.mesh.setMatrixAt(K.n++, _m);
      if (fx) {
        if (pr.kind === 'frost' && Math.random() < 0.6) fx.add.spawn({ x: pr.x, y: pr.y, z: pr.z, life: 0.3, s0: 0.22, s1: 0.02, c0: [0.6, 0.9, 1.2, 1], tile: 0, g: 0 });
        else if (pr.kind === 'bolt') fx.add.spawn({ x: pr.x, y: pr.y, z: pr.z, life: 0.22, s0: 0.2, s1: 0.02, c0: [1.4, 1.1, 0.5, 0.8], tile: 0, g: 0 });
        else if (pr.kind === 'shell' && Math.random() < 0.5) fx.alpha.spawn({ x: pr.x, y: pr.y, z: pr.z, vy: 0.3, life: 0.5, s0: 0.15, s1: 0.4, c0: [0.5, 0.48, 0.45, 0.5], tile: 3, g: 0 });
        else if (pr.kind === 'bomb') fx.fuse(pr.x, pr.y + 0.3, pr.z);
        else if (pr.kind === 'fireball') fx.fireTrail(pr.x, pr.y, pr.z);
      }
    }
    for (const k in this.kinds) { const K = this.kinds[k]; K.mesh.count = K.n; K.mesh.instanceMatrix.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- warden shields, shaman auras, elite affixes
const AFFIX_RGB = { swift: [0.35, 1.3, 1.6], regen: [0.35, 1.5, 0.45], unstop: [1.7, 0.45, 0.2] };
function bubbleMat(rgb) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vP = position; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), vV)), 2.5); float hex = 0.6 + 0.4 * sin(vP.y * 30.0 + uTime * 3.0) * sin(atan(vP.z, vP.x) * 9.0); gl_FragColor = vec4(vec3(${rgb.join(',')}) * (f * 1.8 + 0.08) * hex, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
export class AuraLayer {
  constructor(scene) {
    const mk = (geo, mat, n, order) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.count = 0; m.renderOrder = order;
      scene.add(m);
      return m;
    };
    this.shields = mk(new THREE.IcosahedronGeometry(0.75, 2), bubbleMat([0.35, 0.65, 1.0]), 128, 12);
    this.gold = mk(new THREE.IcosahedronGeometry(1, 2), bubbleMat([1.3, 0.95, 0.25]), 64, 12);
    const ringGeo = new THREE.RingGeometry(0.85, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.4, 0.45), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rings = mk(ringGeo, ringMat, 64, 6);
    const aGeo = new THREE.RingGeometry(0.7, 1.0, 28);
    aGeo.rotateX(-Math.PI / 2);
    this.affix = mk(aGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }), 128, 6);
    for (let i = 0; i < 128; i++) this.affix.setColorAt(i, _c.setRGB(1, 1, 1));
  }
  update(enemies, lay, time) {
    let ns = 0, nr = 0, ng = 0, na = 0;
    _q.identity();
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.affix) {
        const k = (ENEMY_SCALE[e.type] || 1) * 1.22;
        const gy = e.flying ? e.y - 0.4 : lay.heightAt(e.x, e.z) + 0.07;
        let rr = Math.max(0.55, e.def.r * 1.5) * k;
        for (const a of e.affix) {
          const rgb = AFFIX_RGB[a];
          if (!rgb || na >= 128) continue;
          const pulse = a === 'swift' ? 1 + ((time * 2.2 + e.id * 0.37) % 1) * 0.35 : 1 + Math.sin(time * 5 + e.id) * 0.06;
          _p.set(e.x, gy, e.z); _s.set(rr * pulse, 1, rr * pulse);
          _m.compose(_p, _q, _s);
          this.affix.setMatrixAt(na, _m);
          this.affix.setColorAt(na++, _c.setRGB(rgb[0], rgb[1], rgb[2]));
          rr *= 1.25;
        }
        if (e.shield > 0 && ng < 64) {
          const r = Math.max(e.def.r * 1.25, e.def.h * 0.55) * k * (0.85 + 0.15 * e.shield / e.maxShield);
          const y = (e.flying ? e.y : lay.heightAt(e.x, e.z)) + e.def.h * 0.42 * k;
          _p.set(e.x, y, e.z); _s.set(r, r * 1.05, r);
          _m.compose(_p, _q, _s);
          this.gold.setMatrixAt(ng++, _m);
        }
      }
      if (e.type === 'warden' && ns < 128) {
        const k = ENEMY_SCALE.warden * (e.elite ? 1.22 : 1);
        const y = lay.heightAt(e.x, e.z) + 0.62 * k;
        const s = k * (1 + Math.sin(time * 4 + e.id) * 0.03);
        _p.set(e.x, y, e.z); _s.set(s, s * 1.05, s);
        _m.compose(_p, _q, _s);
        this.shields.setMatrixAt(ns++, _m);
      }
      if (e.def.heal && nr < 64) {
        const r = e.def.heal.r * (0.92 + Math.sin(time * 3 + e.id) * 0.08);
        _p.set(e.x, lay.heightAt(e.x, e.z) + 0.08, e.z); _s.set(r, 1, r);
        _m.compose(_p, _q, _s);
        this.rings.setMatrixAt(nr++, _m);
      }
    }
    this.shields.count = ns; this.rings.count = nr; this.gold.count = ng; this.affix.count = na;
    this.shields.instanceMatrix.needsUpdate = this.rings.instanceMatrix.needsUpdate = true;
    this.gold.instanceMatrix.needsUpdate = this.affix.instanceMatrix.needsUpdate = true;
    if (this.affix.instanceColor) this.affix.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- loot chests
export class ChestLayer {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(chestGeo(), vcMat({ rough: 0.55, metal: 0.2, flat: false }), 16);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    const beam = new THREE.CylinderGeometry(0.42, 0.62, 7, 18, 1, true);
    beam.translate(0, 3.5, 0);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
      // clamp before pow: interpolated uv can exceed 1 at the top edge, and pow(negative) is NaN, which bloom smears into black blocks
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float h = clamp(1.0 - vUv.y, 0.0, 1.0); float a = h * h * (0.55 + 0.45 * sin(vUv.x * 40.0 + uTime * 4.0)); gl_FragColor = vec4(vec3(1.4, 1.05, 0.35) * a * 0.6, 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.beams = new THREE.InstancedMesh(beam, beamMat, 16);
    this.beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beams.frustumCulled = false;
    this.beams.count = 0;
    this.beams.renderOrder = 8;
    scene.add(this.mesh, this.beams);
  }
  update(chests, lay, time) {
    let n = 0;
    for (const c of chests) {
      if (n >= 16) break;
      const y = lay.heightAt(c.x, c.z);
      const pop = Math.min(1, c.t / 0.35);
      const left = c.life - c.t;
      const blink = left < 5 && Math.sin(time * 18) > 0 ? 0.82 : 1;
      const s = (0.4 + 0.6 * (1 - Math.pow(1 - pop, 3))) * blink;
      _e.set(0, time * 0.8 + c.id, 0);
      _q.setFromEuler(_e);
      _p.set(c.x, y + 0.08 + Math.abs(Math.sin(time * 3 + c.id)) * 0.18, c.z); _s.set(s, s, s);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      _q.identity(); _p.set(c.x, y, c.z); _s.set(1, pop, 1);
      _m.compose(_p, _q, _s);
      this.beams.setMatrixAt(n++, _m);
    }
    this.mesh.count = this.beams.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.beams.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- hero
export class HeroView {
  constructor(scene) {
    this.h = buildHero();
    scene.add(this.h.root);
    const ringGeo = new THREE.RingGeometry(0.42, 0.52, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.4), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.ring.renderOrder = 6;
    scene.add(this.ring);
    this.t = 0;
    this.throwT = 0;
    this.lastSwing = 0;
    this.cheer = 0;
  }
  update(dt, b, lay, fx, onHammer) {
    const h = this.h;
    this.t += dt;
    const y = lay.heightAt(b.x, b.z);
    h.root.position.set(b.x, y, b.z);
    h.root.rotation.y = b.dir;
    this.ring.position.set(b.x, y + 0.06, b.z);
    const sp = Math.hypot(b.vx, b.vz);
    const run = Math.min(1, sp / 4);
    const ph = this.t * 13;
    let legA = 0, armL = 0, armR = 0, bob = 0, lean = 0, headX = 0;
    if (b.state === 'build') {
      const sw = (this.t * 2.6) % 1;
      const k = sw < 0.6 ? sw / 0.6 : 1 - (sw - 0.6) / 0.4;
      armR = -2.3 + k * 2.6;
      armL = -0.5;
      lean = 0.15 + k * 0.1;
      if (this.lastSwing < 0.6 && sw >= 0.6) onHammer && onHammer();
      this.lastSwing = sw;
      bob = Math.sin(this.t * 16) * 0.01;
    } else {
      legA = Math.sin(ph) * 0.9 * run;
      armL = -Math.sin(ph) * 0.8 * run;
      armR = Math.sin(ph) * 0.8 * run;
      bob = Math.abs(Math.sin(ph)) * 0.08 * run + Math.sin(this.t * 2.4) * 0.012 * (1 - run);
      lean = run * 0.18;
      this.lastSwing = 0;
    }
    if (this.throwT > 0) { this.throwT -= dt; const k = this.throwT / 0.25; armR = -2.6 * k; }
    if (this.cheer > 0) { this.cheer -= dt; armL = armR = -2.8; bob = Math.abs(Math.sin(this.t * 10)) * 0.25; }
    h.legL.rotation.x = legA; h.legR.rotation.x = -legA;
    h.armL.rotation.x = armL; h.armR.rotation.x = armR;
    h.body.position.y = bob;
    h.body.rotation.x = lean;
    h.head.rotation.x = headX - lean * 0.5;
  }
  throw() { this.throwT = 0.25; }
}

// ---------------------------------------------------------------- towers
export class TowerViews {
  constructor(scene, lay) {
    this.scene = scene;
    this.lay = lay;
    this.views = new Map();
  }
  set(pad, fx, isUpgrade) {
    const old = this.views.get(pad.id);
    if (old) this.scene.remove(old.group);
    const t = pad.tower;
    const model = buildTower(pad.t, t.lv);
    model.group.position.set(pad.x, this.lay.heightAt(pad.x, pad.z) + 0.12, pad.z);
    this.scene.add(model.group);
    const v = { ...model, pad, lv: t.lv, born: 0, recoil: 0, isUp: isUpgrade, yaw: t.angle };
    if (v.head) v.head.rotation.y = t.angle;
    this.views.set(pad.id, v);
    return v;
  }
  remove(pad) { const v = this.views.get(pad.id); if (v) { this.scene.remove(v.group); this.views.delete(pad.id); } }
  shoot(pad) { const v = this.views.get(pad.id); if (v) v.recoil = 1; }
  muzzle(pad) {
    const v = this.views.get(pad.id);
    if (!v) return { x: pad.x, y: 2.5, z: pad.z };
    const a = pad.tower.angle;
    const fwd = pad.t === 'cannon' ? 0.75 : pad.t === 'ballista' ? 0.9 : pad.t === 'flame' ? 0.65 : 0;
    return { x: pad.x + Math.sin(a) * fwd, y: v.muzzleY + 0.12, z: pad.z + Math.cos(a) * fwd };
  }
  update(dt, time, fx) {
    for (const v of this.views.values()) {
      const t = v.pad.tower;
      v.born += dt;
      const b = Math.min(1, v.born / (v.isUp ? 0.35 : 0.6));
      const e = v.isUp ? 1 + Math.sin(b * Math.PI) * 0.18 : b < 1 ? (1 - Math.pow(1 - b, 3)) * (1 + Math.sin(b * Math.PI) * 0.25) : 1;
      v.group.scale.set(v.isUp ? e : 0.6 + 0.4 * e, e, v.isUp ? e : 0.6 + 0.4 * e);
      if (v.head) {
        let d = t.angle - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        v.yaw += d * Math.min(1, dt * 14);
        v.head.rotation.y = v.yaw;
      }
      if (v.barrel) { v.recoil = Math.max(0, v.recoil - dt * 4); v.barrel.position.z = -v.recoil * 0.22; }
      // broken towers lean over, smoke and spark until the builder repairs them
      v.tilt = (v.tilt || 0) + ((t.broken ? 1 : 0) - (v.tilt || 0)) * Math.min(1, dt * 7);
      v.group.rotation.z = v.tilt * 0.2 * (v.pad.i % 2 ? 1 : -1);
      v.group.rotation.x = v.tilt * 0.1;
      if (t.broken) {
        if (Math.random() < dt * 10) fx.brokenSmoke(v.pad.x, v.muzzleY + 0.1, v.pad.z);
        if (Math.random() < dt * 3) fx.sparks(v.pad.x, v.muzzleY - 0.2, v.pad.z);
      }
      if (v.spin) {
        v.spin.rotation.y += dt * (t.stunT > 0 || t.broken ? 0.2 : 1.6);
        v.spin.position.y = v.spinY + Math.sin(time * 2 + v.pad.i) * 0.08;
        const pulse = v.recoil > 0 ? 1 + v.recoil * 0.25 : 1;
        v.spin.scale.setScalar(pulse);
        v.recoil = Math.max(0, v.recoil - dt * 3);
      }
      if (t.stunT > 0 && Math.random() < dt * 6) fx.stunStars(v.pad.x, v.muzzleY + 0.6, v.pad.z);
      if (t.firing && v.pad.t === 'flame') {
        const m = this.muzzle(v.pad);
        fx.flame(m.x, m.y - 0.15, m.z, Math.sin(v.yaw), Math.cos(v.yaw), TOWERS.flame.levels[t.lv].range / 4.2);
      }
    }
  }
  clear() { for (const v of this.views.values()) this.scene.remove(v.group); this.views.clear(); }
}

// ---------------------------------------------------------------- range ring (shown while on a pad)
export class RangeRing {
  constructor(scene) {
    const geo = new THREE.RingGeometry(0.985, 1.0, 96);
    geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 7;
    const fill = new THREE.CircleGeometry(1, 64);
    fill.rotateX(-Math.PI / 2);
    this.fillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.fill = new THREE.Mesh(fill, this.fillMat);
    this.fill.renderOrder = 6;
    scene.add(this.mesh, this.fill);
    this.a = 0;
    this.r = 6;
  }
  update(dt, pad, range, color) {
    const on = !!pad;
    this.a += ((on ? 1 : 0) - this.a) * Math.min(1, dt * 8);
    if (on) {
      this.r += (range - this.r) * Math.min(1, dt * 10);
      this.mesh.position.set(pad.x, 0.1, pad.z);
      this.fill.position.set(pad.x, 0.09, pad.z);
      this.mat.color.set(color).multiplyScalar(1.6);
      this.fillMat.color.set(color);
    }
    this.mesh.scale.set(this.r, 1, this.r);
    this.fill.scale.set(this.r, 1, this.r);
    this.mat.opacity = this.a * 0.9;
    this.fillMat.opacity = this.a * 0.08;
    this.mesh.visible = this.fill.visible = this.a > 0.01;
  }
}
export { ENEMIES };
