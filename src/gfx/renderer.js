// WebGL renderer, quality tiers, dynamic resolution and the HDR post pipeline
// (scene -> HDR target -> bloom chain + tilt-shift blur -> ACES/grade/vignette composite -> screen).
import * as THREE from 'three';

export const QUALITY = {
  low: { name: 'low', label: '流畅', dprMax: 1.3, msaa: 0, shadow: 1024, bloomMips: 4, tilt: false, grass: 0.35, particles: 1400, post: true, minScale: 0.6 },
  medium: { name: 'medium', label: '均衡', dprMax: 1.75, msaa: 4, shadow: 2048, bloomMips: 5, tilt: true, grass: 0.7, particles: 2600, post: true, minScale: 0.65 },
  high: { name: 'high', label: '精美', dprMax: 2, msaa: 4, shadow: 2048, bloomMips: 6, tilt: true, grass: 1, particles: 4000, post: true, minScale: 0.7 },
};

export function isMobile() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
}

export function detectQuality() {
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch { /* ignore */ }
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu)) return 'low';
  if (isMobile()) return /Apple GPU|Adreno \(TM\) (7[3-9]\d|8\d\d)|Mali-G7[1-9]|Mali-G[7-9]\d\d|Immortalis/i.test(gpu) ? 'medium' : 'low';
  if (/Intel/i.test(gpu) && !/Arc|Iris Xe/i.test(gpu)) return 'medium';
  return 'high';
}

const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const PREFILTER = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold, uKnee; varying vec2 vUv;
vec3 pre(vec3 c){
  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  rq = rq * rq / (4.0 * uKnee + 1e-4);
  float w = max(rq, br - uThreshold) / max(br, 1e-4);
  return c * w / (1.0 + br * 0.05);
}
void main(){
  vec2 o = uTexel;
  vec3 s = pre(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) + pre(texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb)
         + pre(texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb) + pre(texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb);
  s = s * 0.125 + pre(texture2D(tSrc, vUv).rgb) * 0.5;
  gl_FragColor = vec4(min(s, vec3(30.0)), 1.0);
}`;

const DOWN = `
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec2 h = uTexel;
  vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
  s += texture2D(tSrc, vUv - h).rgb + texture2D(tSrc, vUv + h).rgb;
  s += texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb + texture2D(tSrc, vUv - vec2(h.x, -h.y)).rgb;
  gl_FragColor = vec4(s / 8.0, 1.0);
}`;

const UP = `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight; varying vec2 vUv;
void main(){
  vec2 h = uTexel;
  vec3 s = texture2D(tSrc, vUv + vec2(-h.x * 2.0, 0.0)).rgb;
  s += texture2D(tSrc, vUv + vec2(-h.x, h.y)).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(0.0, h.y * 2.0)).rgb;
  s += texture2D(tSrc, vUv + vec2(h.x, h.y)).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(h.x * 2.0, 0.0)).rgb;
  s += texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb * 2.0;
  s += texture2D(tSrc, vUv + vec2(0.0, -h.y * 2.0)).rgb;
  s += texture2D(tSrc, vUv + vec2(-h.x, -h.y)).rgb * 2.0;
  gl_FragColor = vec4(s / 12.0 * uWeight, 1.0);
}`;

const COMPOSITE = `
uniform sampler2D tScene, tBloom, tBlur;
uniform float uBloom, uExposure, uSat, uContrast, uVig, uTilt, uTime, uHurt, uFade, uHasBlur, uHasBloom;
uniform vec3 uLift, uGain; uniform vec2 uRes;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 col = texture2D(tScene, vUv).rgb;
  if (uHasBlur > 0.5) {
    float tf = uTilt * smoothstep(0.2, 0.52, abs(vUv.y - 0.46));
    col = mix(col, texture2D(tBlur, vUv).rgb, tf);
  }
  if (uHasBloom > 0.5) col += texture2D(tBloom, vUv).rgb * uBloom;
  col *= uExposure;
  col = aces(col);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col = (col - 0.5) * uContrast + 0.5;
  col = col * uGain + uLift;
  vec2 d = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float v = smoothstep(0.42, 1.3, length(d) * 1.12);
  col *= 1.0 - uVig * v;
  col = mix(col, vec3(0.85, 0.06, 0.05), clamp(uHurt * (0.25 + v * 1.2), 0.0, 0.75));
  col = clamp(col, 0.0, 1.0) * uFade;
  col = toSRGB(col);
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

function rt(w, h, type, opts = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: !!opts.depth, stencilBuffer: false, samples: opts.samples || 0, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace });
}

export class Gfx {
  constructor(canvas, qualityName) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = false;
    r.setClearColor(0x000000, 1);
    const caps = r.capabilities;
    this.hdrType = r.extensions.has('EXT_color_buffer_half_float') || r.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.maxSamples = caps.maxSamples || 0;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
    this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.quad);
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = (fs, uniforms, blending = THREE.NoBlending) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending });
    this.mPre = mk(PREFILTER, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.6 }, uKnee: { value: 0.5 } });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp = mk(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, THREE.AdditiveBlending);
    this.mCopyDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.grade = {
      uBloom: { value: 0.45 }, uExposure: { value: 0.9 }, uSat: { value: 1.04 }, uContrast: { value: 1.08 }, uVig: { value: 0.4 },
      uTilt: { value: 0.75 }, uTime: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 1 }, uLift: { value: new THREE.Vector3(0.0, 0.0, 0.01) },
      uGain: { value: new THREE.Vector3(1, 1, 1) }, uRes: { value: new THREE.Vector2(1, 1) }, uHasBlur: { value: 0 }, uHasBloom: { value: 1 },
    };
    this.mComp = mk(COMPOSITE, { tScene: { value: null }, tBloom: { value: null }, tBlur: { value: null }, ...this.grade });
    this.scale = 1;
    this.frameMs = [];
    this.autoScale = true;
    this.setQuality(qualityName);
  }

  setQuality(name) {
    this.q = { ...(QUALITY[name] || QUALITY.medium) };
    this.disposeTargets();
    const s = Math.min(this.q.msaa, this.maxSamples);
    this.rtScene = rt(4, 4, this.hdrType, { depth: true, samples: s });
    this.mips = [];
    for (let i = 0; i < this.q.bloomMips; i++) this.mips.push(rt(4, 4, this.hdrType));
    this.blurA = this.q.tilt ? rt(4, 4, this.hdrType) : null;
    this.blurB = this.q.tilt ? rt(4, 4, this.hdrType) : null;
    this.grade.uHasBlur.value = this.q.tilt ? 1 : 0;
    this.scale = 1;
    this.onQuality && this.onQuality(this.q);
    this.resize(true);
  }

  disposeTargets() {
    this.rtScene?.dispose();
    this.mips?.forEach((m) => m.dispose());
    this.blurA?.dispose(); this.blurB?.dispose();
  }

  resize(force) {
    const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dprMax);
    if (!force && w === this.cssW && h === this.cssH && dpr === this.dpr && this._lastScale === this.scale) return false;
    this.cssW = w; this.cssH = h; this.dpr = dpr; this._lastScale = this.scale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    const bw = Math.max(16, Math.round(w * dpr * this.scale)), bh = Math.max(16, Math.round(h * dpr * this.scale));
    this.rtScene.setSize(bw, bh);
    let mw = bw, mh = bh;
    for (const m of this.mips) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); m.setSize(mw, mh); }
    if (this.blurA) { this.blurA.setSize(Math.max(2, bw >> 2), Math.max(2, bh >> 2)); this.blurB.setSize(Math.max(2, bw >> 2), Math.max(2, bh >> 2)); }
    this.grade.uRes.value.set(w, h);
    return true;
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  render(scene, camera, dt) {
    const r = this.renderer;
    r.info.reset();
    this.grade.uTime.value += dt;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);
    // bloom chain
    const mips = this.mips;
    const src = this.rtScene;
    this.mPre.uniforms.tSrc.value = src.texture;
    this.mPre.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
    this.pass(this.mPre, mips[0]);
    for (let i = 1; i < mips.length; i++) {
      this.mDown.uniforms.tSrc.value = mips[i - 1].texture;
      this.mDown.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height);
      this.pass(this.mDown, mips[i]);
    }
    r.autoClear = false;
    for (let i = mips.length - 2; i >= 0; i--) {
      this.mUp.uniforms.tSrc.value = mips[i + 1].texture;
      this.mUp.uniforms.uTexel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height);
      this.mUp.uniforms.uWeight.value = 0.85;
      this.pass(this.mUp, mips[i]);
    }
    r.autoClear = true;
    if (this.blurA) {
      this.mCopyDown.uniforms.tSrc.value = src.texture;
      this.mCopyDown.uniforms.uTexel.value.set(2 / src.width, 2 / src.height);
      this.pass(this.mCopyDown, this.blurA);
      this.mCopyDown.uniforms.tSrc.value = this.blurA.texture;
      this.mCopyDown.uniforms.uTexel.value.set(1.5 / this.blurA.width, 1.5 / this.blurA.height);
      this.pass(this.mCopyDown, this.blurB);
    }
    const u = this.mComp.uniforms;
    u.tScene.value = src.texture;
    u.tBloom.value = mips[0].texture;
    u.tBlur.value = this.blurB ? this.blurB.texture : src.texture;
    this.pass(this.mComp, null);
  }

  // Simple dynamic resolution: drop render scale when frames are slow, recover when fast.
  track(ms) {
    if (!this.autoScale) return;
    this.frameMs.push(ms);
    if (this.frameMs.length < 45) return;
    const a = this.frameMs.slice().sort((x, y) => x - y);
    const med = a[a.length >> 1];
    this.frameMs.length = 0;
    let s = this.scale;
    if (med > 24 && s > this.q.minScale) s = Math.max(this.q.minScale, s - 0.1);
    else if (med < 15.5 && s < 1) s = Math.min(1, s + 0.05);
    if (s !== this.scale) { this.scale = s; this.resize(true); }
  }
}
