// Cloud saves: the username is the whole account (no password). The game uploads its full progress to
// ./api/users/<name> after every change; the server merges it with its copy and sends the result back.
// Opened from file:// there is no server, and the game simply keeps its local save.
import { cleanName, nameKey, merge, sanitize, sameProgress } from './core/progress.js';
import { t } from './i18n.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function problem(r) {
  if (r.status === 429) return t('net.busy');
  if (r.status === 400 && r.data.message) return r.data.message;
  return t('net.error', { s: r.status });
}

export class Cloud {
  // enabled = false (portal builds): no server, the game keeps its local save only
  constructor(save, enabled = true) {
    this.save = save;
    this.base = enabled && /^https?:$/.test(location.protocol) ? new URL('api/', location.href).href : null;
    this.state = 'off'; // off (guest or no server) | saving | ok | offline
    this.pending = false; // local changes the server has not confirmed yet
    this.onState = null;
    this.onRemote = null; // progress from another device arrived
    save.onChange = () => this.schedule();
    addEventListener('online', () => this.pending && this.schedule(0));
    // the tab may be closed right after a level; keepalive lets the upload finish anyway
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.pending) this.push(true); });
  }
  get available() { return !!this.base; }
  set(state) { if (state !== this.state) { this.state = state; this.onState && this.onState(state); } }
  start() {
    if (!this.available || !this.save.user) return Promise.resolve(false);
    this.pending = true;
    return this.push();
  }

  async put(name, progress, keepalive = false) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(this.base + 'users/' + encodeURIComponent(cleanName(name)), {
        method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ progress }),
        cache: 'no-store', keepalive, signal: ctl.signal,
      });
      return { status: res.status, data: await res.json().catch(() => ({})) };
    } catch { throw new Error(t('net.offline')); } finally { clearTimeout(timer); }
  }

  // log in as `name`, registering it if nobody has used it yet. What this device has for that player
  // (and any guest progress) goes into the account. -> { created, name }
  async enter(name) {
    if (this.pending) await Promise.race([this.push(), sleep(3000)]); // the previous player first
    clearTimeout(this.timer);
    const key = nameKey(name);
    const guest = this.save.user ? null : this.save.d;
    const mine = merge(this.save.cached(key) || {}, guest || {});
    const r = await this.put(name, mine);
    if (r.status !== 200) throw new Error(problem(r));
    const p = merge(mine, r.data.progress);
    this.save.lastName = String(r.data.name || cleanName(name));
    this.save.use({ key, name: this.save.lastName }, p);
    if (guest) this.save.clearGuest();
    this.pending = !sameProgress(p, r.data.progress);
    this.set(this.pending ? 'saving' : 'ok');
    if (this.pending) this.schedule(0);
    return { created: !!r.data.created, name: this.save.lastName };
  }

  // back to guest. -> false if some progress could not be uploaded (it stays on this device for the next login)
  async logout() {
    if (this.pending) await Promise.race([this.push(), sleep(3000)]);
    const uploaded = !this.pending;
    clearTimeout(this.timer);
    this.pending = false;
    this.save.use(null);
    this.set('off');
    return uploaded;
  }

  schedule(delay = 1000) {
    if (!this.available || !this.save.user) return;
    this.pending = true;
    this.set('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), delay);
  }

  push(keepalive = false) {
    if (!this.available || !this.save.user) return Promise.resolve(false);
    if (this.busy) return this.busy;
    clearTimeout(this.timer);
    const user = this.save.user, sent = sanitize(this.save.d);
    this.busy = (async () => {
      try {
        const r = await this.put(user.name, sent, keepalive);
        if (r.status !== 200) throw Object.assign(new Error(problem(r)), { final: r.status === 400 });
        if (this.save.user !== user) return false; // switched player meanwhile
        const remote = sanitize(r.data.progress), mine = sanitize(this.save.d);
        const merged = merge(mine, remote);
        this.save.adopt(merged);
        this.pending = !sameProgress(merged, remote); // changed again while uploading
        this.set(this.pending ? 'saving' : 'ok');
        if (this.pending) this.schedule();
        if (!sameProgress(merged, mine) && this.onRemote) this.onRemote();
        return true;
      } catch (e) {
        if (this.save.user !== user) return false; // logged out or switched meanwhile: not this player's problem any more
        this.error = e.message;
        this.set('offline');
        if (!e.final) this.timer = setTimeout(() => this.push(), 20000);
        return false;
      } finally { this.busy = null; }
    })();
    return this.busy;
  }
}
