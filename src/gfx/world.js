// Builds the 3D level: floating island terrain, cliffs, water, cloud sea, decor, castle, portals, pads.
import * as THREE from 'three';
import { THEMES } from './themes.js';
import { vcMat, swayMat, holoMat, U } from './materials.js';
import { GeoBuilder } from './geo.js';
import { castleGeo, castleFlagGeo, stallGeo, itemGeo, refreshGeo, coreGeo, portalGeo, padGeo, padRingGeo, treeGeo, rockGeo, bushGeo, flowerGeo, grassGeo, pebbleGeo, propGeo } from './models/props.js';
import { towerGeometry } from './models/towers.js';
import { TOWERS } from '../core/defs.js';
import { WATER_Y, PAD_R } from '../core/layout.js';
import { ITEMS, ITEM_ORDER } from '../core/defs.js';
import { badge, setBadge, svgUrl } from './badges.js';
import { ITEM_ICON, ICON } from '../ui/icons.js';
import { fbm, RNG, smoothstep, clamp } from '../core/rng.js';

const PI = Math.PI;
const C = (h) => new THREE.Color(h);

export class World {
  // opts.portraits: tower portraits (ui.portraits.tower) for the choice badges
  constructor(gfx, lay, q, opts = {}) {
    this.gfx = gfx;
    this.portraits = opts.portraits || {};
    this.lay = lay;
    this.q = q;
    this.L = lay.L;
    this.theme = THEMES[this.L.theme] || THEMES.meadow;
    this.scene = new THREE.Scene();
    this.disposables = [];
    this.anim = [];
    this.buildLights();
    this.buildSky();
    this.buildTerrain();
    this.buildCliffs();
    this.buildPathRibbon();
    this.buildWater();
    this.buildClouds();
    this.buildDecor();
    this.buildCastle();
    this.buildPortals();
    this.buildPads();
    this.buildAirLanes();
  }

  track(o) { this.disposables.push(o); return o; }

  // ---------------------------------------------------------------- lighting & sky
  buildLights() {
    const T = this.theme;
    const sun = (this.sun = new THREE.DirectionalLight(C(T.sun[0]), T.sun[1]));
    this.sunDir = new THREE.Vector3(...T.sunDir).normalize();
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.q.shadow, this.q.shadow);
    const sc = sun.shadow.camera;
    sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);
    const hemi = (this.hemi = new THREE.HemisphereLight(C(T.hemi[0]), C(T.hemi[1]), T.hemi[2]));
    this.scene.add(hemi);
    // small procedural environment for reflections on metal/coins
    const env = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(10, 24, 12);
    const top = C(T.sky[0]), bot = C(T.hemi[1]), mid = C(T.fog);
    const cols = [];
    const p = skyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10;
      const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(bot, -y);
      cols.push(c.r, c.g, c.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    env.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: C(T.sun[0]).multiplyScalar(6) }));
    sunBall.position.copy(this.sunDir).multiplyScalar(8);
    env.add(sunBall);
    const pm = new THREE.PMREMGenerator(this.gfx.renderer);
    this.envTex = pm.fromScene(env, 0.02).texture;
    pm.dispose();
    skyGeo.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.55;
  }

  buildSky() {
    const T = this.theme;
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 256;
    const ctx = cv.getContext('2d');
    const gr = ctx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.55, T.sky[1]); gr.addColorStop(1, T.fog);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 256);
    const tex = this.track(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = tex;
    this.skyCanvas = cv; this.skyTex = tex;
    this.scene.fog = new THREE.Fog(C(T.fog), 40, 95);
  }

  // ---------------------------------------------------------------- terrain
  buildTerrain() {
    const { W, H, lay } = this;
    const T = this.theme;
    const step = 0.5;
    const nx = Math.round(W / step) + 1, nz = Math.round(H / step) + 1;
    this.nx = nx; this.nz = nz;
    const pos = new Float32Array(nx * nz * 3), colA = new Float32Array(nx * nz * 3);
    const g0 = C(T.grass[0]), g1 = C(T.grass[1]), g2 = C(T.grass[2]);
    const d0 = C(T.dirt[0]), d1 = C(T.dirt[1]);
    const sand = C(T.dirt[0]).lerp(C('#fff4d6'), 0.35);
    const rim = C(T.grass[2]).multiplyScalar(0.8);
    const trees = lay.decor.filter((d) => d.k === 'tree');
    const seed = lay.seed;
    const R = 1.6;
    const tmp = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let x = i * step, z = j * step;
      // round the island corners
      const cx = clamp(x, R, W - R), cz = clamp(z, R, H - R);
      const dx = x - cx, dz = z - cz, dd = Math.hypot(dx, dz);
      if (dd > R) { x = cx + (dx / dd) * R; z = cz + (dz / dd) * R; }
      const h = lay.heightAt(x, z);
      const k = (j * nx + i) * 3;
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      // color
      const n1 = fbm(x * 0.18, z * 0.18, seed + 5, 3), n2 = fbm(x * 0.9, z * 0.9, seed + 6, 2);
      tmp.copy(g0).lerp(g1, smoothstep(0.35, 0.7, n1));
      tmp.lerp(g2, smoothstep(0.55, 0.8, fbm(x * 0.32 + 7, z * 0.32, seed + 8, 2)) * 0.7);
      tmp.multiplyScalar(0.92 + n2 * 0.16);
      for (const hl of lay.hills) { const t = smoothstep(hl.r + 0.6, hl.r - 0.6, Math.hypot(x - hl.x, z - hl.z)); if (t > 0) tmp.lerp(g1, t * 0.4); }
      if (this.L.fields) for (const [fx, fz, fr] of this.L.fields) { const t = smoothstep(fr + 0.3, fr - 0.3, Math.hypot(x - fx, z - fz)); if (t > 0) tmp.lerp(C(T.wheat || '#e9c65a'), t * 0.85); }
      for (const tr of trees) { const d2 = (tr.x - x) ** 2 + (tr.z - z) ** 2; if (d2 < 1.2) tmp.multiplyScalar(0.9 + 0.1 * Math.sqrt(d2) / 1.1); }
      const ld = lay.lakeDepth(x, z);
      if (ld > 0) tmp.lerp(sand, smoothstep(0.0, 0.25, ld)).lerp(sand.clone().multiplyScalar(0.7), smoothstep(0.4, 1, ld));
      const pd = lay.pathDist(x, z);
      const pw = lay.halfW;
      if (pd < pw + 0.45) {
        const dirt = d0.clone().lerp(d1, smoothstep(0.3, 0.7, fbm(x * 0.7, z * 0.7, seed + 12, 2)));
        dirt.multiplyScalar(0.9 + 0.2 * fbm(x * 2.4, z * 2.4, seed + 13, 1));
        const e = smoothstep(pw + 0.45, pw - 0.05, pd);
        tmp.lerp(rim, smoothstep(pw + 0.45, pw + 0.1, pd) * 0.5);
        tmp.lerp(dirt, e);
      }
      for (const p of this.L.pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < PAD_R + 0.5) tmp.lerp(d1, smoothstep(PAD_R + 0.5, PAD_R, d) * 0.6); }
      const bd = Math.hypot(x - lay.base.x, z - lay.base.z);
      if (bd < 3.4) tmp.lerp(d0, smoothstep(3.4, 2.4, bd) * 0.8);
      const e = Math.min(x, z, W - x, H - z);
      tmp.multiplyScalar(1 - smoothstep(0.9, 0, e) * 0.12);
      colA[k] = tmp.r; colA[k + 1] = tmp.g; colA[k + 2] = tmp.b;
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colA, 3));
    geo.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(nx * nz), 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = this.track(vcMat({ rough: 0.95, flat: true, env: 0.4 }));
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.scene.add(m);
    this.terrain = m;
    this.terrainPos = pos;
  }
  get W() { return this.lay.W; }
  get H() { return this.lay.H; }

  // ---------------------------------------------------------------- cliffs under the island
  buildCliffs() {
    const { nx, nz, terrainPos: P, theme: T, lay } = this;
    const loop = [];
    for (let i = 0; i < nx; i++) loop.push(i);
    for (let j = 1; j < nz; j++) loop.push(j * nx + nx - 1);
    for (let i = nx - 2; i >= 0; i--) loop.push((nz - 1) * nx + i);
    for (let j = nz - 2; j > 0; j--) loop.push(j * nx);
    const cx = this.W / 2, cz = this.H / 2;
    // The underside is a floating island's root: a rocky body that narrows with depth into a long point
    // well above the cloud sea (buildClouds), in layered rock bands, rather than a shallow tray.
    const depth = 10 + Math.min(this.W, this.H) * 0.4;
    this.rootDepth = depth + 5;
    const N = 20;
    const prof = Array.from({ length: N + 1 }, (_, r) => {
      const t = Math.pow(r / N, 1.3); // rings closer together under the rim, where the camera sees them
      // a grass-and-soil lip, a steep rock wall under the rim, then a taper that speeds up into the root
      const k = r === 0 ? 0 : r === 1 ? -0.015 : 0.03 + 0.94 * Math.pow(t, 1.1);
      return { t, k, y: r === 0 ? 0 : r === 1 ? -0.35 : -0.9 - depth * Math.pow(t, 0.95) };
    });
    const grass = C(T.grass[2]).multiplyScalar(0.85), soil = C(T.dirt[1]).multiplyScalar(0.8);
    const band = [C(T.cliff[0]), C(T.cliff[1]), C(T.cliff[0]).multiplyScalar(0.9), C(T.cliff[2]), C(T.cliff[1]).multiplyScalar(0.85)];
    const colAt = (r, i, y) => {
      if (r === 0) return grass;
      if (r === 1) return soil;
      // strata: bands follow height, wobbling around the island; darker toward the root
      const n = fbm(i * 0.08, y * 0.3, lay.seed + 35, 2);
      const c = band[Math.abs(Math.floor(-y * 0.55 + n * 2.2)) % band.length].clone();
      return c.multiplyScalar(1 - 0.3 * Math.min(1, -y / depth));
    };
    const pos = [], col = [];
    const pts = loop.map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]);
    // dedupe consecutive identical points (rounded corners collapse several)
    const pl = [];
    for (const p of pts) { const q = pl[pl.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.05) pl.push(p); }
    const ringPts = prof.map(({ t, k, y }, r) => pl.map((p, i) => {
      const n = fbm(i * 0.17, r * 0.9, lay.seed + 31, 2), n2 = fbm(i * 0.6, r * 2.1, lay.seed + 37, 1);
      const kk = r < 2 ? k : Math.min(0.97, k + (n - 0.5) * 0.22 * Math.sin(Math.PI * t) + (n2 - 0.5) * 0.05);
      const yy = r === 0 ? p[1] : y - (r < 2 ? 0 : (n * 1.6 + n2 * 0.6) * Math.min(1, t * 3));
      return [p[0] + (cx - p[0]) * kk, yy, p[2] + (cz - p[2]) * kk];
    }));
    for (let r = 0; r < N; r++) {
      const A = ringPts[r], B = ringPts[r + 1];
      for (let i = 0; i < pl.length; i++) {
        const i2 = (i + 1) % pl.length;
        const a = A[i], b = A[i2], c = B[i], d = B[i2];
        pos.push(...a, ...c, ...b, ...b, ...c, ...d);
        const ca = colAt(r, i, a[1]), cb = colAt(r + 1, i, c[1]);
        const f = 0.9 + fbm(i * 0.5, r, lay.seed + 33, 1) * 0.2;
        for (const cc of [ca, cb, ca, ca, cb, cb]) col.push(cc.r * f, cc.g * f, cc.b * f);
      }
    }
    // the root's point
    const last = ringPts[N];
    const tip = [cx + (fbm(1, 2, lay.seed, 1) - 0.5) * 3, -depth - 5, cz + (fbm(3, 4, lay.seed, 1) - 0.5) * 2];
    for (let i = 0; i < last.length; i++) {
      const i2 = (i + 1) % last.length;
      pos.push(...last[i], ...tip, ...last[i2]);
      const cc = band[3].clone().multiplyScalar(0.45);
      for (let k = 0; k < 3; k++) col.push(cc.r, cc.g, cc.b);
    }
    // hanging rock spikes under the body, and roots dangling from the rim
    const hang = new GeoBuilder(), hr = new RNG(lay.seed + 91);
    const nSpike = 6 + Math.round(pl.length / 60);
    for (let k = 0; k < nSpike; k++) {
      const r = Math.round(hr.range(N * 0.35, N * 0.8)), i = hr.int(0, pl.length - 1), p = ringPts[r][i];
      const len = hr.range(2.5, 6.5) * (1 - r / N + 0.4), rad = hr.range(0.7, 1.8) * (1 - r / N + 0.3);
      // pulled a little under the body so the spike grows out of the rock
      const x = p[0] + (cx - p[0]) * 0.08, z = p[2] + (cz - p[2]) * 0.08;
      hang.cone(rad, len, 6, { at: [x, p[1] - len / 2 + 0.4, z], rot: [PI, hr.range(0, 3), 0], color: band[hr.int(0, band.length - 1)].clone().multiplyScalar(0.55).getHex(), grad: 0.3 });
    }
    // tree roots coming out of the lower body and trailing below the point, the island's "root"
    const root = C(T.trunk).multiplyScalar(0.8);
    for (let k = 0; k < 7; k++) {
      const r = Math.round(hr.range(N * 0.6, N * 0.92)), i = hr.int(0, pl.length - 1), p = ringPts[r][i];
      const len = hr.range(3, 6.5), th = hr.range(0.12, 0.22), lean = hr.range(0.15, 0.4), a = hr.range(0, 6.28);
      hang.cone(th, len, 5, { at: [p[0] + Math.cos(a) * lean * len * 0.4, p[1] - len / 2 + 0.3, p[2] + Math.sin(a) * lean * len * 0.4],
        rot: [PI + Math.sin(a) * lean, 0, -Math.cos(a) * lean], color: root.getHex() });
    }
    // ivy hanging over the rim (icicles on snow, nothing on lava)
    const ivy = C(T.leaf[2]).multiplyScalar(0.85), ivy2 = C(T.leaf[0]);
    const ice = T.snowCap ? C('#dfeaf6') : null;
    for (let i = 0; i < pl.length; i += 3) {
      if (T.lava || hr.next() > (ice ? 0.45 : 0.2)) continue;
      const p = ringPts[2][i], q = [p[0] + (p[0] - cx) * 0.006, p[1], p[2] + (p[2] - cz) * 0.006];
      if (ice) { const len = hr.range(0.4, 1.3); hang.cone(0.09, len, 4, { at: [q[0], q[1] - len / 2 + 0.25, q[2]], rot: [PI, 0, 0], color: ice.getHex() }); continue; }
      const len = hr.range(0.9, 2.6);
      hang.cyl(0.06, 0.09, len, 4, { at: [q[0], q[1] - len / 2 + 0.3, q[2]], rot: [hr.range(-0.08, 0.08), 0, hr.range(-0.08, 0.08)], color: ivy.getHex() });
      for (let l = 0; l < 2; l++) hang.sphere(hr.range(0.16, 0.24), 5, 4, { at: [q[0], q[1] + 0.2 - len * (0.35 + l * 0.6), q[2]], color: (l % 2 ? ivy : ivy2).getHex() });
    }
    const hangGeo = this.track(hang.build());
    const hm = new THREE.Mesh(hangGeo, this.track(vcMat({ rough: 1, flat: true })));
    this.scene.add(hm);
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // a faint self-light that grows toward the root: its faces look down, away from the sun, and went black
    const em = new Float32Array(pos.length / 3);
    for (let v = 0; v < em.length; v++) em[v] = 0.045 * Math.min(1, Math.max(0, -pos[v * 3 + 1] - 0.6) / 4);
    geo.setAttribute('aEmit', new THREE.Float32BufferAttribute(em, 1));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.track(vcMat({ rough: 1, flat: true, side: THREE.DoubleSide })));
    m.receiveShadow = false;
    this.scene.add(m);
    // a few floating rocks around the island
    const rng = new RNG(lay.seed + 77);
    const rg = rockGeo(T, 0);
    const rocks = new THREE.InstancedMesh(rg, this.track(vcMat({ rough: 1 })), 9);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let k = 0; k < 9; k++) {
      const a = rng.range(0, PI * 2), rr = Math.max(this.W, this.H) * 0.5 + rng.range(2, 7);
      p.set(cx + Math.cos(a) * rr * (this.W / Math.max(this.W, this.H)), rng.range(-4, -1.5), cz + Math.sin(a) * rr * (this.H / Math.max(this.W, this.H)));
      q.setFromEuler(new THREE.Euler(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3)));
      const sc = rng.range(0.8, 2.2);
      s.set(sc, sc * 1.4, sc);
      mm.compose(p, q, s);
      rocks.setMatrixAt(k, mm);
    }
    this.scene.add(rocks);
    this.floatRocks = rocks;
    this.disposables.push(rg);
  }

  // ---------------------------------------------------------------- enemy route ribbon
  buildPathRibbon() {
    const { lay, theme: T } = this;
    const hw = lay.halfW + 0.42;
    const mat = this.track(new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: C(T.dirt[0]) }, uB: { value: C(T.dirt[1]) }, uRim: { value: C(T.grass[2]).multiplyScalar(0.75) },
        uSun: { value: this.sunDir }, fogColor: { value: C(T.fog) }, uSnow: { value: T.snowCap ? 1 : 0 },
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vW; varying float vFog;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vFog = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 uA, uB, uRim, fogColor; uniform float uSnow; varying vec2 vUv; varying vec3 vW; varying float vFog;
        vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        void main(){
          float x = abs(vUv.x * 2.0 - 1.0);
          // cobble cells
          vec2 p = vW.xz * 2.2;
          vec2 ip = floor(p), fp = fract(p);
          float d1 = 9.0, d2 = 9.0; vec2 cid = vec2(0.);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)); vec2 o = h22(ip + g);
            float d = length(g + o - fp);
            if (d < d1) { d2 = d1; d1 = d; cid = ip + g; } else if (d < d2) d2 = d;
          }
          float edge = smoothstep(0.02, 0.14, d2 - d1);
          float n = vn(vW.xz * 0.9);
          vec3 dirt = mix(uA, uB, n * 0.8 + h21(cid) * 0.35);
          float stones = smoothstep(0.75, 0.35, x) * (0.55 + 0.45 * smoothstep(0.3, 0.7, vn(vW.xz * 0.45 + 3.0)));
          vec3 col = mix(dirt, dirt * (0.72 + 0.2 * h21(cid)), stones * (1.0 - edge * 0.0));
          col *= mix(1.0, 0.7 + 0.3 * edge, stones);
          float rut = smoothstep(0.06, 0.0, abs(x - 0.42)) * 0.12;
          col *= 1.0 - rut;
          col = mix(col, uRim, smoothstep(0.78, 0.98, x) * 0.6);
          col = mix(col, vec3(0.94, 0.97, 1.0), uSnow * smoothstep(0.55, 0.8, vn(vW.xz * 1.3)) * 0.55);
          float a = smoothstep(1.0, 0.86, x);
          col = mix(col, fogColor, smoothstep(40.0, 95.0, vFog));
          gl_FragColor = vec4(col * 0.92, a);
        }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    const o = {};
    lay.paths.forEach((path, pi) => {
      const pos = [], uv = [], idx = [];
      let n = 0;
      for (let s = 0; s <= path.length + 0.001; s += 0.3) {
        path.at(Math.min(s, path.length - 0.001), o);
        const nx = -o.dz, nz = o.dx;
        for (const side of [-1, 1]) {
          const x = o.x + nx * hw * side, z = o.z + nz * hw * side;
          const cx = Math.max(0.05, Math.min(this.W - 0.05, x)), cz = Math.max(0.05, Math.min(this.H - 0.05, z));
          pos.push(cx, lay.heightAt(cx, cz) + 0.025, cz);
          uv.push(side < 0 ? 0 : 1, s);
        }
        if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        n++;
      }
      const geo = this.track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 1 + pi * 0.01;
      m.receiveShadow = false;
      this.scene.add(m);
    });
  }

  // ---------------------------------------------------------------- water / lava / ice
  buildWater() {
    const { lay, theme: T } = this;
    if (!lay.lakes.length) return;
    // depth texture over the island (WATER_Y - terrain height)
    const res = 2, w = this.W * res + 1, h = this.H * res + 1;
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i / res, z = j / res;
      const d = clamp((WATER_Y - lay.heightAt(x, z)) / 0.7, 0, 1);
      data[(j * w + i) * 4] = d * 255; data[(j * w + i) * 4 + 3] = 255;
    }
    const tex = this.track(new THREE.DataTexture(data, w, h, THREE.RGBAFormat));
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const kind = T.lava ? 2 : T.ice ? 1 : 0;
    const mat = this.track(new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.time, tDepth: { value: tex }, uSize: { value: new THREE.Vector2(this.W, this.H) },
        uShallow: { value: C(T.water[0]) }, uDeep: { value: C(T.water[1]) }, uFoam: { value: C(T.water[2]) },
        uKind: { value: kind }, uSun: { value: this.sunDir }, fogColor: { value: C(T.fog) }, fogNear: { value: 40 }, fogFar: { value: 95 },
      },
      vertexShader: `
        varying vec3 vW; varying float vFog;
        void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix * w; vFog = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform float uTime; uniform sampler2D tDepth; uniform vec2 uSize; uniform vec3 uShallow, uDeep, uFoam, uSun, fogColor; uniform float uKind, fogNear, fogFar;
        varying vec3 vW; varying float vFog;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 uv = vW.xz / uSize;
          if (uv.x < 0.01 || uv.y < 0.01 || uv.x > 0.99 || uv.y > 0.99) discard;
          float d = texture2D(tDepth, uv).r;
          if (d < 0.003) discard;
          float t = uTime;
          vec3 col; float a = 1.0;
          if (uKind > 1.5) {
            vec2 q = vW.xz * 0.9;
            float f = vn(q * 1.4 + vec2(t * 0.18, t * 0.1)) * 0.62 + vn(q * 3.2 - vec2(t * 0.3, -t * 0.12)) * 0.38;
            float glow = smoothstep(0.38, 0.78, f);
            col = mix(vec3(0.16, 0.025, 0.01), uShallow * 1.05, glow);
            col = mix(col, uFoam * 1.45, smoothstep(0.74, 0.92, f));
            float crust = smoothstep(0.5, 0.66, vn(q * 0.75 + vec2(0.0, t * 0.05)));
            float crack = smoothstep(0.06, 0.0, abs(vn(q * 1.9 + 7.0) - 0.5));
            col = mix(col, vec3(0.07, 0.035, 0.03), crust * (1.0 - crack) * 0.85);
            col += uShallow * smoothstep(0.1, 0.0, d) * 0.6;
          } else if (uKind > 0.5) {
            float cr = smoothstep(0.02, 0.0, abs(vn(vW.xz * 1.7) - 0.5)) * 0.5;
            col = mix(uShallow, uDeep, smoothstep(0.0, 1.0, d)) + cr;
            col = mix(col, uFoam, smoothstep(0.08, 0.0, d));
            float sp = pow(max(0.0, vn(vW.xz * 9.0)), 24.0) * 1.2;
            col += sp;
            a = 0.92;
          } else {
            vec2 q = vW.xz * 0.8;
            float n = vn(q + vec2(t * 0.35, t * 0.2)) * 0.5 + vn(q * 2.3 - vec2(t * 0.5, -t * 0.3)) * 0.5;
            col = mix(uShallow, uDeep, smoothstep(0.05, 0.9, d));
            float foam = smoothstep(0.16, 0.02, d + (n - 0.5) * 0.12);
            float ring = smoothstep(0.03, 0.0, abs(fract(d * 4.0 - t * 0.35) - 0.5) - 0.42) * smoothstep(0.5, 0.1, d);
            col = mix(col, uFoam, max(foam, ring * 0.35));
            float sp = pow(clamp(vn(vW.xz * 11.0 + t * 0.7) * vn(vW.xz * 8.3 - t * 0.5) * 1.6, 0.0, 1.0), 22.0) * 0.9;
            col += sp * vec3(1.0, 0.97, 0.9);
            a = mix(0.72, 0.94, smoothstep(0.0, 0.6, d));
          }
          float f = smoothstep(fogNear, fogFar, vFog);
          col = mix(col, fogColor, f);
          gl_FragColor = vec4(col, a);
        }`,
      transparent: kind === 0 || kind === 1, depthWrite: kind === 2,
    }));
    for (const lk of lay.lakes) {
      const s = lk.r * 2 + 2.4;
      const geo = this.track(new THREE.PlaneGeometry(s, s, 1, 1));
      geo.rotateX(-PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(lk.x, WATER_Y, lk.z);
      m.renderOrder = 2;
      this.scene.add(m);
    }
  }

  // ---------------------------------------------------------------- cloud sea
  buildClouds() {
    const T = this.theme;
    const geo = this.track(new THREE.PlaneGeometry(420, 420, 1, 1));
    geo.rotateX(-PI / 2);
    const mat = (this.cloudMat = this.track(new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uA: { value: C(T.cloud[0]) }, uB: { value: C(T.cloud[1]) }, uFog: { value: C(T.fog) }, uCenter: { value: new THREE.Vector2(this.W / 2, this.H / 2) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        uniform float uTime; uniform vec3 uA, uB, uFog; uniform vec2 uCenter; varying vec3 vW;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
        void main(){
          vec2 p = vW.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.006);
          float n = fbm(p);
          float n2 = fbm(p * 1.7 + 3.1 - uTime * 0.01);
          float lit = smoothstep(0.42, 0.72, n + (n2 - 0.5) * 0.35);
          float rim = smoothstep(0.5, 0.75, n) * (1.0 - smoothstep(0.75, 0.95, n));
          vec3 col = mix(uB, uA, lit) + uA * rim * 0.12;
          float dist = length(vW.xz - uCenter);
          float f = smoothstep(30.0, 170.0, dist);
          col = mix(col, uFog, f * 0.7);
          col = mix(col, uB * 0.75, smoothstep(24.0, 6.0, dist) * 0.55);
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthWrite: true, fog: false,
    })));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(this.W / 2, -(this.rootDepth || 10) - 9, this.H / 2); // below the island's root point
    m.renderOrder = -1;
    this.scene.add(m);
  }

  // ---------------------------------------------------------------- decor
  buildDecor() {
    const { lay, theme: T, q } = this;
    const groups = new Map();
    for (const d of lay.decor) {
      if (d.k === 'flower' && T.noFlowers) continue;
      const key = d.k + d.v;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    }
    const sway = this.track(swayMat({ amount: 0.025 }));
    const swayBush = this.track(swayMat({ amount: 0.06 }));
    const rockMat = this.track(vcMat({ rough: 0.95 }));
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [key, list] of groups) {
      const k = list[0].k, v = list[0].v;
      let geo, mat, cast = false;
      if (k === 'tree') { geo = treeGeo(T, v); mat = sway; cast = true; }
      else if (k === 'rock') { geo = rockGeo(T, v); mat = rockMat; cast = true; }
      else if (k === 'bush') { geo = bushGeo(T, v); mat = swayBush; }
      else if (k === 'flower') { geo = flowerGeo(T, v); mat = swayBush; }
      else { geo = pebbleGeo(T, v); mat = rockMat; }
      this.disposables.push(geo);
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((d, i) => {
        p.set(d.x, lay.heightAt(d.x, d.z) - 0.03, d.z);
        qq.setFromAxisAngle(up, d.rot);
        s.setScalar(d.s);
        mm.compose(p, qq, s);
        im.setMatrixAt(i, mm);
      });
      im.castShadow = cast;
      im.receiveShadow = true;
      this.scene.add(im);
    }
    // grass tufts
    const rng = new RNG(lay.seed + 99);
    const n = Math.round(this.W * this.H * 1.6 * q.grass);
    const gGeo = this.track(grassGeo(T));
    const gMat = this.track(swayMat({ amount: 0.5, flat: false, side: THREE.DoubleSide }));
    const pts = [];
    for (let t = 0; t < n * 3 && pts.length < n; t++) {
      const x = rng.range(0.5, this.W - 0.5), z = rng.range(0.5, this.H - 0.5);
      if (lay.pathDist(x, z) < lay.halfW + 0.15) continue;
      if (lay.lakeDepth(x, z) > 0.02) continue;
      if (Math.hypot(x - lay.base.x, z - lay.base.z) < 2.4) continue;
      let ok = true;
      for (const pd of this.L.pads) if ((pd.x - x) ** 2 + (pd.z - z) ** 2 < (PAD_R + 0.1) ** 2) { ok = false; break; }
      for (const c of lay.rings) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 0.15) ** 2) { ok = false; break; }
      if (!ok) continue;
      const clump = fbm(x * 0.25, z * 0.25, lay.seed + 41, 2);
      if (rng.next() > 0.25 + clump * 0.9) continue;
      pts.push([x, z]);
    }
    if (this.L.fields) for (const [fx, fz, fr] of this.L.fields) for (let t = 0; t < fr * fr * 18 * q.grass; t++) {
      const a = rng.range(0, PI * 2), d = Math.sqrt(rng.next()) * fr;
      pts.push([fx + Math.cos(a) * d, fz + Math.sin(a) * d, 1]);
    }
    const gim = new THREE.InstancedMesh(gGeo, gMat, Math.max(1, pts.length));
    const cc = new THREE.Color();
    const wheat = C(T.wheat || '#e9c65a');
    pts.forEach(([x, z, field], i) => {
      p.set(x, lay.heightAt(x, z) - 0.02, z);
      qq.setFromAxisAngle(up, rng.range(0, PI * 2));
      const sc = field ? rng.range(1.6, 2.2) : rng.range(0.7, 1.35);
      s.set(sc, sc * (field ? 1.3 : 1), sc);
      mm.compose(p, qq, s);
      gim.setMatrixAt(i, mm);
      if (field) cc.copy(wheat).multiplyScalar(rng.range(0.85, 1.1)); else cc.setScalar(rng.range(0.82, 1.12));
      gim.setColorAt(i, cc);
    });
    gim.count = pts.length;
    gim.receiveShadow = true;
    this.scene.add(gim);
    // props
    const propMat = this.track(vcMat({ rough: 0.85 }));
    for (const pr of lay.props) {
      const geo = this.track(propGeo(pr.t, T));
      const m = new THREE.Mesh(geo, propMat);
      m.position.set(pr.x, lay.heightAt(pr.x, pr.z) - 0.05, pr.z);
      m.rotation.y = pr.r || 0;
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
      if (pr.t === 'windmill') {
        const g = new THREE.Group();
        const bl = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.3, 3.2, 0.05)), propMat);
        const bl2 = bl.clone(); bl2.rotation.z = PI / 2;
        g.add(bl, bl2);
        g.position.set(0, 2.5, 0.95);
        m.add(g);
        bl.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(bl.geometry.attributes.position.count * 3).fill(0.92), 3));
        bl.geometry.setAttribute('aEmit', new THREE.Float32BufferAttribute(new Float32Array(bl.geometry.attributes.position.count), 1));
        this.anim.push((dt) => { g.rotation.z += dt * 0.9; });
      }
    }
  }

  // ---------------------------------------------------------------- castle
  buildCastle() {
    const { lay, theme: T } = this;
    const path = lay.paths[0];
    const n = path.n;
    const dx = path.xs[n - 1] - path.xs[n - 3], dz = path.zs[n - 1] - path.zs[n - 3];
    const g = new THREE.Group();
    g.position.set(lay.base.x, 0, lay.base.z);
    g.rotation.y = Math.atan2(-dx, -dz);
    const mat = this.track(vcMat({ rough: 0.8 }));
    const m = new THREE.Mesh(this.track(castleGeo(T)), mat);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    const flagGeo = this.track(castleFlagGeo());
    this.flags = [];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const f = new THREE.Mesh(flagGeo, mat);
      f.position.set(x * 1.25, 4.05, z * 1.25);
      g.add(f);
      this.flags.push(f);
    }
    const core = new THREE.Mesh(this.track(coreGeo()), this.track(vcMat({ rough: 0.2, flat: true })));
    core.position.y = 3.3;
    g.add(core);
    this.core = core;
    this.coreFlash = 0;
    this.scene.add(g);
    this.castle = g;
  }

  // ---------------------------------------------------------------- portals
  buildPortals() {
    const { lay, theme: T } = this;
    const mat = this.track(vcMat({ rough: 0.9 }));
    const vortexMat = this.track(new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uA: { value: C('#ff4ad8') }, uB: { value: C('#5a2aff') } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `
        uniform float uTime; uniform vec3 uA, uB; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2. - 1.; float r = length(p); if (r > 1.) discard;
          float a = atan(p.y, p.x);
          float s = sin(a * 3. + r * 9. - uTime * 4.) * 0.5 + 0.5;
          float s2 = sin(a * 5. - r * 14. + uTime * 3.) * 0.5 + 0.5;
          vec3 c = mix(uB, uA, s * 0.7 + s2 * 0.3) * (1.6 - r) * 1.8;
          c += vec3(1., 0.8, 1.) * smoothstep(0.25, 0., r) * 2.;
          gl_FragColor = vec4(c, smoothstep(1., 0.75, r) * 0.95);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const pGeo = this.track(portalGeo(T));
    const vGeo = this.track(new THREE.PlaneGeometry(2.3, 2.2));
    this.portals = [];
    const o = {};
    for (const path of lay.paths) {
      let s = 0;
      for (; s < path.length; s += 0.2) { path.at(s, o); if (o.x > 1.0 && o.z > 1.0 && o.x < this.W - 1.0 && o.z < this.H - 1.0) break; }
      path.at(s, o);
      if (this.portals.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 1.5)) continue;
      const g = new THREE.Group();
      g.position.set(o.x, lay.heightAt(o.x, o.z), o.z);
      g.rotation.y = Math.atan2(o.dx, o.dz);
      const m = new THREE.Mesh(pGeo, mat);
      m.castShadow = true;
      g.add(m);
      const v = new THREE.Mesh(vGeo, vortexMat);
      v.position.y = 1.25;
      g.add(v);
      this.scene.add(g);
      this.portals.push({ x: o.x, z: o.z, dx: o.dx, dz: o.dz, g });
    }
  }

  // ---------------------------------------------------------------- pads
  // glowing ring around a build spot (or one of its cells): progress fill, locked / blocked / built states
  ringMat(color) {
    return this.track(new THREE.ShaderMaterial({
        uniforms: { uTime: U.time, uColor: { value: C(color) }, uProg: { value: 0 }, uOn: { value: 0 }, uLocked: { value: 0 }, uBlocked: { value: 0 }, uBuilt: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `
          uniform float uTime, uProg, uOn, uLocked, uBlocked, uBuilt; uniform vec3 uColor; varying vec3 vP;
          void main(){
            float a = atan(vP.x, -vP.z) / 6.2831853 + 0.5;
            float pulse = 0.55 + 0.45 * sin(uTime * 3.0);
            vec3 c = uColor;
            float k = mix(0.9 + pulse * 0.8, 0.35, uBuilt) + uOn * 0.8;
            if (uLocked > 0.5) { c = vec3(0.5); k = 0.25; }
            if (uBlocked > 0.5) { c = vec3(1.0, 0.25, 0.2); k = 1.2 + pulse; }
            float fill = step(a, uProg);
            vec3 col = c * k + fill * vec3(1.0, 0.95, 0.7) * 2.4;
            gl_FragColor = vec4(col, (0.55 + fill * 0.45) * (uLocked > 0.5 ? 0.6 : 1.0));
          }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
  }
  buildPads() {
    const { lay } = this;
    const padMat = this.track(vcMat({ rough: 0.85 }));
    const pGeo = this.track(padGeo());
    const rGeo = this.track(padRingGeo());
    this.padViews = [];
    for (const pd of this.L.pads) {
      const def = TOWERS[pd.t];
      const g = new THREE.Group();
      g.position.set(pd.x, lay.heightAt(pd.x, pd.z), pd.z);
      const m = new THREE.Mesh(pGeo, padMat);
      m.receiveShadow = true; m.castShadow = false;
      g.add(m);
      const ringMat = this.ringMat(def.color);
      const ring = new THREE.Mesh(rGeo, ringMat);
      ring.position.y = 0.23;
      ring.renderOrder = 3;
      g.add(ring);
      // hologram preview of the level-1 tower
      const parts = towerGeometry(pd.t, 0);
      const holo = new THREE.Group();
      const hm = this.track(holoMat(def.color));
      for (const geo of parts) { this.disposables.push(geo); const hmesh = new THREE.Mesh(geo, hm); hmesh.renderOrder = 4; holo.add(hmesh); }
      holo.scale.setScalar(0.62);
      holo.position.y = 0.25;
      g.add(holo);
      this.scene.add(g);
      // a spot with a tower choice: a standing circle per tower around it, with a small preview and an arrow
      // pointing at the spot where the tower goes up
      const cells = (lay.padCells.get(pd.id) || []).map((c) => {
        const v = this.standCircle(c.x, c.z, c.r, TOWERS[c.t].color);
        // the tower's portrait floats over its circle (clearer than a small hologram)
        const ch = badge('tower:' + c.t, this.portraits[c.t], TOWERS[c.t].color, 1.15);
        ch.position.y = 1.05;
        v.g.add(ch);
        const chm = { uniforms: { uAlpha: { value: 1 } } }; // opacity goes through the sprite material (game.updatePads)
        const ang = Math.atan2(pd.x - c.x, pd.z - c.z);
        const arrow = new THREE.Mesh(this.arrowGeo(), v.tileMat);
        arrow.position.set(Math.sin(ang) * (c.r + 0.22), 0.04, Math.cos(ang) * (c.r + 0.22));
        arrow.rotation.y = ang;
        arrow.renderOrder = 2;
        v.g.add(arrow);
        return { t: c.t, ...v, holo: ch, holoMat: chm, s: ch.userData.size };
      });
      this.padViews.push({ id: pd.id, t: pd.t, g, ring, ringMat, holo, holoMat: hm, base: m, cells });
    }
  }
  // a glowing round standing circle on the ground (tower choice, shop): ring + tinted disc. -> { g, ringMat, tileMat }
  standCircle(x, z, r, color) {
    if (!this._circleGeo) {
      this._circleGeo = this.track(new THREE.RingGeometry(0.8, 0.94, 40, 1).rotateX(-Math.PI / 2));
      this._discGeo = this.track(new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2));
    }
    const g = new THREE.Group();
    g.position.set(x, this.lay.heightAt(x, z), z);
    const ringMat = this.ringMat(color);
    const ring = new THREE.Mesh(this._circleGeo, ringMat);
    ring.scale.setScalar(r / 0.94); ring.position.y = 0.06; ring.renderOrder = 3;
    const tileMat = this.track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }));
    const disc = new THREE.Mesh(this._discGeo, tileMat);
    disc.scale.setScalar(r / 0.94); disc.position.y = 0.05; disc.renderOrder = 2;
    g.add(disc, ring);
    this.scene.add(g);
    return { g, ringMat, tileMat };
  }
  // flat chevron on the ground, pointing along +Z
  arrowGeo() {
    if (!this._arrowGeo) {
      const sh = new THREE.Shape();
      sh.moveTo(-0.22, -0.12); sh.lineTo(0, 0.14); sh.lineTo(0.22, -0.12); sh.lineTo(0, -0.02); sh.closePath();
      this._arrowGeo = this.track(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2));
      // ShapeGeometry's +Y becomes -Z after the rotation: flip so the tip points along +Z
      this._arrowGeo.rotateY(Math.PI);
    }
    return this._arrowGeo;
  }
  // item shop (sim.shop): the stall plus a circle per item / refresh, each with a floating model
  buildShop(shop) {
    this.shopView = null;
    if (!shop) return;
    const mat = this.track(vcMat({ rough: 0.8 }));
    const stall = new THREE.Mesh(this.track(stallGeo()), mat);
    stall.position.set(shop.x, this.lay.heightAt(shop.x, shop.z), shop.z);
    stall.rotation.y = shop.face || 0;
    stall.castShadow = true; stall.receiveShadow = true;
    this.scene.add(stall);
    // each circle shows a big icon badge of what it sells (the refresh circle: the refresh arrows)
    const cells = shop.cells.map((c) => {
      const v = this.standCircle(c.x, c.z, c.r, c.kind === 'refresh' ? '#ffd23a' : '#ffffff');
      const m = c.kind === 'refresh' ? badge('refresh', svgUrl(ICON.retry, '#ffd23a'), '#ffd23a', 0.95) : badge('item:freeze', svgUrl(ITEM_ICON.freeze, ITEMS.freeze.color), ITEMS.freeze.color, 1.15);
      m.position.y = 1.05;
      v.g.add(m);
      return { ...v, c, m, id: null };
    });
    this.shopView = { stall, cells };
  }
  // story ending: no choice circles, shop circles or badges in the shot
  hideMarkers() {
    for (const v of this.padViews || []) for (const c of v.cells || []) c.g.visible = false;
    if (this.shopView) for (const c of this.shopView.cells) c.g.visible = false;
  }
  // the stock changed: show what each circle sells (sold: no model, grey ring)
  setShopItem(cv, id) {
    cv.id = id;
    cv.m.visible = !!id;
    if (!id) return;
    setBadge(cv.m, 'item:' + id, svgUrl(ITEM_ICON[id], ITEMS[id].color), ITEMS[id].color);
    cv.ringMat.uniforms.uColor.value.set(ITEMS[id].color);
    cv.tileMat.color.set(ITEMS[id].color);
  }
  // dynamite left on the road (sim.traps)
  trapMesh() {
    if (!this._trapGeo) { this._trapGeo = this.track(itemGeo('dynamite')); this._trapMat = this.track(vcMat({ rough: 0.8 })); }
    const m = new THREE.Mesh(this._trapGeo, this._trapMat);
    m.castShadow = true;
    this.scene.add(m);
    return m;
  }
  // the player picked another tower for an empty spot: swap the hologram and the ring colour
  setPadType(pv, t) {
    const def = TOWERS[t];
    for (const c of [...pv.holo.children]) pv.holo.remove(c);
    for (const geo of towerGeometry(t, 0)) { this.disposables.push(geo); const m = new THREE.Mesh(geo, pv.holoMat); m.renderOrder = 4; pv.holo.add(m); }
    pv.holoMat.uniforms.uColor.value.set(def.color);
    pv.ringMat.uniforms.uColor.value.set(def.color);
    pv.t = t;
  }

  // ---------------------------------------------------------------- flyer routes (subtle ground markers)
  buildAirLanes() {
    const { lay } = this;
    const hasFlyers = this.L.waves.some((w) => w.groups.some((g) => g.e === 'bat' || g.e === 'dragon'));
    if (!hasFlyers) return;
    const geo = this.track(new THREE.PlaneGeometry(0.35, 0.7));
    geo.rotateX(-PI / 2);
    const mat = this.track(new THREE.MeshBasicMaterial({ color: C('#c9b6ff'), transparent: true, opacity: 0.28, depthWrite: false }));
    const marks = [];
    const o = {};
    for (const a of lay.air) for (let s = 1.5; s < a.length - 2; s += 1.6) { a.at(s, o); if (o.x > 0.5 && o.z > 0.5 && o.x < this.W - 0.5 && o.z < this.H - 0.5) marks.push({ x: o.x, z: o.z, a: Math.atan2(o.dx, o.dz) }); }
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, marks.length));
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    marks.forEach((m, i) => { p.set(m.x, lay.heightAt(m.x, m.z) + 0.06, m.z); q.setFromAxisAngle(up, m.a); mm.compose(p, q, s); im.setMatrixAt(i, mm); });
    im.count = marks.length;
    im.renderOrder = 1;
    this.scene.add(im);
  }

  // ---------------------------------------------------------------- per frame
  update(dt, t, focus, viewHalf) {
    for (const f of this.anim) f(dt);
    if (this.flags) this.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.35; });
    if (this.core) {
      this.core.rotation.y += dt * 0.8;
      this.core.position.y = 3.3 + Math.sin(t * 1.6) * 0.12;
      this.coreFlash = Math.max(0, this.coreFlash - dt * 2);
      const s = 1 + this.coreFlash * 0.35;
      this.core.scale.setScalar(s);
    }
    // shadow frustum follows the view, snapped to texels to avoid shimmering
    const sun = this.sun, sc = sun.shadow.camera;
    const half = Math.min(26, Math.max(12, viewHalf));
    if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
    const texel = (2 * sc.right) / this.q.shadow;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + this.sunDir.x * 40, this.sunDir.y * 40, fz + this.sunDir.z * 40);
  }

  dispose() {
    this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    for (const d of this.disposables) d.dispose && d.dispose();
    this.envTex?.dispose();
    this.sun.shadow.map?.dispose();
  }
}
