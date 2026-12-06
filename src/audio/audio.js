// WebAudio playback: generated buffers, per-sound throttling, simple stereo/distance placement, music crossfade.
import { SR, SFX, musicCalm, musicBattle, musicXmasCalm, musicXmasBattle, musicEnding, musicXmasEnding } from './synth.js';

const ONCE = new Set(['ending', 'xmasEnding']);
const LIMITS = { bow: [0.045, 4], hit: [0.035, 4], hitMetal: [0.05, 3], pop: [0.03, 5], coin: [0.03, 6], zap: [0.06, 3], cannon: [0.08, 3], frost: [0.07, 3], ballista: [0.08, 2], flame: [0.12, 2], tink: [0.05, 2], tick: [0.05, 2], spawn: [0.15, 2], mine: [0.1, 2], whoosh: [0.06, 2], fuse: [0.25, 2], crash: [0.12, 2] };

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.raw = {};
    this.buffers = {};
    this.vol = { music: 0.55, sfx: 0.85 };
    this.last = {};
    this.active = {};
    this.track = null;
    this.ready = false;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { this.ctx = new AC(); }
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 8; this.comp.ratio.value = 4; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
    this.master = c.createGain();
    this.sfx = c.createGain();
    this.mus = c.createGain();
    this.sfx.connect(this.comp); this.mus.connect(this.master); this.comp.connect(this.master); this.master.connect(c.destination);
    this.applyVolume();
    for (const k in this.raw) this.toBuffer(k);
    return c;
  }

  applyVolume() {
    if (!this.ctx) return;
    this.sfx.gain.value = this.muted ? 0 : this.vol.sfx;
    this.mus.gain.value = this.muted ? 0 : this.vol.music * 0.8;
  }
  setVolume(music, sfx) { this.vol.music = music; this.vol.sfx = sfx; this.applyVolume(); }

  // call from a user gesture
  unlock() {
    const c = this.ensure();
    if (c && c.state !== 'running') c.resume().catch(() => {});
  }

  toBuffer(name) {
    const d = this.raw[name];
    if (!d || !this.ctx || this.buffers[name]) return;
    const chans = Array.isArray(d) ? d : [d];
    const b = this.ctx.createBuffer(chans.length, chans[0].length, SR);
    chans.forEach((ch, i) => b.copyToChannel ? b.copyToChannel(ch, i) : b.getChannelData(i).set(ch));
    this.buffers[name] = b;
  }

  // Synthesize everything in a worker; fall back to the main thread (yielding between sounds) if workers fail.
  generate(onProgress) {
    const total = Object.keys(SFX).length + 6;
    let done = 0;
    // a track starts as soon as it is ready (the Christmas tracks come last and need not hold up the others)
    const got = (name, chans) => { this.raw[name] = chans.length === 1 ? chans[0] : chans; this.toBuffer(name); onProgress && onProgress(++done / total, name); if (this.wantTrack === name && this.buffers[name]) this.music(name); };
    const finish = () => { this.ready = true; if (this.wantTrack) { const w = this.wantTrack; this.wantTrack = null; this.music(w); } };
    return new Promise((resolve) => {
      let w = null;
      try {
        // eslint-disable-next-line no-undef
        const url = URL.createObjectURL(new Blob([__AUDIO_WORKER__], { type: 'text/javascript' }));
        w = new Worker(url);
        w.onmessage = (ev) => {
          if (ev.data.done) { w.terminate(); URL.revokeObjectURL(url); finish(); resolve(); return; }
          got(ev.data.name, ev.data.chans);
        };
        w.onerror = (e) => { e.preventDefault && e.preventDefault(); w.terminate(); w = null; this.generateLocal(got).then(() => { finish(); resolve(); }); };
      } catch { this.generateLocal(got).then(() => { finish(); resolve(); }); }
    });
  }

  async generateLocal(got) {
    const tick = () => new Promise((r) => setTimeout(r, 0));
    for (const n of Object.keys(SFX)) { if (!this.raw[n]) got(n, [SFX[n]()]); await tick(); }
    if (!this.raw.calm) got('calm', musicCalm()); await tick();
    if (!this.raw.battle) got('battle', musicBattle()); await tick();
    if (!this.raw.xmasCalm) got('xmasCalm', musicXmasCalm()); await tick();
    if (!this.raw.xmasBattle) got('xmasBattle', musicXmasBattle()); await tick();
    if (!this.raw.ending) got('ending', musicEnding()); await tick();
    if (!this.raw.xmasEnding) got('xmasEnding', musicXmasEnding());
  }

  play(name, o = {}) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.muted) return;
    const b = this.buffers[name];
    if (!b) return;
    const now = c.currentTime;
    const lim = LIMITS[name];
    if (lim) {
      if (now - (this.last[name] || 0) < lim[0]) return;
      if ((this.active[name] || 0) >= lim[1]) return;
    }
    this.last[name] = now;
    const src = c.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = (o.rate || 1) * (o.jitter === false ? 1 : 1 + (Math.random() - 0.5) * 0.08);
    const g = c.createGain();
    g.gain.value = o.vol ?? 1;
    let node = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); node = p; }
    src.connect(g);
    node.connect(this.sfx);
    this.active[name] = (this.active[name] || 0) + 1;
    src.onended = () => { this.active[name]--; };
    src.start();
  }

  music(name) {
    this.wantTrack = name;
    const c = this.ctx;
    if (!c || (name ? !this.buffers[name] : !this.ready) || (this.track && this.track.name === name)) return;
    const now = c.currentTime;
    if (this.track) {
      const old = this.track;
      old.g.gain.cancelScheduledValues(now);
      old.g.gain.setValueAtTime(old.g.gain.value, now);
      old.g.gain.linearRampToValueAtTime(0, now + 1.2);
      old.src.stop(now + 1.3);
    }
    this.track = null;
    if (!name || !this.buffers[name]) return;
    const src = c.createBufferSource();
    src.buffer = this.buffers[name];
    src.loop = !ONCE.has(name); // the endings play once
    const g = c.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(1, now + 1.5);
    src.connect(g); g.connect(this.mus);
    src.start(now + 0.05);
    this.track = { name, src, g };
  }
}
