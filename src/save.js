// Progress (per player) and settings (per device) in localStorage; fails soft when storage is unavailable.
// A guest's progress stays under the original key; a logged-in player's copy is kept under KEY@<name key>,
// so logging out loses nothing and the next login on this device picks it up again.
import { DIFF_IDS, DEFAULT_DIFF, PERKS, PERK_COST, emptyProgress, sanitize, diffStars, totalStars, spentStars, dailyRecords, dailyStars } from './core/progress.js';

import { validCheckpoint } from './core/checkpoint.js';
import { XMAS } from './core/levels.js';
export { PERKS, PERK_COST };

const KEY = 'builders-stand.v1'; // named after the working title; kept so existing saves still load
const DEVICE = 'cloudhold.device';
// lang: '' = follow the browser (see i18n.pickLang)
const SETTINGS = { quality: 'auto', music: 0.55, sfx: 0.85, shake: true, numbers: true, muted: false, lang: '' };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
// The latest unfinished story and festival run live alongside the local copy, outside
// the cloud's additive progression. Existing guest and Playgama storage keys still work.
const runs = (raw, unlocked) => {
  const out = {};
  for (const k of ['story', 'festival']) {
    const cp = raw?.runs?.[k];
    if (validCheckpoint(cp, unlocked) && (cp.id === XMAS.id) === (k === 'festival')) out[k] = cp;
  }
  return out;
};
const keyOf = (user) => (user ? KEY + '@' + user.key : KEY);

export class Save {
  constructor({ temporary = false } = {}) {
    this.temporary = temporary;
    const dev = temporary ? {} : load(DEVICE) || {};
    // settings used to live inside the guest save
    this.settings = { ...SETTINGS, ...(!temporary && load(KEY)?.settings || {}), ...(dev.settings || {}) };
    this.user = dev.user && typeof dev.user.key === 'string' && typeof dev.user.name === 'string' ? dev.user : null; // { key, name }
    this.lastName = typeof dev.lastName === 'string' ? dev.lastName : '';
    const raw = temporary ? null : load(keyOf(this.user));
    this.firstVisit = !raw && !this.user && !dev.lastName && !dev.settings;
    this.d = sanitize(raw);
    this.runs = runs(raw, this.d.unlocked);
    this.sig = JSON.stringify(this.d);
    this.onChange = null; // progress (not settings) changed; the cloud sync listens
  }
  write() {
    if (this.temporary) { this.stored = false; return; }
    store(DEVICE, { user: this.user, lastName: this.lastName, settings: this.settings });
    this.stored = store(keyOf(this.user), { ...this.d, runs: this.runs });
    const sig = JSON.stringify(sanitize(this.d));
    if (sig !== this.sig) { this.sig = sig; this.onChange && this.onChange(); }
  }
  saveRun(cp) {
    if (!validCheckpoint(cp, this.d.unlocked)) return false;
    this.runs[cp.id === XMAS.id ? 'festival' : 'story'] = cp;
    this.write();
    return this.stored;
  }
  runFor(id, diff) {
    const cp = this.runs[id === XMAS.id ? 'festival' : 'story'];
    return cp && (id == null || cp.id === id) && (!diff || cp.diff === diff) ? cp : null;
  }
  clearRun(id, diff) {
    if (this.runFor(id, diff)) delete this.runs[id === XMAS.id ? 'festival' : 'story'];
  }
  dailyBest(day) { return this.d.daily.find(r => r.day === day); }
  finishDaily(day, lives, seconds) {
    const before = dailyStars(this.d), old = this.dailyBest(day);
    this.d.daily = dailyRecords([...this.d.daily, { day, lives, seconds: Math.max(1, Math.round(seconds)) }]);
    const best = this.dailyBest(day);
    this.write();
    return { best, added: dailyStars(this.d) - before, improved: !!best &&
      (!old || best.lives > old.lives || best.lives === old.lives && best.seconds < old.seconds) };
  }
  canBuy() { return PERKS.some(p => this.freeStars() >= (PERK_COST[this.perkRank(p.id)] ?? Infinity)); }
  get diff() { return this.d.diff; }
  setDiff(id) { if (DIFF_IDS.includes(id) && id !== this.d.diff) { this.d.diff = id; this.d.diffRev++; this.write(); } }
  starsOf(diff, levelId) { return this.d.stars[diff]?.[levelId] || 0; }
  // Keep bonus and festival stars out of the 90-star campaign counter.
  diffStars(diff) { return diffStars(this.d, diff) - this.starsOf(diff, XMAS.id); }
  storyStars() { return DIFF_IDS.reduce((n, id) => n + this.diffStars(id), 0); }
  totalStars() { return totalStars(this.d); }
  spentStars() { return spentStars(this.d.perks); }
  freeStars() { return this.totalStars() - this.spentStars(); }
  perkRank(id) { return this.d.perks[id] || 0; }
  buyPerk(id) {
    const r = this.perkRank(id);
    if (r >= PERK_COST.length || this.freeStars() < PERK_COST[r]) return false;
    this.d.perks[id] = r + 1; this.d.perksRev++; this.write(); return true;
  }
  resetPerks() { this.d.perks = {}; this.d.perksRev++; this.write(); }
  // special levels (the Christmas challenge) keep their stars but unlock nothing
  finish(levelId, stars, nLevels, diff = DEFAULT_DIFF, special = false) {
    if (stars > 0) this.clearRun(levelId, diff);
    const tab = (this.d.stars[diff] = this.d.stars[diff] || {});
    const prev = tab[levelId] || 0;
    if (stars > prev) tab[levelId] = stars;
    if (stars > 0 && !special) this.d.unlocked = Math.min(nLevels, Math.max(this.d.unlocked, levelId + 1));
    this.write();
    return stars > prev;
  }
  seen(key) { if (this.d.seen[key]) return true; this.d.seen[key] = 1; this.write(); return false; }
  reset() { this.runs = {}; this.d = emptyProgress(); this.write(); } // guests only: the server never lets an account's progress shrink

  // ---------------------------------------------------------------- accounts (driven by cloud.js)
  cached(key) { const raw = load(KEY + '@' + key); return raw ? sanitize(raw) : null; }
  // switch player (null = guest), optionally with new progress for them
  use(user, progress) {
    const guest = user && !this.user ? this.runs : {};
    this.user = user;
    const local = load(keyOf(user));
    this.d = sanitize(progress ?? local);
    this.runs = { ...runs({ runs: guest }, this.d.unlocked), ...runs(local, this.d.unlocked) };
    this.sig = JSON.stringify(this.d);
    this.write();
  }
  // progress merged with the server's copy: replace in place without a change event
  adopt(progress) {
    const p = sanitize(progress);
    for (const k of Object.keys(p)) this.d[k] = p[k];
    this.sig = JSON.stringify(p);
    this.write();
  }
  clearGuest() { store(KEY, emptyProgress()); } // guest progress was carried into an account
}
