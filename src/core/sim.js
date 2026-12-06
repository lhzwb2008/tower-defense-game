// Headless game simulation. No DOM or three.js: the presenter reads state and drains `events`.
import { TOWERS, ENEMIES, ELITE, CHIEF, BUILD_DWELL, REPAIR_DWELL, BUILDER, BUFFS, ITEMS, ITEM_ORDER, SHOP, DEMOLISH } from './defs.js';
import { buildLayout, PAD_R } from './layout.js';
import { RNG } from './rng.js';

export const DT = 1 / 60;
const TOWER_R = 0.72;
const TOWER_TRIGGER = 1.8;
const CHEST_LIFE = 20;
const CHEST_R = 1.1;
const RAGE_RATE = 1.6;
const HASTE = { speed: 1.4, dwell: 2 };
const BREATH = { every: 8, r: 8 };   // hard-mode dragon fireball at a tower

export class Sim {
  constructor(L, opts = {}) {
    this.L = L;
    this.D = L.diff || { id: 'easy' };
    this.lay = opts.layout || buildLayout(L);
    const pk = (this.perks = opts.perks || {});
    this.rng = new RNG(opts.seed ?? L.id * 1013 + 7);
    this.time = 0;
    this.gold = L.gold + (pk.gold || 0) * 40;
    this.maxLives = L.lives + (pk.lives || 0) * 2;
    this.lives = this.maxLives;
    this.wave = 0;
    this.waves = L.waves.length;
    this.phase = 'prep';
    this.prepT = Infinity;
    this.events = [];
    this.enemies = [];
    this.projectiles = [];
    this.coins = [];
    this.chests = [];
    this.buffs = { rage: 0, haste: 0 };
    this.chestWave = false;
    this.nextId = 1;
    this.spawnQ = [];
    this.spawnI = 0;
    this.dwellTime = BUILD_DWELL - (pk.dwell || 0) * 0.35;
    // a spot with a tower choice has one standing circle per tower around it (layout.js); no room = no choice
    this.pads = L.pads.map((p, i) => {
      const cells = this.lay.padCells.get(p.id) || [];
      return { i, id: p.id, t: p.t, def: TOWERS[p.t], opts: cells.length > 1 ? p.opts : [p.t], cells, demo: L.tutorial ? null : this.lay.padDemo.get(p.id) || null, x: p.x, z: p.z, u: p.u ?? null, open: p.u == null, tower: null };
    });
    // item shop (not in the tutorial level): stock = item id per circle (null = sold), refreshed free at each wave
    this.items = Array(SHOP.slots).fill(null);
    this.traps = [];
    this.shop = !L.tutorial && this.lay.shop && SHOP.base[L.id] ? { ...this.lay.shop, base: SHOP.base[L.id], stock: [], refreshes: 0, rng: new RNG((opts.seed ?? L.id) * 31 + 5) } : null;
    if (this.shop) this.restock();
    this.builder = {
      x: L.start[0], z: L.start[1], vx: 0, vz: 0, dir: Math.PI, r: BUILDER.radius,
      speed: BUILDER.speed * (1 + (pk.speed || 0) * 0.08), magnet: BUILDER.magnet * (1 + (pk.magnet || 0) * 0.25),
      atkDmg: BUILDER.atkDmg * (1 + (pk.wrench || 0) * 0.4), atkCd: 0,
      onPad: null, act: null, dwell: 0, blocked: false, lock: null, state: 'idle', cell: null, shopCell: null, shopAct: null, shopLock: null, demoPad: null, demoLock: null,
    };
    this.input = { x: 0, z: 0 };
    this.stats = { kills: 0, gold: 0, spent: 0, leaks: 0, built: 0, early: 0, maxGold: this.gold, broken: 0, repairs: 0, chests: 0, bought: 0, used: 0, shopSpent: 0, demolished: 0 };
    this.result = null;
    this._o = {};
  }

  emit(type, data = {}) { data.type = type; this.events.push(data); }

  // ---------------------------------------------------------------- actions
  // pick which tower an empty build spot makes (pad.opts, difficulty.js padOptions); restarts the build timer
  choose(pad, t) {
    if (!pad || pad.tower || pad.t === t || !pad.opts.includes(t)) return false;
    pad.t = t; pad.def = TOWERS[t];
    if (this.builder.onPad === pad) this.builder.dwell = 0;
    this.emit('choose', { pad });
    return true;
  }
  padAction(pad) {
    if (!pad || !pad.open) return null;
    if (pad.tower && pad.tower.broken) return { kind: 'repair', lv: pad.tower.lv, cost: 0 };
    const lv = pad.tower ? pad.tower.lv + 1 : 0;
    if (lv >= pad.def.levels.length) return null;
    return { kind: pad.tower ? 'upgrade' : 'build', lv, cost: pad.def.levels[lv].cost };
  }

  doAction(pad, act) {
    if (act.kind === 'repair') {
      pad.tower.broken = false;
      pad.tower.cd = Math.min(pad.tower.cd, 0.2);
      this.stats.repairs++;
      this.emit('repair', { pad });
      return;
    }
    this.gold -= act.cost;
    this.stats.spent += act.cost;
    if (act.kind === 'build') {
      pad.tower = { lv: 0, cd: 0.4, angle: Math.atan2(this.lay.base.x - pad.x, this.lay.base.z - pad.z), stunT: 0, store: 0, mineT: 0,
        shots: 0, firing: false, spent: act.cost, dmg: 0, kills: 0, tgt: null, broken: false };
      this.stats.built++;
      for (const q of this.pads) if (!q.open && q.u === pad.id) { q.open = true; this.emit('unlock', { pad: q }); }
      this.emit('build', { pad });
    } else {
      pad.tower.lv = act.lv;
      pad.tower.spent += act.cost;
      this.emit('upgrade', { pad });
    }
  }

  // ---------------------------------------------------------------- shop and items
  itemPrice(id) { return Math.round((this.shop.base * ITEMS[id].price) / 5) * 5; }
  refreshCost() { return Math.round((this.shop.base * SHOP.refresh * (1 + SHOP.grow * this.shop.refreshes)) / 5) * 5; }
  // three different items, at random
  restock() {
    const S = this.shop, left = [...ITEM_ORDER];
    S.stock = S.cells.filter((c) => c.kind === 'item').map(() => left.splice(Math.floor(S.rng.next() * left.length), 1)[0]);
  }
  // what standing in a shop circle does now: buy / refresh (with cost) or why not (sold, full)
  shopAction(c) {
    if (c.kind === 'refresh') return { kind: 'refresh', cost: this.refreshCost() };
    const id = this.shop.stock[c.i];
    if (!id) return { kind: 'sold' };
    if (!this.items.includes(null)) return { kind: 'full', item: id, cost: this.itemPrice(id) };
    return { kind: 'buy', item: id, cost: this.itemPrice(id) };
  }
  shopDo(c, act) {
    this.gold -= act.cost;
    this.stats.spent += act.cost; this.stats.shopSpent += act.cost;
    if (act.kind === 'refresh') { this.shop.refreshes++; this.restock(); this.emit('shopRefresh', { free: false, cost: act.cost }); return; }
    const slot = this.items.indexOf(null);
    this.items[slot] = act.item;
    this.shop.stock[c.i] = null;
    this.stats.bought++;
    this.emit('shopBuy', { item: act.item, slot, cell: c });
  }
  // null when the item in a slot can be used now, else why not
  itemBlock(id) {
    const b = this.builder;
    const foes = this.enemies.some((e) => e.alive);
    if (id === 'freeze' || id === 'meteor' || id === 'rage') return foes ? null : 'noFoe';
    if (id === 'repair') return this.lives >= this.maxLives ? 'fullLife' : null;
    if (id === 'dynamite') {
      if (this.lay.pathDist(b.x, b.z) > this.lay.halfW + 0.9) return 'farRoad';
      return this.traps.length >= SHOP.traps ? 'traps' : null;
    }
    return null;
  }
  useItem(slot) {
    const id = this.items[slot];
    if (!id || this.phase === 'won' || this.phase === 'lost') return false;
    const why = this.itemBlock(id);
    if (why) { this.emit('itemNo', { item: id, why }); return false; }
    this.items[slot] = null;
    this.stats.used++;
    const I = ITEMS[id], b = this.builder, alive = this.enemies.filter((e) => e.alive), out = { item: id, slot, hits: [] };
    const hit = (e) => out.hits.push({ x: e.x, y: e.y, z: e.z, flying: e.flying, h: e.def.h });
    if (id === 'freeze') {
      for (const e of alive) {
        if (e.unstop) continue;
        const ft = e.big ? I.bigDur : I.dur;
        e.stunT = Math.max(e.stunT, ft); e.frozen = Math.max(e.frozen, ft);
        hit(e);
      }
    } else if (id === 'meteor') {
      // the enemy closest to the castle (by route left) and everything around it
      let front = alive[0];
      for (const e of alive) if (e.path.length - e.s < front.path.length - front.s) front = e;
      out.x = front.x; out.z = front.z; out.r = I.r;
      for (const e of alive) if ((e.x - front.x) ** 2 + (e.z - front.z) ** 2 < I.r * I.r) { hit(e); this.hurt(e, e.maxHp * (e.big ? I.bigPct : I.pct), 'true', null); }
    } else if (id === 'rage') this.buffs.rage = Math.max(this.buffs.rage, I.dur);
    else if (id === 'repair') { const n = Math.min(I.n, this.maxLives - this.lives); this.lives += n; out.n = n; }
    else if (id === 'dynamite') {
      const tr = { id: this.nextId++, x: b.x, z: b.z, t: 0 };
      this.traps.push(tr);
      out.trap = tr;
    }
    this.emit('item', out);
    return true;
  }
  updateTraps(dt) {
    const I = ITEMS.dynamite;
    for (const tr of this.traps) {
      tr.t += dt;
      if (tr.t < 0.6) continue; // armed after a moment
      const trig = this.enemies.find((e) => e.alive && !e.flying && (e.x - tr.x) ** 2 + (e.z - tr.z) ** 2 < (I.near + e.def.r) ** 2);
      if (!trig) continue;
      tr.dead = true;
      const hits = [];
      for (const e of this.enemies) {
        if (!e.alive || e.flying || (e.x - tr.x) ** 2 + (e.z - tr.z) ** 2 > I.r * I.r) continue;
        hits.push(e);
        this.hurt(e, e.maxHp * (e.big ? I.bigPct : I.pct), 'true', null);
      }
      this.emit('trapBoom', { trap: tr, x: tr.x, z: tr.z, r: I.r, n: hits.length });
    }
    if (this.traps.some((t) => t.dead)) this.traps = this.traps.filter((t) => !t.dead);
  }

  // tear a tower down: part of what it cost comes back, and the spot is empty again (its choice included)
  demolish(pad) {
    const tw = pad.tower;
    if (!tw) return 0;
    const refund = Math.round(tw.spent * DEMOLISH.refund);
    this.gold += refund;
    pad.tower = null;
    if (pad.t !== pad.opts[0]) { pad.t = pad.opts[0]; pad.def = TOWERS[pad.t]; }
    this.stats.demolished++;
    this.emit('demolish', { pad, refund });
    return refund;
  }

  startWave() {
    if (this.phase !== 'prep' || this.wave >= this.waves) return;
    if (this.wave > 0 && Number.isFinite(this.prepT) && this.prepT > 1) {
      const bonus = Math.floor(this.prepT) * 2;
      this.gold += bonus; this.stats.gold += bonus; this.stats.early += bonus;
      this.emit('early', { bonus });
    }
    this.wave++;
    const W = this.L.waves[this.wave - 1];
    this.phase = 'wave';
    this.prepT = 0;
    this.spawnQ = [];
    for (const g of W.groups) for (let k = 0; k < g.n; k++) {
      this.spawnQ.push({ t: this.time + 1.2 + g.at + k * g.gap, e: g.e, p: g.p, air: g.air, elite: g.elite, affix: g.affix, chief: g.chief, hpX: g.hpX, bounty: g.bounty });
    }
    this.spawnQ.sort((a, b) => a.t - b.t);
    this.spawnI = 0;
    this.chestWave = false;
    for (const q of this.pads) if (!q.open && q.u === this.wave) { q.open = true; this.emit('unlock', { pad: q }); }
    if (this.shop && this.wave > 1) { this.restock(); this.emit('shopRefresh', { free: true }); }
    this.emit('wave', { n: this.wave, boss: W.groups.some((g) => ENEMIES[g.e].boss || g.chief) });
  }

  // composition of the upcoming (or current) wave for the HUD
  waveInfo(n) {
    const W = this.L.waves[n - 1];
    if (!W) return null;
    const m = new Map();
    for (const g of W.groups) {
      const k = g.e + (g.elite ? '!' + (g.affix || []).join(',') : '') + (g.chief ? '*' + g.chief : '');
      const cur = m.get(k);
      if (cur) cur.n += g.n; else m.set(k, { e: g.e, elite: !!g.elite, affix: g.elite ? g.affix || [] : [], n: g.n, chief: g.chief || null });
    }
    return [...m.values()];
  }

  // ---------------------------------------------------------------- step
  step(dt = DT) {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.time += dt;
    if (this.phase === 'prep' && Number.isFinite(this.prepT)) {
      this.prepT -= dt;
      if (this.prepT <= 0) this.startWave();
    }
    if (this.phase === 'wave') {
      while (this.spawnI < this.spawnQ.length && this.spawnQ[this.spawnI].t <= this.time) {
        const q = this.spawnQ[this.spawnI++];
        this.spawn(q.e, q);
      }
    }
    for (const k in this.buffs) if (this.buffs[k] > 0) { this.buffs[k] = Math.max(0, this.buffs[k] - dt); if (this.buffs[k] === 0) this.emit('buffEnd', { buff: k }); }
    this.updateBuilder(dt);
    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    if (this.traps.length) this.updateTraps(dt);
    this.updateCoins(dt);
    if (this.chests.length) this.updateChests(dt);
    if (this.enemies.some((e) => !e.alive)) this.enemies = this.enemies.filter((e) => e.alive);
    if (this.phase === 'wave' && this.spawnI >= this.spawnQ.length && this.enemies.length === 0) this.waveCleared();
    if (this.gold > this.stats.maxGold) this.stats.maxGold = this.gold;
  }

  waveCleared() {
    const W = this.L.waves[this.wave - 1];
    for (const c of this.coins) if (c.src !== 'mine') c.st = 3;
    if (this.wave >= this.waves) {
      const ratio = this.lives / this.maxLives;
      const stars = ratio >= 0.9 ? 3 : ratio >= 0.5 ? 2 : 1;
      this.phase = 'won';
      this.result = { win: true, stars };
      this.emit('win', { stars });
      return;
    }
    this.phase = 'prep';
    this.prepT = this.L.waves[this.wave]?.prep ?? this.L.prep; // the break before the next wave (difficulty.js ramp)
    if (W.bonus) { this.gold += W.bonus; this.stats.gold += W.bonus; }
    this.emit('waveClear', { n: this.wave, bonus: W.bonus });
  }

  // ---------------------------------------------------------------- builder
  updateBuilder(dt) {
    const b = this.builder;
    let ix = this.input.x, iz = this.input.z;
    const m = Math.hypot(ix, iz);
    if (m > 1) { ix /= m; iz /= m; }
    const k = Math.min(1, dt * 14);
    const haste = this.buffs.haste > 0;
    const spd = b.speed * (haste ? HASTE.speed : 1);
    b.vx += (ix * spd - b.vx) * k;
    b.vz += (iz * spd - b.vz) * k;
    if (m < 0.04 && Math.hypot(b.vx, b.vz) < 0.15) b.vx = b.vz = 0;
    this.moveBuilder(b.vx * dt, b.vz * dt);
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.4) {
      const target = Math.atan2(b.vx, b.vz);
      let d = target - b.dir;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      b.dir += d * Math.min(1, dt * 16);
    }
    // an empty spot with a tower choice is worked from its circles (one per tower), not from the spot itself
    let pad = null, cell = null, best = Infinity;
    for (const p of this.pads) {
      if (!p.open) continue;
      if (!p.tower && p.cells.length > 1) {
        for (const c of p.cells) { const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < c.r && d < best) { best = d; pad = p; cell = c; } }
        continue;
      }
      const r = p.tower ? TOWER_TRIGGER : PAD_R;
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < r && d < best) { best = d; pad = p; cell = null; }
    }
    if (b.lock && b.lock !== pad) b.lock = null;
    if (pad !== b.onPad) { b.onPad = pad; b.dwell = 0; }
    b.cell = cell;
    // the circle Tinker stands in decides the tower; the other spots go back to their default
    for (const p of this.pads) {
      if (p.tower || p.cells.length < 2) continue;
      if (p === pad) this.choose(p, cell.t);
      else if (p.t !== p.opts[0]) this.choose(p, p.opts[0]);
    }
    // shop circles
    let sc = null;
    if (!pad && this.shop) for (const c of this.shop.cells) if (Math.hypot(c.x - b.x, c.z - b.z) < c.r) sc = c;
    if (sc !== b.shopCell) { b.shopCell = sc; if (!pad) b.dwell = 0; }
    if (b.shopLock && b.shopLock !== sc) b.shopLock = null;
    b.shopAct = sc && sc !== b.shopLock ? this.shopAction(sc) : null;
    // demolish circles (bots never use them: noDemolish)
    let dp = null;
    if (!pad && !sc && !this.noDemolish) for (const p of this.pads) if (p.tower && p.demo && Math.hypot(p.demo.x - b.x, p.demo.z - b.z) < p.demo.r) dp = p;
    if (dp !== b.demoPad) { b.demoPad = dp; if (!pad && !sc) b.dwell = 0; }
    if (b.demoLock && b.demoLock !== dp) b.demoLock = null;
    // repairs are free, so the step-off lock (which guards against accidental spending) does not apply
    b.act = pad && (pad !== b.lock || (pad.tower && pad.tower.broken)) ? this.padAction(pad) : null;
    if (b.act && b.lastKind && b.lastKind !== b.act.kind) b.dwell = 0;
    b.lastKind = b.act ? b.act.kind : null;
    b.blocked = false;
    if (b.act) {
      if (this.gold >= b.act.cost) {
        if (sp < 0.9) {
          if (b.dwell === 0) this.emit('dwellStart', { pad, kind: b.act.kind });
          const T = b.act.kind === 'repair' ? REPAIR_DWELL : this.dwellTime;
          b.dwell += (dt / T) * (haste ? HASTE.dwell : 1);
          if (b.dwell >= 1) { this.doAction(pad, b.act); b.dwell = 0; b.lock = pad; b.act = null; }
        }
      } else { b.blocked = true; b.dwell = 0; }
    } else if (dp && dp !== b.demoLock) {
      if (sp < 0.9) {
        if (b.dwell === 0) this.emit('dwellStart', { demo: dp });
        b.dwell += dt / DEMOLISH.dwell;
        if (b.dwell >= 1) { this.demolish(dp); b.dwell = 0; b.demoLock = dp; b.demoPad = null; }
      }
    } else if (b.shopAct && b.shopAct.cost != null && b.shopAct.kind !== 'full') {
      const A = b.shopAct;
      if (this.gold >= A.cost) {
        if (sp < 0.9) {
          if (b.dwell === 0) this.emit('dwellStart', { shop: sc, kind: A.kind });
          b.dwell += dt / SHOP.dwell;
          if (b.dwell >= 1) { this.shopDo(sc, A); b.dwell = 0; b.shopLock = sc; b.shopAct = null; }
        }
      } else { b.blocked = true; b.dwell = 0; }
    } else b.dwell = 0;
    if (pad && pad.tower && pad.tower.lv === pad.def.levels.length - 1) b.maxed = pad; else b.maxed = null;

    b.atkCd -= dt;
    if (b.dwell <= 0 && b.atkCd <= 0) {
      let tg = null, bd = BUILDER.atkRange * BUILDER.atkRange;
      for (const e of this.enemies) {
        if (!e.alive || !this.seen(e, b.x, b.z)) continue;
        const d = (e.x - b.x) ** 2 + (e.z - b.z) ** 2;
        if (d < bd) { bd = d; tg = e; }
      }
      if (tg) {
        b.atkCd = BUILDER.atkCd;
        this.projectiles.push({ kind: 'wrench', x: b.x, y: 1.0, z: b.z, tx: tg.x, ty: 0.5, tz: tg.z, target: tg, speed: 15, dmg: b.atkDmg, dtype: 'phys', src: null });
        this.emit('throw', { x: b.x, z: b.z, tx: tg.x, tz: tg.z });
      }
    }
    b.state = b.dwell > 0 && pad ? 'build' : sp > 0.5 ? 'run' : 'idle';
  }

  moveBuilder(dx, dz) {
    const b = this.builder, lay = this.lay, r = b.r * 0.75;
    const ok = (x, z) => lay.walkable(x, z) && lay.walkable(x + r, z) && lay.walkable(x - r, z) && lay.walkable(x, z + r) && lay.walkable(x, z - r);
    let nx = b.x + dx, nz = b.z + dz;
    if (!ok(nx, nz)) {
      if (ok(nx, b.z)) nz = b.z; else if (ok(b.x, nz)) nx = b.x; else { nx = b.x; nz = b.z; }
    }
    const push = (cx, cz, cr) => {
      const ex = nx - cx, ez = nz - cz, rr = cr + b.r, d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 1e-3;
        nx = cx + (ex / d) * rr; nz = cz + (ez / d) * rr;
      }
    };
    for (const c of lay.colliders) if (Math.abs(c.x - nx) < c.r + 1 && Math.abs(c.z - nz) < c.r + 1) push(c.x, c.z, c.r);
    for (const p of this.pads) if (p.tower) push(p.x, p.z, TOWER_R);
    if (!ok(nx, nz)) { nx = b.x; nz = b.z; }
    b.x = nx; b.z = nz;
  }

  // ---------------------------------------------------------------- enemies
  airPath(q) {
    const air = this.lay.air;
    return this.lay.airExplicit ? air[(q.air ?? 0) % air.length] : air[(q.p || 0) % air.length];
  }

  spawn(type, q = {}) {
    const def = ENEMIES[type];
    const elite = !!q.elite;
    const affixed = elite && q.affix && q.affix.length > 0;
    const W = this.L.waves[this.wave - 1]; // wave ramp from difficulty.js (authored bosses keep their HP)
    const C = q.chief ? CHIEF[q.chief] : null; // a mini boss / boss placed by difficulty.js addChiefs
    const own = !!def.rank; // a level's own boss type (its speed and lives are its own); else a grown ordinary enemy
    const mul = this.L.hpScale * (1 + this.L.growth * Math.max(0, this.wave - 1)) * (elite ? (affixed ? ELITE.affixHp : ELITE.hp) : 1) * (C ? q.hpX : 1) * (def.boss ? 1 : W?.hpMul || 1);
    const path = def.flying ? (q.path || this.airPath(q)) : q.path || this.lay.paths[q.p || 0];
    const e = {
      id: this.nextId++, type, def, elite, hp: def.hp * mul, maxHp: def.hp * mul, mul, path, s: q.s || 0,
      lane: def.boss || C ? 0 : q.lane ?? this.rng.range(-1, 1), x: 0, z: 0, y: 0, dx: 1, dz: 0,
      speed: def.speed * (elite ? ELITE.speed : 1) * (C && !own ? C.speed : 1), armor: def.armor, mres: def.mres, flying: !!def.flying,
      slow: 0, slowT: 0, burn: 0, burnT: 0, stunT: 0, frozen: 0, flash: 0, alive: true, dist: 0,
      abilityT: def.stomp ? def.stomp.every * 0.6 : def.summon ? def.summon.every * 0.5 : 0, healT: 0.5,
      chief: q.chief || null, big: !!(def.boss || C), lives: C && !own ? C.lives : def.lives,
      bounty: q.bounty != null ? Math.max(1, q.bounty) : Math.max(1, Math.round(def.bounty * (elite ? ELITE.bounty : 1) * (C ? C.bounty : 1) * (def.boss ? 1 : W?.bountyMul || 1))), phase: this.rng.range(0, 6.28),
      affix: elite && q.affix && q.affix.length ? q.affix : null, shield: 0, maxShield: 0, regen: 0, unstop: false,
      bombCd: def.bomb ? 0.4 : 0, bombs: def.bomb ? def.bomb.n : 0, windup: 0, bombPad: null, breathT: BREATH.every * 0.6,
    };
    // level abilities (defs.js): timers start part way, so a group does not act in lockstep
    const rr = () => this.rng.range(0.3, 1);
    if (def.unstop) e.unstop = true;
    if (def.regen) e.regen = e.maxHp * def.regen;
    if (def.dash) e.tDash = def.dash.every * rr();
    if (def.burrow) e.tBurrow = def.burrow.every * rr();
    if (def.blink) e.tBlink = def.blink.every * rr();
    if (def.rally && def.rally.every) e.tRally = def.rally.every * 0.6;
    if (def.shieldCast) e.tShield = def.shieldCast.every * 0.4;
    if (def.strike) e.tStrike = def.strike.every * 0.6;
    if (def.aura) e.tAura = 0;
    if (e.affix) for (const a of e.affix) {
      if (a === 'swift') e.speed *= 1.45;
      else if (a === 'shield') e.shield = e.maxShield = e.maxHp * 0.5;
      else if (a === 'regen') e.regen = e.maxHp * 0.04;
      else if (a === 'unstop') e.unstop = true;
    }
    this.placeEnemy(e);
    this.enemies.push(e);
    this.emit('spawn', { e });
    return e;
  }

  placeEnemy(e) {
    const o = e.path.at(e.s, this._o);
    const lane = e.flying ? e.lane * 1.2 : e.lane * e.path.width * 0.36;
    e.x = o.x - o.dz * lane; e.z = o.z + o.dx * lane; e.dx = o.dx; e.dz = o.dz;
    e.y = e.flying ? e.path.height + (e.def.boss ? 1.4 : 0) + Math.sin(this.time * 2.2 + e.phase) * 0.18 : 0;
  }

  updateEnemies(dt) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 7);
      if (e.burnT > 0) {
        e.burnT -= dt;
        this.hurt(e, e.burn * dt, 'magic', null, true);
        if (!e.alive) continue;
        if (e.burnT <= 0) e.burn = 0;
      }
      if (e.regen && e.burnT <= 0 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
      if (e.frozen > 0) e.frozen -= dt;
      if (e.hasteT > 0) e.hasteT -= dt;
      if (e.guardT > 0) e.guardT -= dt;
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      this.abilities(e, dt);
      if (e.def.bomb && this.updateBomber(e, dt)) continue;
      if (e.def.boss && e.flying && this.D.bossBreak) this.updateBreath(e, dt);
      const v = e.speed * (1 - e.slow) * (e.dashT > 0 ? e.def.dash.mul : 1) * (e.hasteT > 0 ? e.hasteMul : 1);
      e.s += v * dt;
      e.dist += v * dt;
      if (e.s >= e.path.length) { this.leak(e); continue; }
      this.placeEnemy(e);
      const def = e.def;
      if (def.heal) {
        e.healT -= dt;
        if (e.healT <= 0) {
          e.healT = def.heal.every;
          const amt = def.heal.amt * e.mul, r2 = def.heal.r * def.heal.r, tg = [];
          for (const o of this.enemies) {
            if (o === e || !o.alive || o.hp >= o.maxHp) continue;
            if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < r2) { o.hp = Math.min(o.maxHp, o.hp + amt); tg.push(o); }
          }
          if (tg.length) this.emit('heal', { e, tg });
        }
      }
      if (def.stomp) {
        e.abilityT -= dt;
        if (e.abilityT <= 0) {
          e.abilityT = def.stomp.every;
          e.stunT = 0.9;
          const r2 = def.stomp.r * def.stomp.r, hit = [];
          for (const p of this.pads) if (p.tower && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 < r2) { p.tower.stunT = def.stomp.stun; hit.push(p); }
          // hard: the stomp also wrecks the closest tower outright
          const broke = [];
          if (this.D.bossBreak) {
            const order = hit.filter((p) => !p.tower.broken).sort((a, b) => ((a.x - e.x) ** 2 + (a.z - e.z) ** 2) - ((b.x - e.x) ** 2 + (b.z - e.z) ** 2));
            for (const p of order.slice(0, 1)) { this.breakTower(p, 'stomp'); broke.push(p); }
          }
          this.emit('stomp', { e, x: e.x, z: e.z, r: def.stomp.r, hit, broke });
        }
      }
      if (def.summon) {
        e.abilityT -= dt;
        if (e.abilityT <= 0) {
          e.abilityT = def.summon.every;
          const fly = ENEMIES[def.summon.type].flying && !e.flying;
          const path = fly ? this.airPath({ p: Math.max(0, this.lay.paths.indexOf(e.path)), air: null }) : e.path;
          const s0 = fly ? (e.s / e.path.length) * path.length : e.s;
          for (let k = 0; k < def.summon.n; k++) {
            this.spawn(def.summon.type, { path, s: Math.max(0, s0 - 1.5 - k * 0.8), lane: this.rng.range(-1, 1) });
          }
          this.emit('summon', { e });
        }
      }
    }
  }

  // the level abilities of defs.js (dash, burrow, blink, rally, aura, shieldCast, strike)
  abilities(e, dt) {
    const def = e.def;
    if (def.stealth) e.seenBy = this.pads.some((p) => p.tower && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 <= def.stealth ** 2);
    const near = (r, fn) => { const out = []; for (const o of this.enemies) if (o.alive && o !== e && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < r * r && fn(o)) out.push(o); return out; };
    if (def.dash) {
      if (e.dashT > 0) e.dashT -= dt;
      else if ((e.tDash -= dt) <= 0) { e.tDash = def.dash.every; e.dashT = def.dash.dur; this.emit('dash', { e }); }
    }
    if (def.burrow) {
      if ((e.tBurrow -= dt) <= 0) {
        e.hidden = !e.hidden;
        e.tBurrow = e.hidden ? def.burrow.dur : def.burrow.every;
        this.emit(e.hidden ? 'burrow' : 'surface', { e });
      }
    }
    if (def.blink && (e.tBlink -= dt) <= 0) {
      e.tBlink = def.blink.every;
      const x0 = e.x, z0 = e.z;
      e.s = Math.min(e.path.length - 0.6, e.s + def.blink.d);
      this.placeEnemy(e);
      this.emit('blink', { e, x0, z0 });
    }
    if (def.rally) {
      const R = def.rally;
      let go = false;
      if (R.at != null) { if (!e.rallied && e.hp <= e.maxHp * R.at) { e.rallied = true; go = true; } }
      else if ((e.tRally -= dt) <= 0) { e.tRally = R.every; go = true; }
      if (go) {
        const tg = near(R.r, (o) => !o.big);
        for (const o of tg) { o.hasteT = R.dur; o.hasteMul = R.mul; }
        if (R.self) { e.hasteT = 1e9; e.hasteMul = R.self; }
        this.emit('rally', { e, tg, r: R.r });
      }
    }
    if (def.aura && (e.tAura -= dt) <= 0) { e.tAura = 0.4; for (const o of near(def.aura.r, () => true)) o.guardT = 0.6; }
    if (def.shieldCast && (e.tShield -= dt) <= 0) {
      const S = def.shieldCast;
      e.tShield = S.every;
      const tg = near(S.r, (o) => o.shield < o.maxHp * S.pct);
      for (const o of tg) { o.shield = o.maxHp * S.pct; o.maxShield = Math.max(o.maxShield, o.shield); }
      if (tg.length) this.emit('shieldCast', { e, tg, r: S.r });
    }
    if (def.strike && (e.tStrike -= dt) <= 0) {
      const S = def.strike;
      const cand = this.pads.filter((p) => p.tower && !p.tower.broken && p.def.kind !== 'mine' && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 < S.r * S.r);
      if (!cand.length) { e.tStrike = 0.5; return; }
      const p = cand[Math.floor(this.rng.next() * cand.length)];
      p.tower.stunT = Math.max(p.tower.stunT, S.stun);
      e.tStrike = S.every;
      this.emit('strike', { e, pad: p, kind: S.kind });
    }
  }
  // underground enemies, and fog wraiths farther than their stealth range, cannot be targeted
  seen(e, x, z) { return !e.hidden && (!e.def.stealth || (e.x - x) ** 2 + (e.z - z) ** 2 <= e.def.stealth ** 2); }

  // bombers stop next to a tower, wind up, then lob a bomb that breaks it. Returns true while standing still.
  updateBomber(e, dt) {
    const B = e.def.bomb;
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) this.throwBomb(e);
      return true;
    }
    if (e.bombs <= 0) return false;
    e.bombCd -= dt;
    if (e.bombCd > 0) return false;
    const pad = this.bombTarget(e.x, e.z, B.r);
    if (!pad) { e.bombCd = 0.25; return false; }
    e.windup = B.windup; e.bombPad = pad; e.bombCd = B.every;
    this.emit('bombWindup', { e, pad });
    return true;
  }

  // the most valuable working tower in range (distance breaks ties)
  bombTarget(x, z, r) {
    let best = null, bv = -Infinity;
    for (const p of this.pads) {
      const t = p.tower;
      if (!t || t.broken) continue;
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 > r * r) continue;
      const v = t.spent - Math.sqrt(d2) * 4;
      if (v > bv) { bv = v; best = p; }
    }
    return best;
  }

  throwBomb(e) {
    const p = e.bombPad;
    e.bombPad = null;
    if (!p || !p.tower || p.tower.broken) { e.bombCd = 0.3; return; }
    e.bombs--;
    this.projectiles.push({ kind: 'bomb', x0: e.x, y0: 1.1, z0: e.z, x: e.x, y: 1.1, z: e.z, tx: p.x, tz: p.z, ty: 1.7 + p.tower.lv * 0.3, T: 0.85, t: 0, pad: p });
    this.emit('bombThrow', { e, pad: p });
  }

  // hard: the flying boss spits a fireball at a tower below it
  updateBreath(e, dt) {
    e.breathT -= dt;
    if (e.breathT > 0) return;
    const p = this.bombTarget(e.x, e.z, BREATH.r);
    if (!p) { e.breathT = 0.5; return; }
    e.breathT = BREATH.every;
    this.projectiles.push({ kind: 'fireball', x0: e.x, y0: e.y + 0.4, z0: e.z, x: e.x, y: e.y, z: e.z, tx: p.x, tz: p.z, ty: 1.7 + p.tower.lv * 0.3, T: 1.1, t: 0, pad: p });
    this.emit('breath', { e, pad: p });
  }

  breakTower(p, cause) {
    const t = p.tower;
    if (!t || t.broken) return false;
    t.broken = true; t.firing = false; t.tgt = null;
    this.stats.broken++;
    this.emit('towerBroken', { pad: p, cause });
    return true;
  }

  leak(e) {
    e.alive = false; e.leaked = true;
    this.lives = Math.max(0, this.lives - e.lives);
    this.stats.leaks += e.lives;
    const stole = e.def.steal ? Math.min(Math.floor(this.gold), e.def.steal) : 0; // Christmas elves take gold too
    this.gold -= stole;
    this.emit('leak', { e, lives: e.lives, stole });
    if (this.lives <= 0 && this.phase !== 'lost') {
      this.phase = 'lost';
      this.result = { win: false, stars: 0 };
      this.emit('lose', {});
    }
  }

  hurt(e, amt, dtype, src, quiet) {
    if (!e.alive) return 0;
    let m = 1;
    if (dtype === 'phys') {
      const ar = Math.min(0.9, e.armor + (e.guardT > 0 ? e.guardA || 0.35 : 0) + (e.dashT > 0 && e.def.dash.armor ? e.def.dash.armor : 0));
      m = 1 - ar * (1 - (src?.pierce || 0));
    } else if (dtype === 'magic') m = 1 - e.mres;
    const rs = e.def.resist;
    if (rs && src && src.pad && rs[src.pad.t] != null) m *= rs[src.pad.t];
    const dealt = amt * m;
    let d = dealt;
    if (e.shield > 0) {
      const a = Math.min(e.shield, d);
      e.shield -= a; d -= a;
      if (e.shield <= 1e-6) { e.shield = 0; this.emit('shieldBreak', { e }); }
    }
    e.hp -= d;
    if (!quiet) e.flash = 1;
    if (src && src.tower) src.tower.dmg += dealt;
    if (e.hp <= 0) this.kill(e, src);
    return dealt;
  }

  kill(e, src) {
    if (e.def.revive && !e.revived) {
      // mummies get up once
      e.revived = true; e.hp = e.maxHp * e.def.revive; e.stunT = Math.max(e.stunT, 1.2); e.burn = 0; e.burnT = 0;
      this.emit('revive', { e });
      return;
    }
    e.alive = false; e.hp = 0;
    if (e.def.twin) for (const o of this.enemies) if (o.alive && o.def.twin && !o.enraged) {
      o.enraged = true; o.hasteT = 1e9; o.hasteMul = 1.6; o.regen = o.maxHp * 0.02;
      this.emit('enrage', { e: o });
    }
    this.stats.kills++;
    if (src && src.tower) src.tower.kills++;
    this.dropCoins(e.x, e.z, e.bounty, 'enemy');
    if (this.D.chests && (e.big || (e.elite && !this.chestWave && this.rng.chance(0.5)))) {
      if (!e.big) this.chestWave = true;
      this.dropChest(e.x, e.z);
    }
    const sp = e.def.split;
    if (sp) for (let k = 0; k < sp.n; k++) {
      const c = this.spawn(sp.type, { path: e.path, s: Math.max(0, e.s - 0.3 + k * 0.4), lane: this.rng.range(-1, 1) });
      c.stunT = 0.35;
    }
    this.emit('kill', { e });
  }

  // ---------------------------------------------------------------- towers
  acquire(p, range, def, exclude) {
    let best = null, bv = -Infinity;
    const r2 = range * range;
    for (const e of this.enemies) {
      if (!e.alive || e === exclude || !this.seen(e, p.x, p.z)) continue;
      if (e.flying ? !def.air : !def.ground) continue;
      const d2 = (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
      if (d2 > r2) continue;
      const v = def.target === 'strongest' ? e.hp : -(e.path.length - e.s);
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }

  updateTowers(dt) {
    const rm = this.buffs.rage > 0 ? RAGE_RATE : 1;
    for (const p of this.pads) {
      const t = p.tower;
      if (!t) continue;
      const def = p.def, st = def.levels[t.lv];
      if (t.broken) { t.firing = false; continue; }
      if (t.stunT > 0) { t.stunT -= dt; t.firing = false; continue; }
      if (def.kind === 'mine') {
        if (t.store < st.store) {
          t.mineT += dt;
          if (t.mineT >= st.period) {
            t.mineT = 0;
            t.store += st.income;
            const a = this.rng.range(0, 6.28), d = this.rng.range(1.25, 1.75);
            this.coins.push({ x: p.x, z: p.z, y: 1.2, vx: Math.cos(a) * d * 1.4, vz: Math.sin(a) * d * 1.4, vy: 5, v: st.income, st: 0, t: 0, src: 'mine', pad: p, sp: 0 });
            this.emit('mine', { pad: p, v: st.income });
          }
        }
        continue;
      }
      if (def.kind === 'flame') { this.updateFlame(p, t, st, dt, rm); continue; }
      t.cd -= dt * rm;
      if (t.cd <= 0) {
        const tg = this.acquire(p, st.range, def);
        if (tg) {
          this.fire(p, t, st, tg);
          t.cd += 1 / st.rate;
          if (t.cd < 0) t.cd = 0;
        } else t.cd = 0;
      }
      if (t.tgt && t.tgt.alive) {
        const want = Math.atan2(t.tgt.x - p.x, t.tgt.z - p.z);
        let d = want - t.angle;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        t.angle += d * Math.min(1, dt * 12);
      }
    }
  }

  fire(p, t, st, tg) {
    const def = p.def;
    t.shots++;
    t.tgt = tg;
    t.angle = Math.atan2(tg.x - p.x, tg.z - p.z);
    const src = { tower: t, pad: p, pierce: st.pierce || 0 };
    const top = 2.3 + t.lv * 0.35;
    if (def.proj === 'zap') {
      const hit = [tg];
      let cur = tg;
      for (let k = 1; k < st.chain; k++) {
        let nb = null, bd = st.chainR * st.chainR;
        for (const e of this.enemies) {
          if (!e.alive || hit.includes(e) || e.hidden) continue;
          const d = (e.x - cur.x) ** 2 + (e.z - cur.z) ** 2;
          if (d < bd) { bd = d; nb = e; }
        }
        if (!nb) break;
        hit.push(nb); cur = nb;
      }
      const pts = [{ x: p.x, y: top + 0.4, z: p.z }];
      for (const e of hit) pts.push({ x: e.x, y: e.y + e.def.h * 0.55, z: e.z });
      hit.forEach((e, k) => this.hurt(e, st.dmg * Math.pow(0.85, k), 'magic', src));
      this.emit('zap', { pad: p, pts });
      return;
    }
    if (def.proj === 'shell') {
      const dist = Math.hypot(tg.x - p.x, tg.z - p.z);
      const T = Math.max(0.5, Math.min(1.15, dist / def.projSpeed + 0.2));
      let tx = tg.x, tz = tg.z;
      if (tg.stunT <= 0) {
        const o = tg.path.at(Math.min(tg.path.length - 0.01, tg.s + tg.speed * (1 - tg.slow) * T), {});
        const lane = tg.lane * tg.path.width * 0.36;
        tx = o.x - o.dz * lane; tz = o.z + o.dx * lane;
      }
      this.projectiles.push({ kind: 'shell', x0: p.x, y0: top, z0: p.z, x: p.x, y: top, z: p.z, tx, tz, T, t: 0, dmg: st.dmg, splash: st.splash, stun: st.stun || 0, src });
      this.emit('shoot', { pad: p, kind: 'shell' });
      return;
    }
    const mk = (target, off) => ({
      kind: def.proj, x: p.x + off, y: top, z: p.z, tx: target.x, ty: target.y + target.def.h * 0.55, tz: target.z, target,
      speed: def.projSpeed, dmg: st.dmg, dtype: st.dtype, src, st, lv: t.lv,
      freeze: def.proj === 'frost' && st.freezeEvery && t.shots % st.freezeEvery === 0,
      crit: st.crit ? this.rng.chance(st.crit) : false,
    });
    this.projectiles.push(mk(tg, 0));
    if (st.multi > 1) {
      const t2 = this.acquire(p, st.range, def, tg) || tg;
      this.projectiles.push(mk(t2, 0.25));
    }
    this.emit('shoot', { pad: p, kind: def.proj });
  }

  updateFlame(p, t, st, dt, rm = 1) {
    const tg = this.acquire(p, st.range, p.def);
    t.firing = !!tg;
    if (!tg) return;
    t.tgt = tg;
    const want = Math.atan2(tg.x - p.x, tg.z - p.z);
    let d = want - t.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    t.angle += d * Math.min(1, dt * 10);
    const ax = Math.sin(t.angle), az = Math.cos(t.angle), cosC = Math.cos(st.cone);
    const src = { tower: t, pad: p };
    const r2 = st.range * st.range;
    for (const e of this.enemies) {
      if (!e.alive || e.flying || e.hidden) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const dd = Math.sqrt(d2) || 1;
      if ((dx * ax + dz * az) / dd < cosC && dd > 1.0) continue;
      this.hurt(e, st.dps * dt * rm, 'magic', src, true);
      if (e.alive && e.def.resist?.flame !== 0) { e.burn = Math.max(e.burn, st.burn); e.burnT = st.burnT; }
    }
  }

  // ---------------------------------------------------------------- projectiles
  updateProjectiles(dt) {
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      if (pr.kind === 'shell') {
        pr.t += dt;
        const u = Math.min(1, pr.t / pr.T);
        pr.x = pr.x0 + (pr.tx - pr.x0) * u;
        pr.z = pr.z0 + (pr.tz - pr.z0) * u;
        pr.y = pr.y0 * (1 - u) + 0.1 * u + 4.5 * u * (1 - u) * Math.min(1.6, pr.T);
        if (u >= 1) { this.explode(pr); pr.dead = true; }
        continue;
      }
      if (pr.kind === 'bomb' || pr.kind === 'fireball') {
        pr.t += dt;
        const u = Math.min(1, pr.t / pr.T);
        pr.x = pr.x0 + (pr.tx - pr.x0) * u;
        pr.z = pr.z0 + (pr.tz - pr.z0) * u;
        pr.y = pr.y0 + (pr.ty - pr.y0) * u + (pr.kind === 'bomb' ? 3.2 * u * (1 - u) : 0);
        if (u >= 1) {
          pr.dead = true;
          this.emit('bombHit', { kind: pr.kind, x: pr.tx, y: pr.ty, z: pr.tz, pad: pr.pad });
          this.breakTower(pr.pad, pr.kind);
        }
        continue;
      }
      const tg = pr.target;
      if (tg && tg.alive) { pr.tx = tg.x; pr.ty = tg.y + tg.def.h * 0.55; pr.tz = tg.z; }
      const dx = pr.tx - pr.x, dy = pr.ty - pr.y, dz = pr.tz - pr.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      const step = pr.speed * dt;
      pr.vx = dx / d; pr.vy = dy / d; pr.vz = dz / d;
      if (d <= step + 0.15) {
        pr.dead = true;
        pr.x = pr.tx; pr.y = pr.ty; pr.z = pr.tz;
        if (pr.kind === 'frost') this.frostBurst(pr);
        else if (tg && tg.alive) this.impact(pr, tg);
        else this.emit('miss', { kind: pr.kind, x: pr.x, y: pr.y, z: pr.z });
      } else {
        pr.x += pr.vx * step; pr.y += pr.vy * step; pr.z += pr.vz * step;
      }
    }
    if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  impact(pr, tg) {
    if (tg.hidden || (tg.def.dodge && this.rng.chance(tg.def.dodge))) { this.emit('dodge', { e: tg, x: pr.x, y: pr.y, z: pr.z }); return; }
    let dmg = pr.dmg;
    if (pr.kind === 'bolt') {
      if (tg.flying && pr.src.pad.def.airBonus) dmg *= pr.src.pad.def.airBonus;
      if (pr.crit) dmg *= 2;
    }
    const dealt = this.hurt(tg, dmg, pr.dtype, pr.src);
    this.emit('hit', { kind: pr.kind, x: pr.x, y: pr.y, z: pr.z, e: tg, dmg: dealt, crit: pr.crit });
  }

  frostBurst(pr) {
    const st = pr.st;
    const r2 = st.splash * st.splash;
    for (const e of this.enemies) {
      if (!e.alive || e.hidden) continue;
      if ((e.x - pr.x) ** 2 + (e.z - pr.z) ** 2 > r2) continue;
      if (e.unstop) { this.hurt(e, st.dmg, 'magic', pr.src); continue; }
      const boss = e.big;
      const sl = boss ? st.slow * 0.5 : st.slow;
      if (sl >= e.slow) { e.slow = sl; e.slowT = st.slowT; } else e.slowT = Math.max(e.slowT, st.slowT * 0.5);
      if (pr.freeze) { const ft = boss ? st.freezeT * 0.25 : st.freezeT; e.stunT = Math.max(e.stunT, ft); e.frozen = ft; }
      this.hurt(e, st.dmg, 'magic', pr.src);
    }
    this.emit('frost', { x: pr.x, y: pr.y, z: pr.z, r: st.splash, freeze: pr.freeze });
  }

  explode(pr) {
    const r = pr.splash, r2 = r * r;
    for (const e of this.enemies) {
      if (!e.alive || e.flying || e.hidden) continue;
      const d2 = (e.x - pr.tx) ** 2 + (e.z - pr.tz) ** 2;
      if (d2 > r2) continue;
      const f = Math.sqrt(d2) < r * 0.5 ? 1 : 0.6;
      this.hurt(e, pr.dmg * f, 'phys', pr.src);
      if (pr.stun && e.alive && !e.big && !e.unstop) e.stunT = Math.max(e.stunT, pr.stun);
    }
    this.emit('explode', { x: pr.tx, z: pr.tz, r });
  }

  // ---------------------------------------------------------------- coins
  // ---------------------------------------------------------------- chests (normal / hard)
  reachable(x, z) {
    const lay = this.lay;
    if (!lay.walkable(x, z)) return false;
    for (const c of lay.colliders) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 0.45) ** 2) return false;
    for (const p of this.pads) if (p.tower && (p.x - x) ** 2 + (p.z - z) ** 2 < (TOWER_R + 0.5) ** 2) return false;
    return true;
  }

  dropChest(x, z) {
    // flying enemies can die over water or trees: move the chest to the nearest spot the builder can reach
    if (!this.reachable(x, z)) {
      let found = null;
      for (let r = 0.5; r <= 8 && !found; r += 0.5) for (let a = 0; a < 6.28 && !found; a += 0.35) {
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (this.reachable(px, pz)) found = { x: px, z: pz };
      }
      if (!found) return;
      x = found.x; z = found.z;
    }
    const c = { id: this.nextId++, x, z, t: 0, life: CHEST_LIFE };
    this.chests.push(c);
    this.emit('chest', { c });
  }

  updateChests(dt) {
    const b = this.builder;
    for (const c of this.chests) {
      if (c.dead) continue;
      c.t += dt;
      if (c.t >= c.life) { c.dead = true; this.emit('chestGone', { c }); continue; }
      if (c.t > 0.4 && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < CHEST_R * CHEST_R) { c.dead = true; this.openChest(c); }
    }
    this.chests = this.chests.filter((c) => !c.dead);
  }

  openChest(c) {
    const ids = Object.keys(BUFFS);
    let tot = 0;
    for (const k of ids) tot += BUFFS[k].w;
    let r = this.rng.next() * tot, buff = ids[0];
    for (const k of ids) { r -= BUFFS[k].w; if (r <= 0) { buff = k; break; } }
    const alive = this.enemies.filter((e) => e.alive);
    if ((buff === 'freeze' || buff === 'meteor') && alive.length < 3) buff = 'gold';
    this.stats.chests++;
    const out = { c, buff, hits: [] };
    if (buff === 'rage' || buff === 'haste') this.buffs[buff] = BUFFS[buff].dur;
    else if (buff === 'freeze') {
      for (const e of alive) {
        if (e.unstop) continue;
        const ft = e.big ? 1 : BUFFS.freeze.dur;
        e.stunT = Math.max(e.stunT, ft); e.frozen = Math.max(e.frozen, ft);
        out.hits.push({ x: e.x, y: e.y, z: e.z, flying: e.flying, h: e.def.h });
      }
    } else if (buff === 'gold') this.dropCoins(c.x, c.z, 30 + 6 * this.L.id, 'chest', 12);
    else if (buff === 'meteor') {
      for (const e of alive) {
        out.hits.push({ x: e.x, y: e.y, z: e.z, flying: e.flying, h: e.def.h });
        this.hurt(e, e.maxHp * (e.big ? 0.08 : 0.25), 'true', null);
      }
    }
    this.emit('chestOpen', out);
  }

  dropCoins(x, z, total, src, nMax = 6) {
    if (total <= 0) return;
    const n = Math.min(nMax, Math.max(1, Math.round(total / 3)));
    let left = total;
    for (let i = 0; i < n; i++) {
      const v = i === n - 1 ? left : Math.floor(total / n);
      left -= v;
      const a = this.rng.range(0, 6.28), sp = this.rng.range(0.8, 2.2);
      this.coins.push({ x, z, y: 0.7, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: this.rng.range(3.6, 5.4), v, st: 0, t: 0, src, sp: 0 });
    }
  }

  updateCoins(dt) {
    const b = this.builder, lay = this.lay, mag2 = b.magnet * b.magnet;
    let dead = false;
    for (const c of this.coins) {
      c.t += dt;
      if (c.st === 0) {
        c.vy -= 20 * dt;
        c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
        c.x = Math.max(0.7, Math.min(lay.W - 0.7, c.x));
        c.z = Math.max(0.7, Math.min(lay.H - 0.7, c.z));
        if (c.y <= 0.2) {
          c.y = 0.2;
          if (c.vy < -2) { c.vy *= -0.35; c.vx *= 0.55; c.vz *= 0.55; }
          else {
            c.st = 1; c.vx = c.vz = c.vy = 0;
            if (lay.isWater(c.x, c.z)) c.st = 2;
          }
        }
      }
      const dx = b.x - c.x, dz = b.z - c.z, d2 = dx * dx + dz * dz;
      if (c.st < 2 && c.t > 0.3 && d2 < mag2) c.st = 2;
      if (c.st >= 2) {
        c.sp += dt * (c.st === 3 ? 40 : 34) + (c.sp === 0 ? 3 : 0);
        const d = Math.sqrt(d2) || 1e-4;
        const step = Math.min(d, c.sp * dt);
        c.x += (dx / d) * step; c.z += (dz / d) * step;
        c.y += (1.0 - c.y) * Math.min(1, dt * 8);
        if (d < 0.4) {
          c.dead = dead = true;
          this.gold += c.v; this.stats.gold += c.v;
          if (c.src === 'mine' && c.pad.tower) c.pad.tower.store = Math.max(0, c.pad.tower.store - c.v);
          this.emit('coin', { v: c.v, src: c.src });
        }
      }
    }
    if (dead) this.coins = this.coins.filter((c) => !c.dead);
  }
}
