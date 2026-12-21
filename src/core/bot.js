// Scripted player used for balance testing (and usable as an attract-mode demo).
// skill 'good': chases coins mid-wave and saves for strong builds; 'casual': only spends what it has
// and leaves mid-wave coins on the ground (they are vacuumed at wave end).
import { TOWERS, ENEMIES, ITEMS } from './defs.js';
import { WalkGrid } from './walk.js';
import { PAD_R } from './layout.js';

export class Bot {
  constructor(sim, skill = 'good') {
    this.sim = sim;
    this.skill = skill;
    this.t = 0;
    this.think = 0;
    this.goal = null;
    this.route = [];
    this.stuck = 0;
    this.lastPos = { x: sim.builder.x, z: sim.builder.z };
    const lay = sim.lay;
    this.grid = new WalkGrid(lay);
    // how much of each route (ground paths, then air lanes) every pad covers
    this.cover = new Map();
    this.routeCov = new Map();
    const routes = [...lay.paths, ...lay.air];
    this.nGround = lay.paths.length;
    for (const p of sim.pads) {
      const def = TOWERS[p.t];
      const rc = routes.map(() => 0);
      if (def.kind !== 'mine') {
        const r = def.levels[0].range;
        lay.paths.forEach((path, i) => { if (def.ground) rc[i] = path.coverage(p.x, p.z, r, 0.5); });
        lay.air.forEach((a, i) => { if (def.air) rc[this.nGround + i] = a.coverage(p.x, p.z, r, 0.5); });
      }
      this.routeCov.set(p, rc);
      let c = 0;
      rc.forEach((v, i) => { c += i < this.nGround ? v : v * 0.7; });
      this.cover.set(p, c);
    }
  }

  // routes used by the current and next wave, with how well built towers already cover them
  threats() {
    const s = this.sim, used = new Set();
    for (let w = Math.max(0, s.wave - 1); w < Math.min(s.waves, s.wave + 1); w++) {
      for (const g of s.L.waves[w].groups) {
        const fly = ENEMIES[g.e].flying;
        if (fly) used.add(this.nGround + (s.lay.airExplicit ? (g.air ?? 0) % s.lay.air.length : g.p % s.lay.air.length));
        else used.add(g.p);
      }
    }
    const have = new Map();
    for (const r of used) {
      let c = 0;
      for (const p of s.pads) if (p.tower) c += this.routeCov.get(p)[r] * (p.tower.lv + 1);
      have.set(r, c);
    }
    return have;
  }

  upcoming() {
    const s = this.sim, types = new Set();
    for (let w = s.wave; w < s.waves; w++) for (const g of s.L.waves[w].groups) types.add(g.e);
    return types;
  }

  score(pad, act) {
    const s = this.sim, def = TOWERS[pad.t];
    const left = s.waves - s.wave;
    if (def.kind === 'mine') {
      const combat = s.pads.filter((p) => p.tower && p.def.kind !== 'mine').length;
      if (combat < 2) return -1;
      if (act.kind === 'build') return left >= 5 ? 75 : left >= 3 ? 25 : -1;
      return left >= 5 ? 35 : -1;
    }
    const up = this.upcoming();
    let fit = 1;
    const has = (t) => up.has(t);
    if (pad.t === 'cannon' && (has('beetle') || has('splitter'))) fit += 0.3;
    if (pad.t === 'frost' && has('wolf')) fit += 0.3;
    if ((pad.t === 'tesla' || pad.t === 'ballista') && (has('knight') || has('ogre') || has('golem'))) fit += 0.4;
    if (def.air && (has('bat') || has('dragon'))) fit += 0.3;
    if ((pad.t === 'tesla' || pad.t === 'flame' || pad.t === 'frost') && has('warden')) fit -= 0.2;
    const cov = this.cover.get(pad);
    const rc = this.routeCov.get(pad);
    for (const [r, have] of this.threats()) if (rc[r] > 2 && have < 25) fit += 0.8 * (1 - have / 25);
    if (act.kind === 'build') return (40 + cov * 1.6) * fit;
    return (22 + cov * 1.2) * fit * (act.lv === 2 ? 1.1 : 1);
  }

  choose() {
    const s = this.sim;
    let best = null, bs = -1, bestAff = null, ba = -1;
    for (const p of s.pads) {
      const act = s.padAction(p);
      if (!act) continue;
      const sc = this.score(p, act);
      if (sc < 0) continue;
      if (sc > bs) { bs = sc; best = { p, act, sc }; }
      if (act.cost <= s.gold && sc > ba) { ba = sc; bestAff = { p, act, sc }; }
    }
    if (this.skill === 'casual') return bestAff;
    if (bestAff && (bestAff === best || bestAff.sc >= best.sc * 0.7)) return bestAff;
    return best && best.act.cost <= s.gold ? best : bestAff && bestAff.sc >= (best?.sc || 0) * 0.55 ? bestAff : null;
  }

  update(dt) {
    const s = this.sim, b = s.builder;
    this.t += dt;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = this.skill === 'casual' ? 1.2 : 0.3;
      this.useItems();
      this.plan();
    }
    // follow the route
    let tx = null, tz = null;
    while (this.route.length && Math.hypot(this.route[0].x - b.x, this.route[0].z - b.z) < 0.35) this.route.shift();
    if (this.route.length) { tx = this.route[0].x; tz = this.route[0].z; }
    else if (this.goal) { tx = this.goal.x; tz = this.goal.z; }
    if (tx != null) {
      const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
      const arrive = this.goal && this.goal.stand && !this.route.length && d < 0.45;
      if (arrive) { s.input.x = 0; s.input.z = 0; }
      else { s.input.x = dx / (d || 1); s.input.z = dz / (d || 1); }
    } else { s.input.x = 0; s.input.z = 0; }
    const moved = Math.hypot(b.x - this.lastPos.x, b.z - this.lastPos.z);
    if (Math.hypot(s.input.x, s.input.z) > 0.1 && moved < 0.5 * dt) this.stuck += dt; else this.stuck = 0;
    this.lastPos.x = b.x; this.lastPos.z = b.z;
    if (this.stuck > 0.6) { this.stuck = 0; this.route = []; this.goal = null; this.think = 0; }
  }

  // items in the slots: 'good' waits for the moment they matter most, 'casual' fires them off early
  useItems() {
    const s = this.sim;
    if (!s.items.some(Boolean)) return;
    const alive = s.enemies.filter((e) => e.alive);
    const left = (e) => e.path.length - e.s;
    const good = this.skill === 'good';
    for (let i = 0; i < s.items.length; i++) {
      const id = s.items[i];
      if (!id || s.itemBlock(id)) continue;
      let go = false;
      if (id === 'repair') go = s.lives <= s.maxLives - ITEMS.repair.n;
      else if (!good) go = alive.length >= 4;
      else {
        const close = alive.filter((e) => left(e) < 10);
        const bigNear = alive.some((e) => e.big && left(e) < 14);
        if (id === 'freeze') go = bigNear || close.length >= 6;
        else if (id === 'rage') go = alive.length >= 12 || alive.some((e) => e.big);
        else if (id === 'meteor' && alive.length) {
          let front = alive[0];
          for (const e of alive) if (left(e) < left(front)) front = e;
          const n = alive.filter((e) => (e.x - front.x) ** 2 + (e.z - front.z) ** 2 < ITEMS.meteor.r ** 2).length;
          go = n >= 5 || (front.big && left(front) < 12);
        }
      }
      if (go && s.useItem(i)) return; // one per think
    }
  }
  // a shop circle worth walking to with gold left over after the dearest build or upgrade still to come
  shopGoal() {
    const s = this.sim;
    if (!s.shop || !s.items.includes(null)) return null;
    let reserve = 0;
    for (const p of s.pads) { const a = s.padAction(p); if (a && a.kind !== 'repair' && p.open) reserve = Math.max(reserve, a.cost); }
    if (this.skill === 'casual') reserve *= 1.5;
    const want = (id) => id && id !== 'dynamite' && (id !== 'repair' || s.lives <= s.maxLives - 5);
    let best = null, bp = Infinity;
    for (const c of s.shop.cells) {
      if (c.kind !== 'item' || !want(s.shop.stock[c.i])) continue;
      const pr = s.itemPrice(s.shop.stock[c.i]);
      if (pr < bp && s.gold - pr >= reserve) { bp = pr; best = c; }
    }
    if (best) return best;
    const rc = s.refreshCost(), cell = s.shop.cells.find((c) => c.kind === 'refresh');
    return this.skill === 'good' && s.gold - rc - s.shop.base * 1.2 >= reserve ? cell : null;
  }

  // broken tower worth repairing first (value per distance), or null
  repairTarget() {
    const s = this.sim, b = s.builder;
    let best = null, bv = 0;
    for (const p of s.pads) {
      if (!p.tower || !p.tower.broken) continue;
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      const v = (p.tower.spent + 40) / (d + 4);
      if (v > bv) { bv = v; best = p; }
    }
    return best;
  }

  plan() {
    const s = this.sim, b = s.builder;
    if (s.phase === 'prep' && s.wave === 0) {
      const pick = this.choose();
      if (!pick || pick.act.cost > s.gold || s.time > 30) { s.startWave(); }
    }
    if (b.onPad && b.act && s.gold >= b.act.cost && b.dwell > 0) return; // keep standing
    // a chest right next to us is worth the detour
    const near = s.chests.find((c) => Math.hypot(c.x - b.x, c.z - b.z) < (this.skill === 'good' ? 7 : 4));
    const fix = this.repairTarget();
    if (fix && !(near && Math.hypot(near.x - b.x, near.z - b.z) < 3)) {
      const a = Math.atan2(b.x - fix.x, b.z - fix.z);
      this.setGoal({ x: fix.x + Math.sin(a) * 1.25, z: fix.z + Math.cos(a) * 1.25, stand: true, pad: fix });
      return;
    }
    if (near) { this.setGoal({ x: near.x, z: near.z, stand: false }); return; }
    const pick = this.choose();
    let goal = null;
    if (pick && pick.act.cost <= s.gold) {
      const p = pick.p;
      if (b.lock === p) {
        // just finished something here: step off the pad, then come back
        const a = Math.atan2(b.x - p.x, b.z - p.z);
        goal = { x: p.x + Math.sin(a) * 2.6, z: p.z + Math.cos(a) * 2.6, stand: false };
      } else if (p.tower) {
        const a = Math.atan2(b.x - p.x, b.z - p.z);
        goal = { x: p.x + Math.sin(a) * 1.25, z: p.z + Math.cos(a) * 1.25, stand: true, pad: p };
      } else { const c = p.cells?.[0] || p; goal = { x: c.x, z: c.z, stand: true, pad: p }; } // the default cell
    } else if ((goal = this.shopGoal())) {
      // walk into the circle, then press buy (the shop never sells by standing alone)
      if (b.shopCell === goal) { s.shopNow(); this.setGoal(null); return; }
      goal = { x: goal.x, z: goal.z, stand: true };
    } else {
      const chase = this.skill === 'good' || s.phase === 'prep';
      let best = null, bv = 0;
      for (const c of s.coins) {
        if (c.st >= 2) continue;
        if (!chase && c.src !== 'mine') continue;
        let v = c.v;
        for (const o of s.coins) if (o !== c && o.st < 2 && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 4) v += o.v;
        const d = Math.hypot(c.x - b.x, c.z - b.z);
        const sc = v / (d + 3);
        if (sc > bv) { bv = sc; best = c; }
      }
      if (best && (this.skill === 'good' || bv > 1.2)) goal = { x: best.x, z: best.z, stand: false };
      else if (pick) goal = { x: pick.p.x + 1.6, z: pick.p.z + 0.4, stand: true };
    }
    this.setGoal(goal);
  }

  setGoal(goal) {
    const b = this.sim.builder;
    if (!goal) { this.goal = null; this.route = []; return; }
    if (!this.goal || Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > 0.6 || !this.route.length) {
      this.route = this.grid.astar(b.x, b.z, goal.x, goal.z);
      if (this.route.length) { const last = this.route[this.route.length - 1]; last.x = goal.x; last.z = goal.z; }
    }
    this.goal = goal;
  }
}

export function runBot(SimClass, L, skill, opts = {}) {
  const sim = new SimClass(L, opts);
  const bot = new Bot(sim, skill);
  const dt = 1 / 60;
  let t = 0;
  const log = [];
  while (!sim.result && t < 60 * 60) {
    bot.update(dt);
    sim.step(dt);
    for (const ev of sim.events) if (ev.type === 'waveClear' || ev.type === 'win' || ev.type === 'lose') log.push({ t: +t.toFixed(0), ev: ev.type, n: ev.n ?? sim.wave, lives: sim.lives, gold: sim.gold });
    sim.events.length = 0;
    t += dt;
  }
  return { sim, log, t };
}
