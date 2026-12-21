// Player progress, shared by the game and the cloud save server (server/api.mjs): username rules,
// validation and merging. Both sides run this file, so they always agree on what a valid save is.

export const DIFF_IDS = ['easy', 'normal', 'hard'];
export const DEFAULT_DIFF = 'normal'; // new players start here; easy is one tap away in the level list
export const PERKS = [
  { id: 'speed', name: '疾跑靴', desc: '移动速度 +8%', icon: 'boot' },
  { id: 'dwell', name: '巧手', desc: '建造/升级所需站立时间 -0.35 秒', icon: 'hammer' },
  { id: 'magnet', name: '金币磁铁', desc: '拾取金币范围 +25%', icon: 'magnet' },
  { id: 'gold', name: '启动资金', desc: '每关初始金币 +40', icon: 'coin' },
  { id: 'lives', name: '城墙加固', desc: '城堡生命 +2', icon: 'heart' },
  { id: 'wrench', name: '投掷大师', desc: '小匠扳手伤害 +40%', icon: 'wrench' },
];
export const PERK_COST = [2, 3, 5];
const MAX_LEVEL = 50; // sanity bound for stored data; the campaign itself has 10 levels
const MAX_SEEN = 200;

// ---------------------------------------------------------------- usernames
// The name is the whole account: no password. Matching ignores letter case and full-width forms, so
// "Tom", "tom" and "Ｔｏｍ" are one player; the spelling used at registration is kept for display.
export const NAME_MIN = 2, NAME_MAX = 16;
const NAME_RE = /^[\p{L}\p{M}\p{N}_\-·]+$/u;
export const cleanName = (s) => String(s ?? '').normalize('NFKC').trim();
export const nameKey = (s) => cleanName(s).toLowerCase();
// -> null, or { code: 'short' | 'long' | 'chars', n } (the game shows it in the player's language)
export function nameProblem(s) {
  const n = cleanName(s), len = [...n].length;
  if (len < NAME_MIN) return { code: 'short', n: NAME_MIN };
  if (len > NAME_MAX) return { code: 'long', n: NAME_MAX };
  if (!NAME_RE.test(n)) return { code: 'chars' };
  return null;
}
// the same check as a Chinese message, for the server's error replies
export function nameError(s) {
  const p = nameProblem(s);
  if (!p) return null;
  return p.code === 'short' ? `用户名至少 ${p.n} 个字` : p.code === 'long' ? `用户名最多 ${p.n} 个字` : '只能用中文、字母、数字和 _ - ·';
}

// ---------------------------------------------------------------- progress
export const emptyProgress = () => ({ unlocked: 1, stars: { easy: {}, normal: {}, hard: {} }, diff: DEFAULT_DIFF, diffRev: 0, perks: {}, perksRev: 0, seen: {}, daily: [] });
const int = (v, lo, hi, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const rev = (v) => int(v, 0, 1e9, 0);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

export const diffStars = (p, d) => Object.values(p.stars[d] || {}).reduce((a, b) => a + b, 0);
// Deduplicate by local day, preferring more lives, then less elapsed time. Retaining 14
// recent records is enough for all seven permanent rewards and keeps cloud uploads small.
export const DAILY_DAYS = 7;
export const dailyStars = (p) => p.daily?.length ? 1 + Math.min(DAILY_DAYS, p.daily.length) : 0;
export function dailyRecords(rows) {
  const best = new Map();
  if (Array.isArray(rows)) for (const item of rows) {
    if (!isObj(item)) continue;
    const { day, lives, seconds } = item;
    if (!Number.isInteger(day) || day < 1 || day > 365250 || !Number.isInteger(lives) || lives < 1 || lives > 12 ||
      !Number.isInteger(seconds) || seconds < 1 || seconds > 1e7) continue;
    const old = best.get(day);
    if (!old || lives > old.lives || lives === old.lives && seconds < old.seconds) best.set(day, { day, lives, seconds });
  }
  return [...best.values()].sort((a, b) => b.day - a.day).slice(0, 14);
}
export const totalStars = (p) => DIFF_IDS.reduce((s, d) => s + diffStars(p, d), dailyStars(p));
export function spentStars(perks) { let s = 0; for (const id in perks) for (let r = 0; r < perks[id]; r++) s += PERK_COST[r] || 0; return s; }
// cleared levels or stars, i.e. something worth carrying into an account
export const hasProgress = (p) => p.unlocked > 1 || totalStars(p) > 0;

// Coerces anything (old saves, another device, the network) into a well-formed progress object.
// The output is canonical: equal progress always serialises to the same JSON.
export function sanitize(raw) {
  const p = emptyProgress();
  if (!isObj(raw)) return p;
  p.unlocked = int(raw.unlocked, 1, MAX_LEVEL, 1);
  let stars = isObj(raw.stars) ? raw.stars : {};
  // v1 saves kept one star count per level: that progress was made on easy
  if (!DIFF_IDS.some((k) => isObj(stars[k]))) stars = { easy: stars };
  for (const d of DIFF_IDS) {
    if (!isObj(stars[d])) continue;
    for (const k of Object.keys(stars[d])) {
      const id = int(k, 1, MAX_LEVEL, 0), s = int(stars[d][k], 0, 3, 0);
      if (String(id) === k && s > 0) p.stars[d][id] = s;
    }
  }
  p.diffRev = rev(raw.diffRev);
  // a difficulty nobody ever picked (revision 0) is the old default (easy): it follows the current default
  if (DIFF_IDS.includes(raw.diff) && p.diffRev > 0) p.diff = raw.diff;
  if (isObj(raw.perks)) for (const { id } of PERKS) { const r = int(raw.perks[id], 0, PERK_COST.length, 0); if (r) p.perks[id] = r; }
  p.perksRev = rev(raw.perksRev);
  // tutorial flags: 1 = shown; affix tips count up to 3 (one per level they were explained in)
  if (isObj(raw.seen)) {
    for (const k of Object.keys(raw.seen).sort()) {
      if (Object.keys(p.seen).length >= MAX_SEEN) break;
      const n = int(raw.seen[k], 0, 99, 0);
      if (/^[\w:.-]{1,40}$/.test(k) && n > 0) p.seen[k] = n;
    }
  }
  p.daily = dailyRecords(raw.daily);
  if (spentStars(p.perks) > totalStars(p)) p.perks = {}; // more perks than stars: corrupt or tampered, refund
  return p;
}

export const sameProgress = (a, b) => JSON.stringify(sanitize(a)) === JSON.stringify(sanitize(b));

// first non-zero comparison wins
const cmp = (...pairs) => { for (const [x, y] of pairs) if (x !== y) return x > y ? 1 : -1; return 0; };

// Combines two copies of one player's progress without losing anything: levels and stars only go up,
// tutorial flags are united, and perks / the chosen difficulty come from the copy with the higher revision
// (every change bumps it; counters instead of times, because device clocks can be wrong).
// Stars never go down, so the perks of either copy always stay affordable.
// merge(a, b) equals merge(b, a), and merging a result again changes nothing, so the game and the server
// settle on the same progress after one round trip.
export function merge(a, b) {
  a = sanitize(a); b = sanitize(b);
  const p = emptyProgress();
  p.unlocked = Math.max(a.unlocked, b.unlocked);
  p.daily = dailyRecords([...a.daily, ...b.daily]);
  for (const d of DIFF_IDS) for (const s of [a.stars[d], b.stars[d]]) for (const k in s) p.stars[d][k] = Math.max(p.stars[d][k] || 0, s[k]);
  // ties (e.g. saves from before timestamps existed): more stars invested, then any fixed order
  const pk = cmp([a.perksRev, b.perksRev], [spentStars(a.perks), spentStars(b.perks)], [JSON.stringify(a.perks), JSON.stringify(b.perks)]) >= 0 ? a : b;
  p.perks = { ...pk.perks }; p.perksRev = pk.perksRev;
  const df = cmp([a.diffRev, b.diffRev], [DIFF_IDS.indexOf(a.diff), DIFF_IDS.indexOf(b.diff)]) >= 0 ? a : b;
  p.diff = df.diff; p.diffRev = df.diffRev;
  for (const s of [a.seen, b.seen]) for (const k in s) p.seen[k] = Math.max(p.seen[k] || 0, s[k]);
  return sanitize(p);
}
