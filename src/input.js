// Keyboard + floating virtual joystick (touch or mouse drag anywhere on the canvas) + pinch/wheel zoom.
export class Input {
  constructor(el, stickEl) {
    this.el = el;
    this.keys = new Set();
    this.taps = new Set();
    this.move = { x: 0, z: 0 };
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, active: false };
    this.pinch = null;
    this.zoomDelta = 0;
    this.radius = 56;
    this.stickEl = stickEl;
    this.onAny = null;
    this.onTap = null;
    this.handlers = {};
    this.enabled = true;
    const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); };
    on(window, 'keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') return; // typing a username, not playing
      if (e.repeat && !/^(Arrow|Key[WASD])/.test(e.code)) return;
      // Preserve a brief direction tap even if keydown and keyup fall between frames.
      if (this.enabled && !e.repeat && /^(?:Arrow(?:Left|Right|Up|Down)|Key[WASD])$/.test(e.code)) this.taps.add(e.code);
      this.keys.add(e.code);
      this.onAny && this.onAny();
      const h = this.handlers[e.code];
      if (h && !e.repeat) { h(e); e.preventDefault(); }
      if (/^Arrow/.test(e.code) || e.code === 'Space') e.preventDefault();
    });
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => { this.keys.clear(); this.reset(); });
    this.pointers = new Map();
    on(el, 'pointerdown', (e) => this.down(e));
    on(window, 'pointermove', (e) => this.moveP(e), { passive: true });
    on(window, 'pointerup', (e) => this.up(e));
    on(window, 'pointercancel', (e) => this.up(e));
    on(el, 'wheel', (e) => { this.zoomDelta += Math.sign(e.deltaY) * 0.08; e.preventDefault(); }, { passive: false });
    on(el, 'contextmenu', (e) => e.preventDefault());
    on(document, 'gesturestart', (e) => e.preventDefault());
  }
  bind(code, f) { this.handlers[code] = f; }
  down(e) {
    this.onAny && this.onAny();
    if (!this.enabled || e.button !== 0) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { this.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
      this.release();
      return;
    }
    if (this.stick.id === null && this.pointers.size === 1) {
      const s = this.stick;
      s.id = e.pointerId; s.tap = true; s.t0 = e.timeStamp; s.ox = e.clientX; s.oy = e.clientY; s.x = 0; s.y = 0; s.active = true;
      this.radius = Math.max(44, Math.min(70, Math.min(innerWidth, innerHeight) * 0.11));
      this.drawStick();
    }
  }
  moveP(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoomDelta += (this.pinch.d - d) * 0.004;
      this.pinch.d = d;
      return;
    }
    const s = this.stick;
    if (s.id !== e.pointerId) return;
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
    const r = this.radius, len = Math.hypot(dx, dy);
    if (len > 9) s.tap = false;
    if (len > r) {
      // drag the joystick origin along so direction changes feel immediate
      const k = (len - r) / len;
      s.ox += dx * k; s.oy += dy * k;
      dx = e.clientX - s.ox; dy = e.clientY - s.oy;
    }
    s.x = dx / r; s.y = dy / r;
    this.drawStick();
  }
  up(e) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const s = this.stick;
    if (s.id === e.pointerId) {
      const tap = this.enabled && e.type === 'pointerup' && s.tap && e.timeStamp - s.t0 < 550 &&
        Math.hypot(e.clientX - s.ox, e.clientY - s.oy) < 10;
      this.release();
      if (tap) this.onTap?.(e.clientX, e.clientY);
    }
  }
  reset() { this.taps.clear(); this.pointers.clear(); this.pinch = null; this.release(); }
  release() {
    const s = this.stick;
    s.id = null; s.x = s.y = 0; s.active = false;
    this.drawStick();
  }
  drawStick() {
    const el = this.stickEl;
    if (!el) return;
    const s = this.stick;
    el.classList.toggle('on', s.active);
    if (!s.active) return;
    el.style.transform = `translate3d(${s.ox}px, ${s.oy}px, 0)`;
    el.style.setProperty('--r', this.radius + 'px');
    el.firstElementChild.style.transform = `translate3d(${s.x * this.radius}px, ${s.y * this.radius}px, 0)`;
  }
  update() {
    let x = 0, z = 0;
    const down = key => this.keys.has(key) || this.taps.has(key);
    if (down('KeyA') || down('ArrowLeft')) x -= 1;
    if (down('KeyD') || down('ArrowRight')) x += 1;
    if (down('KeyW') || down('ArrowUp')) z -= 1;
    if (down('KeyS') || down('ArrowDown')) z += 1;
    this.taps.clear();
    if (this.stick.active) {
      const m = Math.hypot(this.stick.x, this.stick.y);
      if (m > 0.12) { const g = Math.min(1, (m - 0.12) / 0.7); x += (this.stick.x / m) * g; z += (this.stick.y / m) * g; }
    }
    const m = Math.hypot(x, z);
    if (m > 1) { x /= m; z /= m; }
    this.move.x = this.enabled ? x : 0; this.move.z = this.enabled ? z : 0;
    const zd = this.zoomDelta; this.zoomDelta = 0;
    return zd;
  }
}
