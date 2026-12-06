// Cloud saves for 云海孤城: stores each player's progress under their username (no passwords) and hands it
// back. The game itself runs in the browser; this only keeps one small JSON file per player.
// Uploads are merged into the stored copy (src/core/progress.js), so a save can only grow: a second
// device, or someone typing the same name, can add progress but never wipe it.
//
//   GET /api/users/<name>  -> { name, progress, updatedAt } or 404
//   PUT /api/users/<name>  { progress } -> merged { name, progress, created }   (creates the player if new)
//
//   node dist/server.mjs [--port 8791] [--host 127.0.0.1] [--data ./data] [--static dist]
//   --static <dir> also serves <dir>/index.html at / (local testing only; in production Caddy serves the game)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { cleanName, nameKey, nameError, merge, sanitize, sameProgress } from '../src/core/progress.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg('port', process.env.PORT || 8791);
const HOST = arg('host', process.env.HOST || '127.0.0.1');
const DATA = path.resolve(arg('data', process.env.STATE_DIRECTORY || 'data')); // systemd StateDirectory in production
const STATIC = arg('static', null);
const USERS = path.join(DATA, 'users');
const MAX_BODY = 16 * 1024, MAX_USERS = 20000;
const RATE = { burst: 40, perSec: 0.5, newPerHour: 30 }; // per client IP

// ---------------------------------------------------------------- storage: <data>/users/<sha256 of name>.json
const fileOf = (key) => path.join(USERS, crypto.createHash('sha256').update(key).digest('hex') + '.json');
async function read(key) {
  try { return JSON.parse(await fs.readFile(fileOf(key), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
async function write(key, rec) {
  const f = fileOf(key), tmp = `${f}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(rec));
  await fs.rename(tmp, f); // atomic replace
}
const locks = new Map(); // one read-merge-write at a time per player
function locked(key, fn) {
  const run = (locks.get(key) || Promise.resolve()).then(fn), tail = run.catch(() => {});
  locks.set(key, tail);
  tail.then(() => { if (locks.get(key) === tail) locks.delete(key); });
  return run;
}
let users = 0;

// ---------------------------------------------------------------- abuse limits
const buckets = new Map(), fresh = new Map();
function allow(ip) {
  const now = Date.now(), b = buckets.get(ip) || { t: now, n: RATE.burst };
  b.n = Math.min(RATE.burst, b.n + ((now - b.t) / 1000) * RATE.perSec);
  b.t = now;
  buckets.set(ip, b);
  if (b.n < 1) return false;
  b.n -= 1;
  return true;
}
function allowNew(ip) {
  const now = Date.now(), list = (fresh.get(ip) || []).filter((t) => now - t < 3600e3);
  fresh.set(ip, list);
  if (list.length >= RATE.newPerHour) return false;
  list.push(now);
  return true;
}
setInterval(() => { buckets.clear(); for (const [ip, l] of fresh) if (!l.some((t) => Date.now() - t < 3600e3)) fresh.delete(ip); }, 3600e3).unref();
// only Caddy (on this machine) can connect; it puts the player's address in X-Forwarded-For
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

// ---------------------------------------------------------------- http
function send(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body), ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [], tooLarge = () => Object.assign(new Error('too large'), { status: 413 });
    if (+req.headers['content-length'] > MAX_BODY) { req.resume(); return reject(tooLarge()); }
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= MAX_BODY) return parts.push(c);
      req.removeAllListeners('data'); // discard the rest; the reply goes out with Connection: close
      req.resume();
      reject(tooLarge());
    });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

async function putUser(name, req, ip) {
  let body;
  try { body = JSON.parse(await readBody(req)); } catch (e) { return e.status === 413 ? [413, { error: 'too_large' }, { connection: 'close' }] : [400, { error: 'invalid_body' }]; }
  if (!body || typeof body.progress !== 'object' || !body.progress) return [400, { error: 'invalid_body' }];
  const key = nameKey(name), mine = sanitize(body.progress);
  return locked(key, async () => {
    const now = Date.now(), rec = await read(key);
    if (!rec) {
      if (users >= MAX_USERS) return [503, { error: 'full' }];
      if (!allowNew(ip)) return [429, { error: 'too_many_new' }, { 'retry-after': '3600' }];
      await write(key, { name: cleanName(name), key, createdAt: now, updatedAt: now, progress: mine });
      users++;
      return [200, { name: cleanName(name), progress: mine, created: true, updatedAt: now }];
    }
    const progress = merge(rec.progress, mine);
    if (!sameProgress(progress, rec.progress)) { rec.progress = progress; rec.updatedAt = now; await write(key, rec); }
    return [200, { name: rec.name, progress, created: false, updatedAt: rec.updatedAt }];
  });
}

async function handle(req, res) {
  const p = new URL(req.url, 'http://local').pathname;
  if (STATIC && req.method === 'GET' && (p === '/' || p === '/index.html')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(await fs.readFile(path.join(STATIC, 'index.html')));
  }
  if (p === '/api/health') return send(res, 200, { ok: true });
  const m = /^\/api\/users\/([^/]+)$/.exec(p);
  if (!m) return send(res, 404, { error: 'not_found' });
  if (req.method !== 'GET' && req.method !== 'PUT') return send(res, 405, { error: 'method_not_allowed' }, { allow: 'GET, PUT' });
  const ip = clientIp(req);
  if (!allow(ip)) return send(res, 429, { error: 'rate_limited' }, { 'retry-after': '10' });
  let name;
  try { name = cleanName(decodeURIComponent(m[1])); } catch { name = ''; }
  const bad = nameError(name);
  if (bad) return send(res, 400, { error: 'invalid_name', message: bad });
  if (req.method === 'PUT') { const [status, obj, headers] = await putUser(name, req, ip); return send(res, status, obj, headers); }
  const rec = await read(nameKey(name));
  if (!rec) return send(res, 404, { error: 'not_found' });
  send(res, 200, { name: rec.name, progress: sanitize(rec.progress), updatedAt: rec.updatedAt });
}

await fs.mkdir(USERS, { recursive: true });
users = (await fs.readdir(USERS)).filter((f) => f.endsWith('.json')).length;
const server = http.createServer((req, res) => handle(req, res).catch((e) => {
  console.error('[api]', e);
  if (!res.headersSent) send(res, 500, { error: 'server_error' }); else res.destroy();
}));
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(PORT, HOST, () => console.log(`[api] ${HOST}:${server.address().port}, data in ${DATA}, ${users} players`));
// finish requests in flight, then exit (idle keep-alive connections from Caddy would otherwise hold it open)
const stop = () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
