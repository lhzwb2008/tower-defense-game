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
  // ---- level enemies: each appears in one level only (levels.js LEVEL_FOES), some only when summoned.
  // abilities (sim.js): dash = sprints now and then (mul x speed, optional armor), burrow = underground and
  // untouchable, blink = jumps d along the road, dodge = chance to dodge arrows and bolts, revive = gets up
  // once with that share of life, stealth = only towers within that range can target it, resist = damage
  // multiplier per tower type, unstop = no slow / freeze / stun, regen = share of life healed per second
  hopper: { name: '跳跳兔', hp: 40, speed: 1.5, armor: 0, mres: 0, bounty: 5, lives: 1, r: 0.32, h: 0.6, dash: { every: 3, dur: 0.8, mul: 2.6 }, desc: '一蹦一蹦，时不时猛地蹿出一大截。' },
  mole: { name: '田鼠', hp: 55, speed: 1.6, armor: 0, mres: 0, bounty: 6, lives: 1, r: 0.32, h: 0.5, burrow: { every: 5, dur: 1.8 }, desc: '时不时钻进地里，这时什么都打不到它。' },
  crow: { name: '乌鸦', hp: 30, speed: 2.6, armor: 0, mres: 0, bounty: 3, lives: 1, r: 0.3, h: 0.45, flying: true, desc: '稻草人王放出来的乌鸦，会飞。' },
  yeti: { name: '雪怪幼崽', hp: 110, speed: 1.3, armor: 0.1, mres: 0, bounty: 10, lives: 1, r: 0.42, h: 0.95, unstop: true, desc: '皮毛厚实，不怕减速、冰冻和眩晕。' },
  sprite: { name: '枫叶精', hp: 70, speed: 2.0, armor: 0, mres: 0, bounty: 8, lives: 1, r: 0.32, h: 0.8, dodge: 0.35, desc: '身轻如叶，有三成几率躲开箭和弩箭，躲不开炮火和闪电。' },
  mummy: { name: '木乃伊', hp: 150, speed: 1.1, armor: 0.2, mres: 0, bounty: 12, lives: 1, r: 0.38, h: 1.1, revive: 0.5, desc: '倒下后会以一半生命爬起来一次。' },
  hawk: { name: '风暴鹰', hp: 70, speed: 2.2, armor: 0, mres: 0, bounty: 8, lives: 1, r: 0.4, h: 0.5, flying: true, dash: { every: 4, dur: 0.9, mul: 1.9 }, desc: '会飞，时不时俯冲加速。' },
  boulder: { name: '滚石怪', hp: 260, speed: 1.0, armor: 0.3, mres: 0, bounty: 18, lives: 1, r: 0.48, h: 0.9, dash: { every: 6, dur: 2, mul: 2.2, armor: 0.45 }, desc: '会缩成石球滚过来，滚动时又快又硬。' },
  wraith: { name: '雾影', hp: 120, speed: 1.4, armor: 0, mres: 0.3, bounty: 12, lives: 1, r: 0.38, h: 1.0, stealth: 3.4, desc: '藏在雾里，只有走到离塔很近的地方才会被打到。' },
  toad: { name: '毒蛙', hp: 90, speed: 1.2, armor: 0, mres: 0.1, bounty: 9, lives: 1, r: 0.36, h: 0.55, blink: { every: 3.5, d: 3 }, desc: '时不时往前跳一大步。' },
  snake: { name: '小蛇', hp: 50, speed: 1.8, armor: 0, mres: 0, bounty: 3, lives: 1, r: 0.3, h: 0.35, desc: '九头蛇长出来的新头，落地就自己往前爬。' },
  imp: { name: '火元素', hp: 150, speed: 1.4, armor: 0, mres: 0.2, bounty: 12, lives: 1, r: 0.38, h: 1.0, resist: { flame: 0, frost: 2 }, desc: '烈焰塔烧不动它，霜冻塔对它伤害翻倍。' },
  assassin: { name: '暗影刺客', hp: 160, speed: 1.5, armor: 0.1, mres: 0.1, bounty: 14, lives: 1, r: 0.36, h: 1.0, blink: { every: 4, d: 3.5 }, desc: '时不时闪现向前一段。' },
  skeleton: { name: '骷髅', hp: 80, speed: 1.4, armor: 0.2, mres: 0, bounty: 2, lives: 1, r: 0.34, h: 1.0, desc: '被暗影骑士唤醒的亡者。' },
  // ---- the mini boss and boss of each level (difficulty.js BOSS_OF). hp is nominal: the real HP is a share of
  // the wave's HP (CHIEF share / min). rank: mini | king. Extra abilities: summon, stomp, rally (speeds up those
  // around it, every s or once at a share of life), aura (armor for those around), shieldCast, strike (stuns a
  // tower in range), twin (when one twin dies the other goes berserk)
  slimeQueen: { name: '史莱姆女王', rank: 'mini', hp: 100, speed: 1.1, armor: 0, mres: 0, bounty: 0, lives: 2, r: 0.7, h: 1.1, summon: { every: 5, type: 'slime', n: 2 }, desc: '头目。一边走一边生出小史莱姆。' },
  goblinChief: { name: '哥布林酋长', rank: 'king', hp: 100, speed: 1.15, armor: 0.15, mres: 0, bounty: 0, lives: 4, r: 0.75, h: 1.6, rally: { at: 0.5, r: 7, mul: 1.5, dur: 6, self: 1.3 }, desc: '首领。血量掉到一半时吹响号角，周围的敌人跑得更快。' },
  beetleQueen: { name: '甲虫母后', rank: 'mini', hp: 100, speed: 1.2, armor: 0.35, mres: 0, bounty: 0, lives: 2, r: 0.7, h: 0.8, summon: { every: 5, type: 'beetle', n: 3 }, desc: '头目。背甲坚硬，不停孵出甲虫。' },
  scarecrow: { name: '稻草人王', rank: 'king', hp: 100, speed: 0.95, armor: 0.1, mres: 0.1, bounty: 0, lives: 4, r: 0.75, h: 1.9, summon: { every: 6, type: 'crow', n: 3 }, desc: '首领。时不时放出一群会飞的乌鸦。' },
  alphaWolf: { name: '头狼', rank: 'mini', hp: 100, speed: 2.1, armor: 0.1, mres: 0, bounty: 0, lives: 2, r: 0.6, h: 0.9, rally: { every: 7, r: 5.5, mul: 1.6, dur: 3 }, desc: '头目。仰天长嚎，让附近的狼群一起加速。' },
  frostGiant: { name: '冰霜巨人', rank: 'king', hp: 100, speed: 0.85, armor: 0.3, mres: 0.1, bounty: 0, lives: 4, r: 0.9, h: 2.0, strike: { every: 7, r: 6, stun: 2.5, kind: 'frost' }, desc: '首领。不时把附近的一座塔冻住。' },
  general: { name: '关隘守将', rank: 'mini', hp: 100, speed: 1.05, armor: 0.5, mres: 0, bounty: 0, lives: 2, r: 0.6, h: 1.3, aura: { r: 3.5, armor: 0.35 }, desc: '头目。身边的敌人护甲更厚。先打掉它。' },
  ram: { name: '攻城槌', rank: 'king', hp: 100, speed: 0.85, armor: 0.75, mres: 0, bounty: 0, lives: 6, r: 0.9, h: 1.3, unstop: true, desc: '首领。极厚的铁皮挡住大部分物理伤害，不吃眩晕和冰冻，漏掉扣 6 点生命。用雷电塔。' },
  sorcerer: { name: '沙暴术士', rank: 'mini', hp: 100, speed: 1.05, armor: 0, mres: 0.5, bounty: 0, lives: 2, r: 0.55, h: 1.3, shieldCast: { every: 6, r: 3.8, pct: 0.35 }, desc: '头目。不时给身边的敌人套上沙之护盾。' },
  harpy: { name: '鹰身女妖', rank: 'mini', hp: 100, speed: 1.4, armor: 0, mres: 0.2, bounty: 0, lives: 2, r: 0.6, h: 0.9, flying: true, summon: { every: 7, type: 'bat', n: 3 }, desc: '头目。会飞，一路召唤蝙蝠。' },
  eagle: { name: '雷霆巨鹰', rank: 'king', hp: 100, speed: 1.15, armor: 0.15, mres: 0.2, bounty: 0, lives: 4, r: 0.9, h: 1.0, flying: true, strike: { every: 6, r: 6.5, stun: 2, kind: 'zap' }, desc: '首领。会飞，不时降下雷击，让一座塔瘫痪。' },
  twoHead: { name: '双头巨魔', rank: 'mini', hp: 100, speed: 0.95, armor: 0.3, mres: 0.1, bounty: 0, lives: 3, r: 0.8, h: 1.9, regen: 0.02, desc: '头目。两颗脑袋轮流喘气，不停回血，烧着时才停。' },
  twin: { name: '峡谷双子', rank: 'king', hp: 100, speed: 0.95, armor: 0.25, mres: 0.15, bounty: 0, lives: 4, r: 0.8, h: 1.7, twin: true, desc: '首领。兄弟俩从两条路同时杀来，一个倒下，另一个就会狂暴加速。' },
  bigToad: { name: '沼泽巨蛙', rank: 'mini', hp: 100, speed: 0.95, armor: 0.1, mres: 0.1, bounty: 0, lives: 2, r: 0.8, h: 1.0, blink: { every: 4, d: 4 }, desc: '头目。一跳就是一大段路。' },
  hydra: { name: '九头蛇', rank: 'king', hp: 100, speed: 0.85, armor: 0.2, mres: 0.2, bounty: 0, lives: 4, r: 0.9, h: 1.6, regen: 0.03, summon: { every: 6, type: 'snake', n: 2 }, desc: '首领。伤口飞快愈合，只有被烧着时才停；还会长出新头（小蛇）。' },
  lavaGiant: { name: '熔岩巨人', rank: 'mini', hp: 100, speed: 0.85, armor: 0.3, mres: 0.1, bounty: 0, lives: 3, r: 0.85, h: 1.9, stomp: { every: 8, r: 4, stun: 2 }, desc: '头目。不时喷发，震晕附近的塔。' },
  lavaLord: { name: '熔岩魔王', rank: 'king', hp: 100, speed: 0.85, armor: 0.35, mres: 0.2, bounty: 0, lives: 5, r: 0.95, h: 2.2, resist: { flame: 0 }, strike: { every: 6, r: 7, stun: 3, kind: 'lava' }, desc: '首领。不怕火，还会朝塔扔熔岩球，被砸中的塔停火 3 秒。' },
  deathKnight: { name: '暗影骑士', rank: 'mini', hp: 100, speed: 1.0, armor: 0.4, mres: 0.3, bounty: 0, lives: 3, r: 0.65, h: 1.6, summon: { every: 5, type: 'skeleton', n: 2 }, desc: '头目。一路唤醒亡者，身后跟着骷髅兵。' },
  // ---- Christmas challenge (levels.js XMAS): steal = gold taken if it reaches the castle
  gingerbread: { name: '姜饼人', hp: 55, speed: 1.7, armor: 0, mres: 0, bounty: 5, lives: 1, r: 0.34, h: 0.95, dash: { every: 3.5, dur: 0.9, mul: 2.4 }, desc: '“你追不上我！”时不时撒腿狂奔。' },
  elf: { name: '捣蛋精灵', hp: 70, speed: 1.9, armor: 0, mres: 0.2, bounty: 6, lives: 1, r: 0.32, h: 1.0, steal: 25, desc: '背着口袋专偷金币：溜进城堡不但扣生命，还会偷走 25 金币。' },
  snowfoe: { name: '雪人兵', hp: 160, speed: 1.15, armor: 0.1, mres: 0.1, bounty: 9, lives: 1, r: 0.42, h: 1.3, unstop: true, split: { type: 'snowball', n: 3 }, desc: '不怕冰冻和减速，被打碎后变成三个滚雪球。' },
  snowball: { name: '滚雪球', hp: 30, speed: 2.6, armor: 0, mres: 0, bounty: 2, lives: 1, r: 0.28, h: 0.45, desc: '雪人兵碎成的雪球，滚得飞快。' },
  reindeer: { name: '失控驯鹿', hp: 90, speed: 2.1, armor: 0, mres: 0.1, bounty: 9, lives: 1, r: 0.4, h: 0.6, flying: true, dash: { every: 4, dur: 1, mul: 2.2 }, desc: '会飞，时不时加速冲刺。' },
  gift: { name: '礼物怪', hp: 120, speed: 1.3, armor: 0.2, mres: 0, bounty: 8, lives: 1, r: 0.4, h: 0.75, split: { type: 'elf', n: 2 }, desc: '拆开它，里面会跳出两个捣蛋精灵。' },
  nutcracker: { name: '胡桃夹子将军', rank: 'mini', hp: 100, speed: 1.0, armor: 0.45, mres: 0, bounty: 0, lives: 3, r: 0.6, h: 1.9, aura: { r: 3.8, armor: 0.35 }, rally: { every: 9, r: 5, mul: 1.5, dur: 3 }, desc: '头目。给身边的敌人加护甲，还会擂鼓让它们冲锋。' },
  krampus: { name: '坎卜斯', rank: 'king', hp: 100, speed: 0.85, armor: 0.3, mres: 0.25, bounty: 0, lives: 6, r: 1.0, h: 2.2, summon: { every: 6, type: 'gift', n: 2 }, strike: { every: 7, r: 6.5, stun: 2.5, kind: 'frost' }, rally: { at: 0.5, r: 7, mul: 1.5, dur: 6, self: 1.3 }, desc: '圣诞夜的黑影。抢走礼物，一路扔出礼物怪，冻住防御塔；血量过半时狂暴。' },
  // only in normal / hard
  bomber: { name: '爆破鬼', hp: 70, speed: 1.55, armor: 0, mres: 0, bounty: 8, lives: 1, r: 0.38, h: 1.0, bomb: { r: 4.2, every: 6, windup: 0.6, n: 2 }, desc: '带着两颗炸弹，专炸附近最贵的塔。炸坏的塔要小匠站到旁边修理。' },
};

// mini boss and boss per level (difficulty.js addChiefs); levels 5 and 10 keep their authored final boss
export const BOSS_OF = {
  1: { mini: 'slimeQueen', king: 'goblinChief' }, 2: { mini: 'beetleQueen', king: 'scarecrow' }, 3: { mini: 'alphaWolf', king: 'frostGiant' },
  4: { mini: 'general', king: 'ram' }, 5: { mini: 'sorcerer' }, 6: { mini: 'harpy', king: 'eagle' }, 7: { mini: 'twoHead', king: 'twin' },
  8: { mini: 'bigToad', king: 'hydra' }, 9: { mini: 'lavaGiant', king: 'lavaLord' }, 10: { mini: 'deathKnight' },
  11: { mini: 'nutcracker', king: 'krampus' }, // Christmas challenge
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
// demolish: the card's button while standing by a tower, pressed twice within `confirm` s; part of the cost back
export const DEMOLISH = { refund: 0.5, confirm: 3 };
export const ITEM_ORDER = ['freeze', 'meteor', 'rage', 'repair', 'dynamite'];
// base price per level (about 4% of what a level pays in total), refresh = base x refresh x (1 + grow x refreshes so far)
export const SHOP = { slots: 3, base: { 4: 95, 5: 120, 6: 140, 7: 180, 8: 210, 9: 240, 10: 320 }, refresh: 0.3, grow: 0.5, traps: 4 };
// the shop opens in level 4 (one new thing per level: more towers in 2, the tower choice in 3); the Christmas
// challenge, played straight after the tutorial in December, keeps to building
export const hasShop = (L) => !L.tutorial && !L.special && !!SHOP.base[L.id];

