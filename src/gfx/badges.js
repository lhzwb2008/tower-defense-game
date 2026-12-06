// Round picture badges floating over the standing circles: a tower portrait (tower choice) or an item icon
// (shop), on a dark disc with a coloured rim. Camera-facing sprites, so they read at a glance from any angle.
import * as THREE from 'three';

const S = 128;
const cache = new Map();

// key -> CanvasTexture; src = image URL (portrait PNG or SVG data URL), drawn when it has loaded
function texture(key, src, color) {
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const disc = () => {
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14,18,38,0.88)'; ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = color; ctx.stroke();
  };
  disc();
  if (src) {
    const img = new Image();
    img.onload = () => { disc(); ctx.drawImage(img, S * 0.13, S * 0.11, S * 0.74, S * 0.74); tex.needsUpdate = true; };
    img.src = src;
  }
  cache.set(key, tex);
  return tex;
}
// an inline SVG icon (ui/icons.js) as an image URL, its currentColor set to `color`
export function svgUrl(svg, color) {
  const s = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" color="${color}" `);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
export function badge(key, src, color, size = 1) {
  const mat = new THREE.SpriteMaterial({ map: texture(key, src, color), transparent: true, depthWrite: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(size);
  sp.renderOrder = 6;
  sp.userData.size = size;
  return sp;
}
export function setBadge(sp, key, src, color) { sp.material.map = texture(key, src, color); sp.material.needsUpdate = true; }
