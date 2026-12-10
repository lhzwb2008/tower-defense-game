// Cloud save checks without a browser: the shared progress rules, then the real server (dist/server.mjs)
// on a temporary data directory. usage: node build.mjs && node tools/cloud-test.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { merge, sanitize, sameProgress, nameKey, nameError, emptyProgress } from '../src/core/progress.js';

let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++; };
const J = JSON.stringify;

// ---------------------------------------------------------------- progress rules
const A = { unlocked: 4, stars: { easy: { 1: 3, 2: 1, 3: 2 }, hard: { 1: 1 } }, perks: { speed: 2 }, perksRev: 3, diff: 'hard', diffRev: 2, seen: { 'intro:bomber': 1 } };
const B = { unlocked: 6, stars: { easy: { 1: 2, 2: 3, 5: 1 }, normal: { 1: 2 } }, perks: { gold: 1 }, perksRev: 5, diff: 'normal', diffRev: 1, seen: { 'ax:swift': 1 } };
const m = merge(A, B);
check('merge keeps the best of both', m.unlocked === 6 && J(m.stars.easy) === J({ 1: 3, 2: 3, 3: 2, 5: 1 }) && m.stars.hard[1] === 1 && m.stars.normal[1] === 2, J(m.stars));
check('perks and difficulty follow the higher revision', J(m.perks) === J({ gold: 1 }) && m.diff === 'hard', J({ perks: m.perks, diff: m.diff }));
check('tutorial flags are united', m.seen['intro:bomber'] === 1 && m.seen['ax:swift'] === 1);
const cnt = merge({ seen: { 'ax:swift': 2, 'ax:shield': 3 } }, { seen: { 'ax:swift': 3, 'ax:shield': 1 } });
check('affix tip counters survive saving and keep the higher count', sanitize({ seen: { 'ax:regen': 2 } }).seen['ax:regen'] === 2 && cnt.seen['ax:swift'] === 3 && cnt.seen['ax:shield'] === 3, JSON.stringify(cnt.seen));
check('merge is symmetric and settles', sameProgress(merge(B, A), m) && sameProgress(merge(m, A), m) && sameProgress(merge(m, B), m));
const v1 = sanitize({ unlocked: 3, stars: { 1: 3, 2: 2 }, best: {}, settings: { music: 1 } });
check('a difficulty never picked follows the default (normal); a picked one stays', sanitize({ diff: 'easy' }).diff === 'normal' && sanitize({ diff: 'easy', diffRev: 1 }).diff === 'easy' && sanitize({}).diff === 'normal');
check('old saves load (stars per level were easy)', v1.stars.easy[1] === 3 && v1.stars.easy[2] === 2 && !('settings' in v1) && !('best' in v1), J(v1));
const junk = sanitize({ unlocked: 1e9, stars: { easy: { 1: 99, x: 3, '-2': 1, 2: '3' } }, perks: { speed: 3, dwell: 3, hack: 9 }, diff: 'insane', seen: { '<b>': 1, ok: 1 }, __proto__x: 1 });
check('junk is clamped or dropped', junk.unlocked === 50 && J(junk.stars.easy) === J({ 1: 3, 2: 3 }) && junk.diff === 'normal' && J(junk.seen) === J({ ok: 1 }), J(junk));
check('unaffordable perks are refunded', J(junk.perks) === '{}', J(junk.perks));
check('names ignore case and full-width forms', nameKey('Ｔｏｍ ') === nameKey('tom') && nameKey('小明') === '小明');
check('name rules', !nameError('小明') && !nameError('wenbo_01') && !!nameError('a') && !!nameError('x'.repeat(17)) && !!nameError('a b') && !!nameError('<script>') && !!nameError('../etc'));

// ---------------------------------------------------------------- the server
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudhold-'));
const port = 18000 + Math.floor(Math.random() * 2000);
let srv;
const start = () => new Promise((resolve, reject) => {
  srv = spawn(process.execPath, ['dist/server.mjs', '--port', String(port), '--data', data], { stdio: ['ignore', 'pipe', 'inherit'] });
  srv.stdout.on('data', (b) => { if (/listening|players/.test(String(b))) resolve(); });
  srv.on('exit', (c) => reject(new Error('server exited ' + c)));
});
const stop = () => new Promise((r) => { srv.removeAllListeners('exit'); srv.on('exit', r); srv.kill('SIGTERM'); });
const base = `http://127.0.0.1:${port}/api/users/`;
const req = async (method, name, body, headers = {}) => {
  const r = await fetch(base + encodeURIComponent(name), { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : J(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
};
const ip = (n) => ({ 'x-forwarded-for': `10.0.0.${n}` });

await start();
try {
  check('unknown player is 404', (await req('GET', '小明')).status === 404);
  const c = await req('PUT', 'Wenbo', { progress: A }, ip(1));
  check('PUT registers a new player', c.status === 200 && c.data.created === true && c.data.name === 'Wenbo' && sameProgress(c.data.progress, A), J(c.data));
  const g = await req('GET', 'wenbo');
  check('another device finds it with different case', g.status === 200 && g.data.name === 'Wenbo' && sameProgress(g.data.progress, A));
  const u = await req('PUT', 'WENBO', { progress: B }, ip(2));
  check('upload is merged, never overwritten', u.status === 200 && u.data.created === false && sameProgress(u.data.progress, m), J(u.data.progress));
  const w = await req('PUT', 'wenbo', { progress: emptyProgress() }, ip(3));
  check('an empty save cannot wipe progress', sameProgress(w.data.progress, m));
  const files = fs.readdirSync(path.join(data, 'users'));
  check('one file per player, named by hash', files.length === 1 && /^[0-9a-f]{64}\.json$/.test(files[0]), J(files));
  const par = await Promise.all(Array.from({ length: 12 }, (_, i) => req('PUT', '并发测试', { progress: { unlocked: 1, stars: { easy: { [i + 1]: 1 + (i % 3) } } } }, ip(4))));
  const pg = await req('GET', '并发测试');
  check('concurrent uploads all land', par.every((r) => r.status === 200) && Object.keys(pg.data.progress.stars.easy).length === 12 && par.filter((r) => r.data.created).length === 1, J(pg.data.progress.stars.easy));
  check('bad name is 400 with a message', (await req('GET', 'a b')).status === 400 && (await req('PUT', '../../x', { progress: {} })).data.error === 'invalid_name');
  check('bad body is 400', (await req('PUT', 'wenbo', '{nope', ip(5))).status === 400 && (await req('PUT', 'wenbo', { foo: 1 }, ip(5))).status === 400);
  check('oversized body is 413', (await req('PUT', 'wenbo', { progress: { seen: { x: 'y'.repeat(20000) } } }, ip(5))).status === 413);
  check('other methods are 405', (await req('DELETE', 'wenbo', undefined, ip(5))).status === 405);
  const reg = [];
  for (let i = 0; i < 31; i++) reg.push((await req('PUT', `注册测试${i}`, { progress: {} }, ip(6))).status);
  check('at most 30 new names per hour from one address', reg.slice(0, 30).every((s) => s === 200) && reg[30] === 429, reg.slice(28).join(','));
  const burst = await Promise.all(Array.from({ length: 45 }, () => req('GET', 'wenbo', undefined, ip(7))));
  check('request bursts are limited per address', burst.filter((r) => r.status === 429).length >= 4 && burst.filter((r) => r.status === 200).length >= 38, `${burst.filter((r) => r.status === 429).length} limited`);
  await stop();
  await start();
  const again = await req('GET', 'WenBo');
  check('progress survives a restart', again.status === 200 && sameProgress(again.data.progress, m));
} finally {
  await stop();
  fs.rmSync(data, { recursive: true, force: true });
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
