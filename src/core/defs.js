// Tower and enemy data. dtype: 'phys' is reduced by armor, 'magic' by mres.

export const BUILD_DWELL = 3.0;     // seconds standing still on a pad to build/upgrade
export const REPAIR_DWELL = 1.0;    // seconds standing next to a broken tower to repair it (free)
export const BUILDER = { speed: 5.6, radius: 0.32, magnet: 2.6, atkRange: 4.6, atkCd: 0.75, atkDmg: 8 };

export const TOWERS = {
  arrow: {
    name: '箭塔', color: '#86d36a', role: '单体速射 · 可对空',
    desc: '射速快的弓箭手，什么都能打一点。三级时一次射出两支箭。',
    air: true, ground: true, target: 'first', proj: 'arrow', projSpeed: 26,
    levels: [
      { cost: 60, range: 6.5, rate: 1.4, dmg: 12, dtype: 'phys' },
      { cost: 80, range: 7.0, rate: 1.6, dmg: 18, dtype: 'phys' },
      { cost: 130, range: 7.6, rate: 1.8, dmg: 20, dtype: 'phys', multi: 2 },
    ],
  },
  cannon: {
    name: '加农炮', color: '#ff8a4c', role: '范围爆炸 · 仅地面',
    desc: '炮弹落地爆炸，专治扎堆的敌人。打不到飞行单位。三级炮弹会震晕敌人。',
    air: false, ground: true, target: 'first', proj: 'shell', projSpeed: 11,
    levels: [
      { cost: 100, range: 6.2, rate: 0.45, dmg: 32, dtype: 'phys', splash: 1.7 },
      { cost: 120, range: 6.6, rate: 0.5, dmg: 50, dtype: 'phys', splash: 2.0 },
      { cost: 190, range: 7.2, rate: 0.55, dmg: 72, dtype: 'phys', splash: 2.4, stun: 0.5 },
    ],
  },
  frost: {
    name: '霜冻塔', color: '#7fe3ff', role: '范围减速 · 可对空',
    desc: '冰霜弹让一片敌人减速。三级时每第四发会把敌人冻住。',
    air: true, ground: true, target: 'first', proj: 'frost', projSpeed: 15,
    levels: [
      { cost: 80, range: 5.8, rate: 0.8, dmg: 6, dtype: 'magic', splash: 1.5, slow: 0.35, slowT: 2.0 },
      { cost: 100, range: 6.2, rate: 0.85, dmg: 10, dtype: 'magic', splash: 1.7, slow: 0.45, slowT: 2.2 },
      { cost: 150, range: 6.8, rate: 0.9, dmg: 15, dtype: 'magic', splash: 2.0, slow: 0.55, slowT: 2.5, freezeEvery: 4, freezeT: 1.1 },
    ],
  },
  tesla: {
    name: '雷电塔', color: '#b892ff', role: '连锁闪电 · 魔法',
    desc: '闪电在敌人之间跳跃，魔法伤害无视护甲，克制铁甲兵。',
    air: true, ground: true, target: 'first', proj: 'zap',
    levels: [
      { cost: 120, range: 5.6, rate: 0.75, dmg: 24, dtype: 'magic', chain: 3, chainR: 3.0 },
      { cost: 150, range: 6.0, rate: 0.85, dmg: 36, dtype: 'magic', chain: 4, chainR: 3.2 },
      { cost: 220, range: 6.5, rate: 0.95, dmg: 52, dtype: 'magic', chain: 6, chainR: 3.5 },
    ],
  },
  ballista: {
    name: '巨弩', color: '#ffd166', role: '远程穿甲 · 对空加成',
    desc: '射程极远的重弩，无视大部分护甲，专打血最厚的敌人。三级有暴击。',
    air: true, ground: true, airBonus: 1.5, target: 'strongest', proj: 'bolt', projSpeed: 36,
    levels: [
      { cost: 150, range: 10, rate: 0.35, dmg: 95, dtype: 'phys', pierce: 0.6 },
      { cost: 180, range: 11, rate: 0.4, dmg: 145, dtype: 'phys', pierce: 0.7 },
      { cost: 260, range: 12, rate: 0.45, dmg: 210, dtype: 'phys', pierce: 0.8, crit: 0.25 },
    ],
  },
  flame: {
    name: '烈焰塔', color: '#ff5a3c', role: '近程喷火 · 仅地面',
    desc: '向前方喷出火焰，持续灼烧一大片敌人。射程短，打不到飞行单位。',
    air: false, ground: true, target: 'first', kind: 'flame',
    levels: [
      { cost: 110, range: 4.2, dps: 30, dtype: 'magic', burn: 8, burnT: 2.5, cone: 0.62 },
      { cost: 140, range: 4.5, dps: 45, dtype: 'magic', burn: 12, burnT: 2.5, cone: 0.66 },
      { cost: 200, range: 4.9, dps: 65, dtype: 'magic', burn: 18, burnT: 3.0, cone: 0.7 },
    ],
  },
  mine: {
    name: '金矿', color: '#ffcc33', role: '产出金币 · 经济',
    desc: '每隔几秒挖出金币堆在矿口，存满就停工，记得常回来收。',
    kind: 'mine',
    levels: [
      { cost: 90, income: 6, period: 8, store: 30 },
      { cost: 110, income: 9, period: 7, store: 45 },
      { cost: 150, income: 12, period: 6, store: 60 },
    ],
  },
};

export const TOWER_ORDER = ['arrow', 'cannon', 'frost', 'tesla', 'ballista', 'flame', 'mine'];

export const ENEMIES = {
  slime: { name: '史莱姆', hp: 32, speed: 1.5, armor: 0, mres: 0, bounty: 4, lives: 1, r: 0.36, h: 0.6, desc: '最普通的小怪。' },
  goblin: { name: '哥布林', hp: 60, speed: 1.65, armor: 0.1, mres: 0, bounty: 6, lives: 1, r: 0.36, h: 0.95, desc: '比史莱姆结实，跑得也快一点。' },
  beetle: { name: '甲虫', hp: 16, speed: 2.4, armor: 0, mres: 0, bounty: 2, lives: 1, r: 0.26, h: 0.35, desc: '又小又快，成群出现。范围伤害是克星。' },
  wolf: { name: '野狼', hp: 48, speed: 3.0, armor: 0, mres: 0, bounty: 6, lives: 1, r: 0.4, h: 0.75, desc: '速度极快，用霜冻塔让它们慢下来。' },
  knight: { name: '铁甲兵', hp: 200, speed: 1.15, armor: 0.6, mres: 0, bounty: 16, lives: 1, r: 0.42, h: 1.15, desc: '厚重铠甲挡住六成物理伤害，用雷电塔或巨弩对付。' },
  bat: { name: '蝙蝠', hp: 50, speed: 2.3, armor: 0, mres: 0, bounty: 7, lives: 1, r: 0.4, h: 0.6, flying: true, desc: '飞行单位，直线飞向城堡。加农炮和烈焰塔打不到。' },
  shaman: { name: '萨满', hp: 120, speed: 1.35, armor: 0, mres: 0.4, bounty: 15, lives: 1, r: 0.38, h: 1.05, heal: { amt: 14, every: 1.0, r: 3.2 }, desc: '不断治疗身边的同伴，优先击杀！' },
  warden: { name: '魔盾卫士', hp: 190, speed: 1.25, armor: 0.15, mres: 0.75, bounty: 16, lives: 1, r: 0.42, h: 1.15, desc: '魔法护盾挡住七成五魔法伤害，用箭塔、炮塔、巨弩对付。' },
  splitter: { name: '分裂泥怪', hp: 160, speed: 1.25, armor: 0, mres: 0.2, bounty: 8, lives: 2, r: 0.55, h: 0.95, split: { type: 'slime', n: 3 }, desc: '被打死后分裂成三只史莱姆。' },
  ogre: { name: '巨魔', hp: 800, speed: 0.9, armor: 0.3, mres: 0.1, bounty: 45, lives: 3, r: 0.72, h: 1.9, desc: '皮糙肉厚的大块头，漏掉会扣 3 点城堡生命。' },
  golem: { name: '石像巨人', hp: 4500, speed: 0.6, armor: 0.45, mres: 0.2, bounty: 300, lives: 10, r: 1.25, h: 3.2, boss: true, stomp: { every: 9, r: 4.6, stun: 2.5 }, desc: '首领。每隔一段时间重踏地面，让附近的塔眩晕。' },
  dragon: { name: '暗影巨龙', hp: 8000, speed: 0.85, armor: 0.25, mres: 0.3, bounty: 600, lives: 12, r: 1.5, h: 2.0, boss: true, flying: true, summon: { every: 10, type: 'bat', n: 4 }, desc: '最终首领，会飞，还会召唤蝙蝠群。' },
  // only in normal / hard
  bomber: { name: '爆破鬼', hp: 70, speed: 1.55, armor: 0, mres: 0, bounty: 8, lives: 1, r: 0.38, h: 1.0, bomb: { r: 4.2, every: 6, windup: 0.6, n: 2 }, desc: '带着两颗炸弹，专炸附近最贵的塔。炸坏的塔要小匠站到旁边修理。' },
};

export const ELITE = { hp: 2.4, speed: 1.08, bounty: 2.5, affixHp: 1.9 };
// Chiefs: a giant version of an ordinary enemy, placed by difficulty.js so every level has bosses.
// mini = mid-level boss, king = the final boss of levels without an authored one.
// share = its HP as a share of the HP of the rest of its wave; size = model scale; lives = castle lives on a leak.
export const CHIEF = {
  mini: { share: 0.15, min: 4, size: 1.7, speed: 0.85, lives: 2, bounty: 6 },
  king: { share: 0.22, min: 6, size: 2.2, speed: 0.8, lives: 4, bounty: 12 },
};

// elite modifiers (normal / hard). `lv` = first level where the affix can appear.
export const AFFIXES = {
  swift: { name: '疾风', desc: '移动速度 +45%，用霜冻塔拖住它', color: '#7fe3ff', lv: 1 },
  shield: { name: '坚盾', desc: '自带相当于一半生命的护盾，护盾先吸收伤害', color: '#ffd23a', lv: 2 },
  regen: { name: '再生', desc: '每秒回复 4% 生命，被灼烧时无法再生', color: '#6ee07a', lv: 3 },
  unstop: { name: '霸体', desc: '免疫减速、冰冻和眩晕，只能硬打', color: '#ff7a5a', lv: 4 },
};
export const AFFIX_ORDER = ['swift', 'shield', 'regen', 'unstop'];

// chest power-ups (dropped by elites in normal / hard)
export const BUFFS = {
  rage: { name: '战鼓', desc: '所有防御塔攻速 +60%，持续 12 秒', color: '#ff7a3a', dur: 12, w: 25 },
  freeze: { name: '寒潮', desc: '冻住场上所有敌人 3 秒', color: '#7fe3ff', dur: 3, w: 20 },
  gold: { name: '金币雨', desc: '洒下一大把金币', color: '#ffd23a', dur: 0, w: 25 },
  haste: { name: '疾行', desc: '小匠移速 +40%，建造和修理快一倍，持续 15 秒', color: '#6ee07a', dur: 15, w: 15 },
  meteor: { name: '流星火雨', desc: '流星砸向所有敌人，造成其最大生命 25% 的伤害', color: '#ff4ad8', dur: 0, w: 15 },
};
// Item shop next to the castle (from level 2): 3 items for sale, bought by standing in their circle, kept in
// 3 item slots and used from the HUD. price = level price (SHOP.base) x item factor, rounded to 5.
export const ITEMS = {
  freeze: { name: '冰封', desc: '冻住场上所有敌人 4 秒，头目和首领 2 秒', color: '#7fe3ff', price: 1, dur: 4, bigDur: 2 },
  meteor: { name: '陨石', desc: '砸向离城堡最近的敌人，范围内敌人损失 50% 最大生命，头目和首领 12%', color: '#ff6a3a', price: 1.2, r: 3.4, pct: 0.5, bigPct: 0.12 },
  rage: { name: '狂暴号角', desc: '所有防御塔攻速 +60%，持续 12 秒', color: '#ff9a3a', price: 0.9, dur: 12 },
  repair: { name: '城堡修补', desc: '城堡生命 +3', color: '#ff5a6a', price: 1.1, n: 3 },
  dynamite: { name: '炸药包', desc: '放在小匠脚下，敌人踩到就炸，周围敌人损失 70% 最大生命，头目和首领 15%', color: '#ffb03a', price: 0.8, r: 2.4, pct: 0.7, bigPct: 0.15, near: 1.1 },
};
// demolish circle next to every tower: stand in it to tear the tower down and get part of its cost back
export const DEMOLISH = { dwell: 1.5, refund: 0.5 };
export const ITEM_ORDER = ['freeze', 'meteor', 'rage', 'repair', 'dynamite'];
// base price per level (about 4% of what a level pays in total), refresh = base x refresh x (1 + grow x refreshes so far)
export const SHOP = { slots: 3, dwell: 1, base: { 2: 60, 3: 75, 4: 95, 5: 120, 6: 140, 7: 180, 8: 210, 9: 240, 10: 320 }, refresh: 0.3, grow: 0.5, traps: 4 };

