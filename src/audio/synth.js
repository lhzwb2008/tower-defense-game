// Offline sample synthesis: every sound effect and music loop is generated as Float32 PCM in JS.
export const SR = 32000;

const TAU = Math.PI * 2;
let seed = 22222;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };

export function buf(sec) { return new Float32Array(Math.ceil(sec * SR)); }

// one-pole filters
function lp(x, cutoff) { const a = 1 - Math.exp(-TAU * cutoff / SR); let y = 0; for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; } return x; }
function hp(x, cutoff) { const a = Math.exp(-TAU * cutoff / SR); let y = 0, px = 0; for (let i = 0; i < x.length; i++) { y = a * (y + x[i] - px); px = x[i]; x[i] = y; } return x; }
// state-variable bandpass with variable cutoff function
function bp(x, fc, q = 1) {
  let low = 0, band = 0;
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin(Math.PI * Math.min(0.45 * SR, typeof fc === 'function' ? fc(i / SR) : fc) / SR);
    low += f * band; const high = x[i] - low - band / q; band += f * high; x[i] = band;
  }
  return x;
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const sat = (v, k = 1.5) => Math.tanh(v * k) / Math.tanh(k);

function normalize(x, peak = 0.9) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  if (m > 0) { const k = peak / m; for (let i = 0; i < x.length; i++) x[i] *= k; }
  // tiny fade in/out against clicks
  const f = Math.min(64, x.length >> 2);
  for (let i = 0; i < f; i++) { x[i] *= i / f; x[x.length - 1 - i] *= i / f; }
  return x;
}

function tone(x, start, dur, freq, { type = 'sine', a = 0.005, d = 0.2, vol = 1, slide = 0, vib = 0, vibF = 5.5, fm = 0, fmRatio = 2 } = {}) {
  const s0 = Math.floor(start * SR), n = Math.floor(dur * SR);
  let ph = 0, mph = 0;
  for (let i = 0; i < n && s0 + i < x.length; i++) {
    const t = i / SR;
    const f = freq * Math.pow(2, (slide * t) / dur) * (1 + vib * Math.sin(TAU * vibF * t));
    mph += TAU * f * fmRatio / SR;
    ph += TAU * f / SR + fm * Math.sin(mph) * TAU * f / SR * env(t, 0.001, d * 0.5);
    let v;
    const p = (ph / TAU) % 1;
    if (type === 'sine') v = Math.sin(ph);
    else if (type === 'tri') v = 1 - 4 * Math.abs(p - 0.5);
    else if (type === 'saw') v = 2 * p - 1;
    else if (type === 'square') v = p < 0.5 ? 1 : -1;
    else v = Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph);
    x[s0 + i] += v * env(t, a, d) * vol;
  }
}
function noise(x, start, dur, { a = 0.002, d = 0.1, vol = 1 } = {}) {
  const s0 = Math.floor(start * SR), n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < x.length; i++) x[s0 + i] += rnd() * env(i / SR, a, d) * vol;
}
// Karplus-Strong pluck
function pluck(x, start, freq, dur, vol = 1, bright = 0.5) {
  const s0 = Math.floor(start * SR), n = Math.floor(dur * SR);
  const L = Math.max(2, Math.round(SR / freq));
  const line = new Float32Array(L);
  for (let i = 0; i < L; i++) line[i] = rnd() * (0.5 + bright * 0.5);
  let idx = 0, prev = 0;
  const damp = 0.996 - (1 - bright) * 0.006;
  for (let i = 0; i < n && s0 + i < x.length; i++) {
    const v = line[idx];
    const nv = ((v + prev) * 0.5) * damp;
    prev = v; line[idx] = nv; idx = (idx + 1) % L;
    x[s0 + i] += v * vol * Math.min(1, (n - i) / (SR * 0.05));
  }
}
function kick(x, start, vol = 1) { tone(x, start, 0.35, 140, { d: 0.12, slide: -2.2, vol }); noise(x, start, 0.02, { d: 0.008, vol: vol * 0.3 }); }
function snare(x, start, vol = 1) {
  const tmp = buf(0.25); noise(tmp, 0, 0.25, { d: 0.07, vol }); bp(tmp, 2200, 0.8); tone(tmp, 0, 0.12, 210, { d: 0.05, vol: vol * 0.6 });
  mix(x, tmp, start);
}
function hat(x, start, vol = 1, open = false) { const tmp = buf(open ? 0.3 : 0.06); noise(tmp, 0, tmp.length / SR, { d: open ? 0.09 : 0.018, vol }); hp(tmp, 7000); mix(x, tmp, start); }
function mix(x, src, start, vol = 1) { const s0 = Math.floor(start * SR); for (let i = 0; i < src.length && s0 + i < x.length; i++) x[s0 + i] += src[i] * vol; }
function reverb(x, wet = 0.25, size = 1) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ b: new Float32Array(Math.round(d * size * SR / 44100)), i: 0 }));
  const aps = [225, 556].map((d) => ({ b: new Float32Array(Math.round(d * SR / 44100)), i: 0 }));
  const out = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) { const y = c.b[c.i]; c.b[c.i] = x[n] + y * 0.78; c.i = (c.i + 1) % c.b.length; s += y; }
    s *= 0.25;
    for (const a of aps) { const y = a.b[a.i]; const v = -s + y; a.b[a.i] = s + y * 0.5; a.i = (a.i + 1) % a.b.length; s = v; }
    out[n] = x[n] * (1 - wet) + s * wet;
  }
  return out;
}
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- sound effects
export const SFX = {
  bow() { const x = buf(0.28); noise(x, 0, 0.12, { d: 0.03, vol: 0.8 }); bp(x, (t) => 2400 - t * 9000, 1.5); pluck(x, 0, 180, 0.25, 0.6, 0.3); return normalize(x, 0.6); },
  cannon() { const x = buf(0.9); tone(x, 0, 0.8, 95, { d: 0.25, slide: -1.6, vol: 1 }); const n = buf(0.9); noise(n, 0, 0.9, { d: 0.18 }); lp(n, 900); mix(x, n, 0, 0.9); for (let i = 0; i < x.length; i++) x[i] = sat(x[i], 2.2); return normalize(reverb(x, 0.2), 0.95); },
  frost() { const x = buf(0.7); for (const [f, v] of [[1568, 0.5], [2349, 0.35], [3136, 0.25]]) tone(x, 0, 0.65, f, { d: 0.25, vol: v, fm: 1.4, fmRatio: 3.5 }); const n = buf(0.7); noise(n, 0, 0.5, { a: 0.01, d: 0.12, vol: 0.4 }); hp(n, 5000); mix(x, n, 0); return normalize(reverb(x, 0.3), 0.55); },
  zap() { const x = buf(0.35); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = rnd() * (Math.sin(TAU * 60 * t) > 0 ? 1 : 0.2) * env(t, 0.002, 0.09); } bp(x, (t) => 3000 + Math.sin(t * 300) * 1500, 1.2); tone(x, 0, 0.3, 120, { type: 'square', d: 0.08, vol: 0.25 }); return normalize(x, 0.6); },
  ballista() { const x = buf(0.5); pluck(x, 0, 70, 0.45, 1, 0.2); tone(x, 0, 0.2, 160, { d: 0.05, slide: -1, vol: 0.6 }); noise(x, 0, 0.05, { d: 0.015, vol: 0.5 }); lp(x, 2500); return normalize(x, 0.8); },
  flame() { const x = buf(0.5); noise(x, 0, 0.5, { a: 0.05, d: 0.25 }); bp(x, 700, 0.6); return normalize(x, 0.35); },
  hit() { const x = buf(0.12); noise(x, 0, 0.1, { d: 0.02 }); bp(x, 1500, 1); tone(x, 0, 0.08, 220, { d: 0.03, slide: -1, vol: 0.5 }); return normalize(x, 0.4); },
  hitMetal() { const x = buf(0.2); tone(x, 0, 0.18, 1900, { d: 0.05, fm: 2, fmRatio: 1.41, vol: 0.6 }); noise(x, 0, 0.04, { d: 0.01, vol: 0.3 }); return normalize(x, 0.4); },
  pop() { const x = buf(0.3); tone(x, 0, 0.25, 620, { d: 0.08, slide: -2.2, vol: 1 }); noise(x, 0, 0.06, { d: 0.015, vol: 0.35 }); lp(x, 3000); return normalize(x, 0.55); },
  popBig() { const x = buf(0.7); tone(x, 0, 0.6, 260, { d: 0.18, slide: -2.4, vol: 1 }); const n = buf(0.7); noise(n, 0, 0.6, { d: 0.14 }); lp(n, 1200); mix(x, n, 0, 0.7); return normalize(reverb(x, 0.2), 0.8); },
  coin() { const x = buf(0.4); tone(x, 0, 0.12, N(83), { type: 'harm', d: 0.06, vol: 0.5 }); tone(x, 0.06, 0.32, N(88), { type: 'harm', d: 0.15, vol: 0.6 }); return normalize(x, 0.45); },
  build() {
    const x = buf(1.3);
    for (let k = 0; k < 3; k++) { noise(x, k * 0.11, 0.06, { d: 0.015, vol: 0.6 }); tone(x, k * 0.11, 0.1, 400 + k * 40, { d: 0.03, vol: 0.4 }); }
    [72, 76, 79, 84].forEach((m, k) => pluck(x, 0.36 + k * 0.07, N(m), 0.9, 0.55, 0.7));
    tone(x, 0.36, 0.9, N(60), { type: 'tri', d: 0.4, vol: 0.3 });
    return normalize(reverb(x, 0.28), 0.75);
  },
  upgrade() { const x = buf(1.2); [72, 76, 79, 84, 88, 91].forEach((m, k) => tone(x, k * 0.06, 0.6, N(m), { type: 'harm', d: 0.22, vol: 0.45, fm: 0.6, fmRatio: 2 })); return normalize(reverb(x, 0.35), 0.7); },
  unlock() { const x = buf(1.4); for (let k = 0; k < 10; k++) tone(x, k * 0.05, 0.6, N(84 + ((k * 7) % 12)), { d: 0.2, vol: 0.3, fm: 1, fmRatio: 3 }); return normalize(reverb(x, 0.45, 1.3), 0.5); },
  horn() { const x = buf(1.6); for (const [m, st] of [[55, 0], [62, 0.45]]) { tone(x, st, 1.1, N(m), { type: 'saw', a: 0.08, d: 0.5, vol: 0.6, vib: 0.004 }); tone(x, st, 1.1, N(m + 12), { type: 'saw', a: 0.08, d: 0.4, vol: 0.25 }); } lp(x, 1400); return normalize(reverb(x, 0.35, 1.2), 0.75); },
  bossHorn() { const x = buf(2.6); for (const [m, st] of [[38, 0], [41, 0.7], [37, 1.4]]) { tone(x, st, 1.3, N(m), { type: 'saw', a: 0.1, d: 0.6, vol: 0.7 }); tone(x, st, 1.3, N(m + 6), { type: 'saw', a: 0.1, d: 0.6, vol: 0.35 }); } lp(x, 900); kick(x, 0, 1); kick(x, 0.7, 1); kick(x, 1.4, 1.2); for (let i = 0; i < x.length; i++) x[i] = sat(x[i], 1.6); return normalize(reverb(x, 0.4, 1.4), 0.9); },
  clear() { const x = buf(1.3); [[67, 0], [72, 0.12], [76, 0.24], [79, 0.36]].forEach(([m, t]) => pluck(x, t, N(m), 0.9, 0.6, 0.8)); tone(x, 0.36, 0.9, N(84), { type: 'harm', d: 0.4, vol: 0.3 }); return normalize(reverb(x, 0.3), 0.65); },
  leak() { const x = buf(0.9); tone(x, 0, 0.7, 90, { d: 0.25, slide: -1, vol: 1 }); tone(x, 0.05, 0.5, N(64), { type: 'square', d: 0.15, vol: 0.25, slide: -0.5 }); tone(x, 0.22, 0.5, N(61), { type: 'square', d: 0.15, vol: 0.25, slide: -0.5 }); lp(x, 2000); return normalize(x, 0.8); },
  stomp() { const x = buf(1.4); tone(x, 0, 1.2, 60, { d: 0.4, slide: -1, vol: 1 }); const n = buf(1.4); noise(n, 0, 1.4, { d: 0.35 }); lp(n, 300); mix(x, n, 0, 1); for (let i = 0; i < x.length; i++) x[i] = sat(x[i], 2.5); return normalize(reverb(x, 0.3), 1); },
  summon() { const x = buf(1.2); noise(x, 0, 1.2, { a: 0.3, d: 0.4 }); bp(x, (t) => 300 + t * 1800, 2); tone(x, 0, 1.1, N(45), { type: 'saw', a: 0.2, d: 0.5, vol: 0.3 }); return normalize(reverb(x, 0.4), 0.6); },
  tink() { const x = buf(0.25); tone(x, 0, 0.22, 2600, { d: 0.05, fm: 3, fmRatio: 1.37, vol: 0.6 }); tone(x, 0, 0.1, 700, { d: 0.02, vol: 0.4 }); return normalize(x, 0.4); },
  tick() { const x = buf(0.08); tone(x, 0, 0.07, 1250, { d: 0.015, vol: 1 }); return normalize(x, 0.3); },
  deny() { const x = buf(0.3); tone(x, 0, 0.12, 220, { type: 'square', d: 0.05, vol: 0.5 }); tone(x, 0.12, 0.15, 180, { type: 'square', d: 0.06, vol: 0.5 }); lp(x, 1500); return normalize(x, 0.35); },
  whoosh() { const x = buf(0.25); noise(x, 0, 0.22, { a: 0.03, d: 0.06 }); bp(x, (t) => 900 + t * 5000, 2); return normalize(x, 0.3); },
  click() { const x = buf(0.06); tone(x, 0, 0.05, 900, { d: 0.012 }); noise(x, 0, 0.01, { d: 0.003, vol: 0.4 }); return normalize(x, 0.35); },
  mine() { const x = buf(0.3); tone(x, 0, 0.25, N(91), { type: 'harm', d: 0.08, vol: 0.5 }); tone(x, 0.05, 0.25, N(96), { type: 'harm', d: 0.08, vol: 0.4 }); return normalize(x, 0.3); },
  spawn() { const x = buf(0.4); noise(x, 0, 0.35, { a: 0.05, d: 0.1 }); bp(x, (t) => 2000 - t * 3000, 3); return normalize(x, 0.25); },
  // tower blown up: low boom + metal clatter
  crash() {
    const x = buf(1.2); tone(x, 0, 0.9, 70, { d: 0.3, slide: -1.4, vol: 1 });
    const n = buf(1.2); noise(n, 0, 1.1, { d: 0.25 }); lp(n, 1400); mix(x, n, 0, 0.9);
    for (let k = 0; k < 5; k++) tone(x, 0.08 + k * 0.09, 0.2, 1300 + k * 370, { d: 0.05, fm: 2.5, fmRatio: 1.41, vol: 0.35 });
    for (let i = 0; i < x.length; i++) x[i] = sat(x[i], 2);
    return normalize(reverb(x, 0.25), 0.95);
  },
  // ratchet clicks then a bright chime
  repair() {
    const x = buf(0.9);
    for (let k = 0; k < 4; k++) { noise(x, k * 0.07, 0.03, { d: 0.008, vol: 0.7 }); tone(x, k * 0.07, 0.05, 1800, { d: 0.01, vol: 0.3 }); }
    [79, 84, 91].forEach((m, k) => tone(x, 0.3 + k * 0.07, 0.5, N(m), { type: 'harm', d: 0.18, vol: 0.45 }));
    return normalize(reverb(x, 0.3), 0.6);
  },
  chest() {
    const x = buf(1.6);
    [72, 76, 79, 83, 86, 88, 91, 95].forEach((m, k) => tone(x, k * 0.045, 0.7, N(m), { type: 'harm', d: 0.25, vol: 0.4, fm: 0.8, fmRatio: 3 }));
    const n = buf(1.6); noise(n, 0, 1.2, { a: 0.1, d: 0.4, vol: 0.3 }); hp(n, 6000); mix(x, n, 0);
    return normalize(reverb(x, 0.4, 1.2), 0.7);
  },
  powerup() {
    const x = buf(1.0);
    tone(x, 0, 0.8, N(60), { type: 'saw', a: 0.02, d: 0.35, slide: 2, vol: 0.4 });
    tone(x, 0.02, 0.8, N(67), { type: 'tri', a: 0.02, d: 0.35, slide: 2, vol: 0.35 });
    lp(x, 3500);
    return normalize(reverb(x, 0.3), 0.65);
  },
  fuse() { const x = buf(0.6); noise(x, 0, 0.55, { a: 0.02, d: 0.3, vol: 1 }); hp(x, 3500); bp(x, (t) => 4200 + Math.sin(t * 90) * 900, 1.2); return normalize(x, 0.3); },
  victory() {
    const x = buf(4.2);
    const seq = [[60, 0, 0.3], [64, 0.18, 0.3], [67, 0.36, 0.3], [72, 0.54, 0.9], [71, 1.2, 0.25], [72, 1.4, 0.25], [76, 1.6, 0.3], [79, 1.85, 1.6]];
    for (const [m, t, d] of seq) { tone(x, t, d + 0.4, N(m), { type: 'saw', a: 0.02, d: d * 0.8, vol: 0.4, vib: 0.004 }); tone(x, t, d + 0.4, N(m + 12), { type: 'harm', d: d * 0.6, vol: 0.2 }); }
    for (const m of [48, 55, 60, 64]) tone(x, 1.85, 2.2, N(m), { type: 'tri', a: 0.05, d: 0.9, vol: 0.25 });
    [0, 0.54, 1.85].forEach((t) => { kick(x, t, 0.8); hat(x, t, 0.3, true); });
    lp(x, 4000);
    return normalize(reverb(x, 0.35, 1.3), 0.85);
  },
  // a firework: a soft thump, a bright crack and a tail of crackles
  firework() {
    const x = buf(1.6);
    tone(x, 0, 0.5, 90, { d: 0.18, slide: -1.4, vol: 0.7 });
    const cr = buf(0.12); noise(cr, 0, 0.1, { a: 0.001, d: 0.025, vol: 1 }); hp(cr, 1800); mix(x, cr, 0.0);
    for (let k = 0; k < 22; k++) { const c = buf(0.03); noise(c, 0, 0.025, { a: 0.0005, d: 0.006, vol: 0.25 + Math.abs(rnd()) * 0.35 }); hp(c, 5000); mix(x, c, 0.18 + Math.abs(rnd()) * 1.1); }
    return normalize(reverb(x, 0.4, 1.4), 0.6);
  },
  // the crystal's light pillar going up: a rising shimmer
  pillar() {
    const x = buf(3.2);
    for (const [m, v] of [[72, 0.25], [79, 0.2], [84, 0.16], [91, 0.1]]) tone(x, 0, 2.8, N(m), { type: 'sine', a: 0.4, d: 1.4, vol: v, slide: 0.15, vib: 0.01, vibF: 7 });
    const sh = buf(3); noise(sh, 0, 2.8, { a: 0.8, d: 0.9, vol: 0.3 }); hp(sh, 6000); mix(x, sh, 0);
    return normalize(reverb(x, 0.5, 1.6), 0.6);
  },
  defeat() {
    const x = buf(3.5);
    [[67, 0], [63, 0.5], [60, 1.0], [55, 1.6]].forEach(([m, t]) => tone(x, t, 1.4, N(m), { type: 'saw', a: 0.05, d: 0.6, vol: 0.35, vib: 0.006 }));
    for (const m of [43, 50, 55]) tone(x, 1.6, 1.9, N(m), { type: 'tri', a: 0.1, d: 0.8, vol: 0.3 });
    lp(x, 1800);
    return normalize(reverb(x, 0.45, 1.4), 0.75);
  },
};

// ---------------------------------------------------------------- music (stereo loops)
function stereo(sec) { return [buf(sec), buf(sec)]; }
// wrap everything past the loop length back to the start so reverb tails continue seamlessly
function fold(x, sec) { const n = Math.floor(sec * SR); const out = x.slice(0, n); for (let i = n; i < x.length; i++) out[i - n] += x[i]; return out; }
function normLoop(a, b, peak) { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]), Math.abs(b[i])); const k = m ? peak / m : 1; for (let i = 0; i < a.length; i++) { a[i] *= k; b[i] *= k; } }
function pan(L, R, src, start, p = 0, vol = 1) { mix(L, src, start, vol * Math.min(1, 1 - p)); mix(R, src, start, vol * Math.min(1, 1 + p)); }

export function musicCalm() {
  const bpm = 92, beat = 60 / bpm, bars = 16, sec = bars * 4 * beat;
  const [L, R] = stereo(sec + 2.5);
  const prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  const mel = [76, 74, 72, 74, 76, 79, 76, 74, 72, 71, 72, 74, 72, 69, 67, 69];
  for (let bar = 0; bar < bars; bar++) {
    const ch = prog[bar % 4], t0 = bar * 4 * beat;
    const arp = buf(4 * beat + 1.2);
    for (let k = 0; k < 8; k++) pluck(arp, k * beat * 0.5, N(ch[k % 3] + (k >= 4 ? 12 : 0)), 1.1, 0.35, 0.55);
    pan(L, R, arp, t0, (bar % 2 ? 0.35 : -0.35), 0.8);
    const pad = buf(4 * beat + 0.5);
    for (const m of ch) tone(pad, 0, 4 * beat + 0.4, N(m), { type: 'tri', a: 0.6, d: 2.5, vol: 0.12, vib: 0.003 });
    lp(pad, 1200);
    pan(L, R, pad, t0, 0, 1);
    const bass = buf(4 * beat);
    tone(bass, 0, 2 * beat, N(ch[0] - 12), { type: 'tri', a: 0.02, d: 0.8, vol: 0.35 });
    tone(bass, 2 * beat, 2 * beat, N(ch[0] - 12 + 7), { type: 'tri', a: 0.02, d: 0.8, vol: 0.28 });
    pan(L, R, bass, t0, 0, 1);
    if (bar >= 4) {
      const fl = buf(4 * beat + 0.8);
      const a = mel[(bar * 2) % 16], b2 = mel[(bar * 2 + 1) % 16];
      tone(fl, 0, 2 * beat, N(a), { type: 'sine', a: 0.08, d: 1.2, vol: 0.22, vib: 0.006 });
      tone(fl, 2 * beat, 2 * beat, N(b2), { type: 'sine', a: 0.08, d: 1.2, vol: 0.22, vib: 0.006 });
      pan(L, R, fl, t0, 0.15, 1);
    }
    for (let k = 0; k < 8; k++) { const h = buf(0.06); noise(h, 0, 0.05, { d: 0.012, vol: k % 2 ? 0.05 : 0.08 }); hp(h, 6000); pan(L, R, h, t0 + k * beat * 0.5, 0.4, 1); }
  }
  const outL = fold(reverb(L, 0.3, 1.2), sec), outR = fold(reverb(R, 0.3, 1.25), sec);
  normLoop(outL, outR, 0.55);
  return [outL, outR];
}

export function musicBattle() {
  const bpm = 124, beat = 60 / bpm, bars = 16, sec = bars * 4 * beat;
  const [L, R] = stereo(sec + 2.0);
  const prog = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]]; // Dm Bb C A
  for (let bar = 0; bar < bars; bar++) {
    const ch = prog[bar % 4], t0 = bar * 4 * beat;
    const dr = buf(4 * beat + 0.4);
    for (let k = 0; k < 4; k++) { kick(dr, k * beat, k % 2 ? 0.7 : 1); if (k % 2) snare(dr, k * beat, 0.6); }
    if (bar % 4 === 3) for (let k = 0; k < 4; k++) snare(dr, 3 * beat + k * beat * 0.25, 0.3 + k * 0.1);
    for (let k = 0; k < 8; k++) hat(dr, k * beat * 0.5, k % 2 ? 0.18 : 0.28);
    pan(L, R, dr, t0, 0, 0.9);
    const bass = buf(4 * beat + 0.3);
    const pat = [0, 0, 12, 0, 0, 7, 0, 10];
    pat.forEach((o, k) => tone(bass, k * beat * 0.5, beat * 0.45, N(ch[0] - 12 + o), { type: 'saw', a: 0.005, d: 0.12, vol: 0.4 }));
    lp(bass, 700);
    pan(L, R, bass, t0, 0, 1);
    const str = buf(4 * beat + 0.3);
    for (let k = 0; k < 16; k++) for (const m of ch) tone(str, k * beat * 0.25, beat * 0.22, N(m + 12), { type: 'saw', a: 0.004, d: 0.05, vol: 0.06 });
    lp(str, 2600);
    pan(L, R, str, t0, bar % 2 ? 0.4 : -0.4, 1);
    if (bar % 2 === 0) {
      const br = buf(2.2);
      for (const m of ch) tone(br, 0, 1.6, N(m), { type: 'saw', a: 0.05, d: 0.6, vol: 0.12, vib: 0.004 });
      lp(br, 1500);
      pan(L, R, br, t0, 0, 1);
    }
    if (bar >= 8) {
      const ld = buf(4 * beat + 0.5);
      const notes = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12];
      notes.forEach((m, k) => tone(ld, k * beat, beat * 0.9, N(m), { type: 'square', a: 0.01, d: 0.25, vol: 0.07, vib: 0.005 }));
      lp(ld, 3000);
      pan(L, R, ld, t0, 0.2, 1);
    }
  }
  const outL = fold(reverb(L, 0.18, 1.0), sec), outR = fold(reverb(R, 0.18, 1.05), sec);
  normLoop(outL, outR, 0.6);
  for (let i = 0; i < outL.length; i++) { outL[i] = sat(outL[i], 1.2) * 0.9; outR[i] = sat(outR[i], 1.2) * 0.9; }
  return [outL, outR];
}
// ---------------------------------------------------------------- Christmas challenge music
// "Jingle Bells" (James Lord Pierpont, 1857, public domain), chorus in C: [midi, beats] per bar, and a chord per bar.
const JINGLE = [
  [[76, 1], [76, 1], [76, 2]], [[76, 1], [76, 1], [76, 2]], [[76, 1], [79, 1], [72, 1.5], [74, 0.5]], [[76, 4]],
  [[77, 1], [77, 1], [77, 1.5], [77, 0.5]], [[77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5]], [[76, 1], [74, 1], [74, 1], [76, 1]], [[74, 2], [79, 2]],
  [[76, 1], [76, 1], [76, 2]], [[76, 1], [76, 1], [76, 2]], [[76, 1], [79, 1], [72, 1.5], [74, 0.5]], [[76, 4]],
  [[77, 1], [77, 1], [77, 1], [77, 1]], [[77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5]], [[79, 1], [79, 1], [77, 1], [74, 1]], [[72, 4]],
];
const JCH = { C: [60, 64, 67], F: [65, 69, 72], G: [55, 59, 62, 65] };
const JPROG = ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'];
// a bell: a few inharmonic partials with long decays (celesta / music box)
function bell(x, start, freq, vol = 1, dec = 0.7) {
  tone(x, start, dec * 4, freq, { a: 0.002, d: dec, vol });
  tone(x, start, dec * 2, freq * 2.76, { a: 0.001, d: dec * 0.35, vol: vol * 0.35 });
  tone(x, start, dec, freq * 5.4, { a: 0.001, d: dec * 0.12, vol: vol * 0.18 });
}
// sleigh bells: a bright noise burst plus a cluster of tiny high bells
function sleigh(x, start, vol = 1) {
  const tmp = buf(0.18);
  noise(tmp, 0, 0.16, { a: 0.001, d: 0.05, vol });
  hp(tmp, 6500);
  for (const f of [5200, 6100, 7300]) tone(tmp, rnd() * 0.004 + 0.004, 0.15, f * (1 + rnd() * 0.02), { a: 0.001, d: 0.04, vol: vol * 0.25 });
  mix(x, tmp, start);
}
function jingle(bpm, battle) {
  const beat = 60 / bpm, bars = 16, sec = bars * 4 * beat;
  const [L, R] = stereo(sec + 2.5);
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 4 * beat, ch = JCH[JPROG[bar]];
    // melody: bells (calm) or a bright square lead doubled by bells (battle)
    const mel = buf(4 * beat + 3);
    let at = 0;
    for (const [m, d] of JINGLE[bar]) {
      if (battle) { tone(mel, at, d * beat * 0.9, N(m), { type: 'square', a: 0.005, d: 0.18, vol: 0.09, vib: 0.004 }); bell(mel, at, N(m + 12), 0.12, 0.35); }
      else bell(mel, at, N(m), 0.3, 0.8);
      at += d * beat;
    }
    if (battle) lp(mel, 4200);
    pan(L, R, mel, t0, 0.1, 1);
    // accompaniment: oom-pah bass and chords (pizzicato in the calm version)
    const acc = buf(4 * beat + 1.2);
    for (let k = 0; k < 4; k++) {
      const bassNote = ch[0] - 24 + (k % 2 ? 7 : 0);
      if (battle) tone(acc, k * beat, beat * 0.45, N(bassNote), { type: 'saw', a: 0.004, d: 0.12, vol: 0.32 });
      else tone(acc, k * beat, beat * 0.9, N(bassNote), { type: 'tri', a: 0.01, d: 0.4, vol: 0.3 });
      if (k % 2) for (const m of ch) pluck(acc, k * beat + (battle ? 0 : 0.02), N(m), 0.5, battle ? 0.12 : 0.16, 0.6);
    }
    if (battle) lp(acc, 1600);
    pan(L, R, acc, t0, bar % 2 ? 0.25 : -0.25, 1);
    // warm pad under the calm version
    if (!battle) { const pad = buf(4 * beat + 0.6); for (const m of ch) tone(pad, 0, 4 * beat + 0.5, N(m - 12), { type: 'tri', a: 0.5, d: 2.5, vol: 0.07, vib: 0.003 }); lp(pad, 900); pan(L, R, pad, t0, 0, 1); }
    // sleigh bells on the beat (eighths in battle), drums in battle
    const dr = buf(4 * beat + 0.4);
    for (let k = 0; k < (battle ? 8 : 4); k++) sleigh(dr, k * beat * (battle ? 0.5 : 1) + (battle && k % 2 ? 0.01 : 0), battle ? (k % 2 ? 0.16 : 0.24) : 0.13);
    if (battle) {
      for (let k = 0; k < 4; k++) { kick(dr, k * beat, k % 2 ? 0.7 : 1); if (k % 2) snare(dr, k * beat, 0.5); }
      if (bar % 4 === 3) for (let k = 0; k < 4; k++) snare(dr, 3 * beat + k * beat * 0.25, 0.25 + k * 0.08);
    }
    pan(L, R, dr, t0, 0.3, 0.9);
  }
  const outL = fold(reverb(L, battle ? 0.2 : 0.32, battle ? 1.0 : 1.3), sec), outR = fold(reverb(R, battle ? 0.2 : 0.32, battle ? 1.05 : 1.35), sec);
  normLoop(outL, outR, battle ? 0.6 : 0.55);
  return [outL, outR];
}
export function musicXmasCalm() { return jingle(104, false); }
export function musicXmasBattle() { return jingle(150, true); }

// ---------------------------------------------------------------- endings (campaign finale, Christmas)
// Finale: an original theme in C over strings, harp and bells, rising into a full last chord.
export function musicEnding() {
  const bpm = 84, beat = 60 / bpm, bars = 8, sec = bars * 4 * beat + 4;
  const [L, R] = stereo(sec + 3);
  const prog = [[48, 55, 64], [43, 55, 62], [45, 57, 64], [41, 57, 65], [48, 55, 64], [41, 57, 65], [43, 55, 62], [48, 55, 64]]; // C G Am F C F G C
  const mel = [[[64, 1], [67, 1], [72, 2]], [[71, 1.5], [69, 0.5], [67, 2]], [[69, 1], [72, 1], [76, 2]], [[74, 1], [72, 1], [69, 2]],
    [[67, 1], [72, 1], [76, 1.5], [74, 0.5]], [[77, 2], [76, 1], [74, 1]], [[74, 1], [76, 0.5], [74, 0.5], [71, 1], [67, 1]], [[72, 4]]];
  for (let bar = 0; bar < bars; bar++) {
    const ch = prog[bar], t0 = bar * 4 * beat, last = bar === bars - 1;
    const pad = buf(4 * beat + (last ? 5 : 0.6));
    for (const m of ch) for (const o of [0, 12]) tone(pad, 0, 4 * beat + (last ? 4.5 : 0.5), N(m + o), { type: 'saw', a: 0.35, d: last ? 3.5 : 2.6, vol: o ? 0.035 : 0.06, vib: 0.004 });
    lp(pad, last ? 2400 : 1500);
    pan(L, R, pad, t0, 0, 1);
    const harp = buf(4 * beat + 1.5);
    if (!last) for (let k = 0; k < 8; k++) pluck(harp, k * beat * 0.5, N(ch[k % 3] + 12 + (k >= 3 && k < 6 ? 12 : 0)), 1.2, 0.22, 0.6);
    else for (let k = 0; k < 6; k++) pluck(harp, k * 0.07, N([48, 55, 60, 64, 67, 72][k] + 12), 3, 0.25, 0.6);
    pan(L, R, harp, t0, bar % 2 ? 0.35 : -0.35, 1);
    const ld = buf(4 * beat + 3);
    let at = 0;
    for (const [m, d] of mel[bar]) {
      const dd = last ? 4.2 : d * beat;
      tone(ld, at, dd + 0.3, N(m), { type: 'tri', a: 0.05, d: last ? 2.5 : Math.max(0.5, dd * 0.9), vol: 0.2, vib: 0.006 });
      bell(ld, at, N(m + 12), 0.08, 0.6);
      at += d * beat;
    }
    pan(L, R, ld, t0, 0.1, 1);
    const bass = buf(4 * beat + 1);
    tone(bass, 0, 4 * beat + (last ? 0.8 : 0), N(ch[0] - 12), { type: 'tri', a: 0.03, d: 1.6, vol: 0.32 });
    pan(L, R, bass, t0, 0, 1);
    // soft timpani on each bar, a roll into the last one
    const dr = buf(4 * beat + 2);
    tone(dr, 0, 1.2, N(ch[0] - 24), { d: 0.5, vol: bar ? 0.35 : 0.5, slide: -0.1 });
    if (bar === bars - 2) for (let k = 0; k < 8; k++) tone(dr, 3 * beat + k * beat * 0.125, 0.3, N(36), { d: 0.12, vol: 0.12 + k * 0.03 });
    if (last) { const cy = buf(3); noise(cy, 0, 2.8, { a: 0.01, d: 0.9, vol: 0.35 }); hp(cy, 5000); mix(dr, cy, 0); }
    pan(L, R, dr, t0, 0, 1);
  }
  const outL = reverb(L, 0.34, 1.4), outR = reverb(R, 0.34, 1.45);
  normLoop(outL, outR, 0.6);
  return [outL.slice(0, Math.floor(sec * SR)), outR.slice(0, Math.floor(sec * SR))];
}
// Christmas ending: "Silent Night" (Franz Xaver Gruber, 1818, public domain) on a music box with strings and
// sleigh bells: its first eight bars and the closing four, in C, 3/4.
const SILENT = [
  [[67, 1.5], [69, 0.5], [67, 1]], [[64, 3]], [[67, 1.5], [69, 0.5], [67, 1]], [[64, 3]],
  [[74, 2], [74, 1]], [[71, 3]], [[72, 2], [72, 1]], [[67, 3]],
  [[72, 1.5], [67, 0.5], [64, 1]], [[67, 1.5], [65, 0.5], [62, 1]], [[60, 3]], [[60, 3]],
];
const SCH = ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G', 'C', 'C'];
export function musicXmasEnding() {
  const bpm = 96, beat = 60 / bpm, bars = SILENT.length, sec = bars * 3 * beat + 3;
  const [L, R] = stereo(sec + 3);
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 3 * beat, ch = JCH[SCH[bar]], last = bar >= bars - 2;
    const mel = buf(3 * beat + 3);
    let at = 0;
    for (const [m, d] of SILENT[bar]) { bell(mel, at, N(m + 12), 0.28, 0.9); tone(mel, at, d * beat + 0.2, N(m), { type: 'sine', a: 0.04, d: d * beat, vol: 0.12, vib: 0.005 }); at += d * beat; }
    pan(L, R, mel, t0, 0.1, 1);
    const acc = buf(3 * beat + 1.5);
    if (bar < bars - 1) {
      tone(acc, 0, 3 * beat, N(ch[0] - 24), { type: 'tri', a: 0.02, d: 1.2, vol: 0.3 });
      for (let k = 1; k < 3; k++) for (const m of ch) pluck(acc, k * beat, N(m), 0.8, 0.1, 0.5);
    }
    pan(L, R, acc, t0, bar % 2 ? 0.25 : -0.25, 1);
    const pad = buf(3 * beat + (last ? 3.5 : 0.6));
    for (const m of ch) tone(pad, 0, 3 * beat + (last ? 3 : 0.5), N(m - 12), { type: 'tri', a: 0.5, d: 2.5, vol: 0.08, vib: 0.003 });
    lp(pad, 1000);
    pan(L, R, pad, t0, 0, 1);
    const dr = buf(3 * beat + 0.4);
    for (let k = 0; k < 3; k++) if (bar < bars - 1) sleigh(dr, k * beat, k ? 0.07 : 0.11);
    pan(L, R, dr, t0, 0.3, 1);
  }
  const outL = reverb(L, 0.38, 1.5), outR = reverb(R, 0.38, 1.55);
  normLoop(outL, outR, 0.55);
  return [outL.slice(0, Math.floor(sec * SR)), outR.slice(0, Math.floor(sec * SR))];
}
