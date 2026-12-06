// Follow camera with smoothing, look-ahead, bounds, zoom, shake, plus intro fly-over and menu orbit.
import * as THREE from 'three';

export class CameraRig {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.5, 260);
    this.target = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.pitch = 0.95;        // radians below horizon
    this.zoom = 1;            // user zoom multiplier
    this.viewW = 27;          // world units visible across at the focus
    this.trauma = 0;
    this.mode = 'follow';
    this.t = 0;
    this.bounds = { x0: 0, z0: 0, x1: 30, z1: 20 };
  }

  setAspect(a) { this.cam.aspect = a; this.cam.updateProjectionMatrix(); }

  distance() {
    const a = this.cam.aspect;
    const vfov = (this.cam.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * a);
    const w = (a < 1 ? 15 : this.viewW) * this.zoom;
    let d = w / 2 / Math.tan(hfov / 2);
    // very wide screens (phones in landscape): keep enough depth visible as well
    const dv = (13.5 * this.zoom) / 2 / Math.tan(vfov / 2) * 0.9;
    d = Math.max(d, dv);
    return Math.min(d, 46);
  }

  viewHalf() { return this.distance() * 0.55; }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }

  snap(x, z) { this.target.set(x, 0, z); this.vel.set(0, 0, 0); }

  follow(dt, x, z, vx, vz) {
    const lead = 0.35;
    const tx = x + vx * lead, tz = z + vz * lead;
    const b = this.bounds;
    const k = 1 - Math.exp(-dt * 5.5);
    this.target.x += (Math.min(b.x1, Math.max(b.x0, tx)) - this.target.x) * k;
    this.target.z += (Math.min(b.z1, Math.max(b.z0, tz)) - this.target.z) * k;
  }

  update(dt) {
    this.t += dt;
    const d = this.distance();
    const tg = this.target;
    const p = this.pitch;
    this.pos.set(tg.x, tg.y + Math.sin(p) * d, tg.z + Math.cos(p) * d);
    this.cam.position.copy(this.pos);
    this.cam.lookAt(tg.x, tg.y, tg.z);
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma * 0.5;
      const t = this.t * 40;
      this.cam.position.x += Math.sin(t * 1.1) * s;
      this.cam.position.y += Math.sin(t * 1.7 + 1) * s * 0.6;
      this.cam.position.z += Math.sin(t * 1.3 + 2) * s;
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
    }
  }

  // free-form placement used by menu orbit and the level intro
  place(px, py, pz, lx, ly, lz) {
    this.cam.position.set(px, py, pz);
    this.cam.lookAt(lx, ly, lz);
  }
}
