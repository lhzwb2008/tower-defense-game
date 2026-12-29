// Renders enemy and tower models into small transparent PNG data URLs for UI cards.
import * as THREE from 'three';
import { buildCreatureGeo } from './models/creatures.js';
import { towerGeometry } from './models/towers.js';
import { vcMat } from './materials.js';
import { ENEMIES, TOWER_ORDER } from '../core/defs.js';

const aces = (x) => Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function renderPortraits(renderer) {
  const S = 160;
  const rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.UnsignedByteType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: true });
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff2dd, 2.6); key.position.set(-2, 4, 3);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 1.6); rim.position.set(3, 2, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xdde8ff, 0x445566, 1.1));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const mat = vcMat({ rough: 0.6, flat: false });
  const px = new Uint8Array(S * S * 4);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const shot = (geos, yaw = -0.5, pitch = 0.32, pad = 1.1) => {
    const g = new THREE.Group();
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
    const prevShadow = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    try {
      for (const geo of geos) g.add(new THREE.Mesh(geo, mat));
      g.rotation.y = yaw;
      scene.add(g);
      const box = new THREE.Box3().setFromObject(g);
      const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const r = Math.max(sz.x, sz.y, sz.z) * 0.62 * pad;
      const d = r / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(c.x, c.y + Math.sin(pitch) * d, c.z + Math.cos(pitch) * d);
      cam.lookAt(c);
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4;
        const a = px[i + 3] / 255;
        for (let k = 0; k < 3; k++) { const lin = px[i + k] / 255 / Math.max(a, 1e-3); img.data[j + k] = Math.round(srgb(aces(lin * 1.25)) * 255); }
        img.data[j + 3] = px[i + 3];
      }
      ctx.putImageData(img, 0, 0);
      return cv.toDataURL('image/png');
    } finally {
      scene.remove(g);
      for (const geo of geos) geo.dispose();
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevAlpha);
      renderer.shadowMap.enabled = prevShadow;
    }
  };
  // Read back only the portraits used on this screen. The shared target is
  // reused for the lifetime of the UI, and each PNG is cached after one shot.
  const out = { enemy: {}, tower: {} };
  function lazy(group, key, make) {
    Object.defineProperty(group, key, { enumerable: true, configurable: true, get() {
      let url = '';
      try { url = make(); } catch (e) { console.warn('[game] portrait unavailable', key, e); }
      Object.defineProperty(group, key, { value: url, enumerable: true });
      return url;
    } });
  }
  for (const t of Object.keys(ENEMIES)) lazy(out.enemy, t, () => shot([buildCreatureGeo(t)], -0.55, 0.25, t === 'dragon' ? 0.95 : 1.05));
  for (const t of TOWER_ORDER) lazy(out.tower, t, () => shot(towerGeometry(t, 1), -0.6, 0.38, 1.0));
  return out;
}
