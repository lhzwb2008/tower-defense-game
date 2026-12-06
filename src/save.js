// Progress, stars, perks and settings in localStorage (fails soft when storage is unavailable).
const KEY = 'builders-stand.v1'; // named after the working title; kept so existing saves still load

export const PERKS = [
  { id: 'speed', name: '疾跑靴', desc: '移动速度 +8%', icon: 'boot' },
  { id: 'dwell', name: '巧手', desc: '建造/升级所需站立时间 -0.35 秒', icon: 'hammer' },
  { id: 'magnet', name: '金币磁铁', desc: '拾取金币范围 +25%', icon: 'magnet' },
  { id: 'gold', name: '启动资金', desc: '每关初始金币 +40', icon: 'coin' },
  { id: 'lives', name: '城墙加固', desc: '城堡生命 +2', icon: 'heart' },
  { id: 'wrench', name: '投掷大师', desc: '小匠扳手伤害 +40%', icon: 'wrench' },
];
export const PERK_COST = [2, 3, 5];

const DIFF_IDS = ['easy', 'normal', 'hard'];
const defaults = () => ({
  unlocked: 1, stars: { easy: {}, normal: {}, hard: {} }, diff: 'easy', best: {}, perks: {}, seen: {},
  settings: { quality: 'auto', music: 0.55, sfx: 0.85, shake: true, numbers: true },
});

export class Save {
  constructor() {
    this.d = defaults();
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        // v1 saves kept one star count per level: that progress was made on easy
        let stars = raw.stars || {};
        if (!DIFF_IDS.some((k) => stars[k] && typeof stars[k] === 'object')) stars = { easy: stars };
        this.d = { ...this.d, ...raw, settings: { ...this.d.settings, ...(raw.settings || {}) } };
        this.d.stars = { easy: {}, normal: {}, hard: {}, ...stars };
        if (!DIFF_IDS.includes(this.d.diff)) this.d.diff = 'easy';
      }
    } catch { /* ignore */ }
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* ignore */ } }
  get settings() { return this.d.settings; }
  get diff() { return this.d.diff; }
  setDiff(id) { if (DIFF_IDS.includes(id)) { this.d.diff = id; this.write(); } }
  starsOf(diff, levelId) { return this.d.stars[diff]?.[levelId] || 0; }
  diffStars(diff) { return Object.values(this.d.stars[diff] || {}).reduce((a, b) => a + b, 0); }
  totalStars() { return DIFF_IDS.reduce((s, k) => s + this.diffStars(k), 0); }
  spentStars() { let s = 0; for (const id in this.d.perks) for (let r = 0; r < this.d.perks[id]; r++) s += PERK_COST[r]; return s; }
  freeStars() { return this.totalStars() - this.spentStars(); }
  perkRank(id) { return this.d.perks[id] || 0; }
  buyPerk(id) {
    const r = this.perkRank(id);
    if (r >= PERK_COST.length || this.freeStars() < PERK_COST[r]) return false;
    this.d.perks[id] = r + 1; this.write(); return true;
  }
  resetPerks() { this.d.perks = {}; this.write(); }
  finish(levelId, stars, nLevels, diff = 'easy') {
    const tab = (this.d.stars[diff] = this.d.stars[diff] || {});
    const prev = tab[levelId] || 0;
    if (stars > prev) tab[levelId] = stars;
    if (stars > 0) this.d.unlocked = Math.min(nLevels, Math.max(this.d.unlocked, levelId + 1));
    this.write();
    return stars > prev;
  }
  seen(key) { if (this.d.seen[key]) return true; this.d.seen[key] = 1; this.write(); return false; }
  reset() { const s = this.d.settings; this.d = defaults(); this.d.settings = s; this.write(); }
}
