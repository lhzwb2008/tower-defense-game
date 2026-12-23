// esbuild injects this binding only into the Playgama game bundle. Bridge's
// own script must keep the browser Storage methods intact: on some targets
// it implements its back end with those same keys.
const SAVE_KEY = 'builders-stand.v1';
const DEVICE_KEY = 'cloudhold.device';
const memory = new Map(), dirty = new Set();
let storage, writing = false, sessionOnly = false, retry, failures = 0;

function remember(key, value) {
  if (value != null) memory.set(key, typeof value === 'string' ? value : JSON.stringify(value));
}

export async function loadStorage(b) {
  const keys = [SAVE_KEY, DEVICE_KEY];
  const data = await b.storage.get(keys);
  if (!Array.isArray(data)) throw Error('Unexpected Bridge storage response');
  if (sessionOnly) return;
  keys.forEach((key, i) => remember(key, data[i]));
  let userKey;
  try { userKey = JSON.parse(memory.get(DEVICE_KEY) || 'null')?.user?.key; } catch { /* damaged settings */ }
  if (typeof userKey === 'string' && userKey) {
    const key = SAVE_KEY + '@' + userKey;
    const values = await b.storage.get([key]);
    if (sessionOnly) return;
    if (!Array.isArray(values)) throw Error('Unexpected Bridge account response');
    remember(key, values[0]);
  }
  storage = b.storage;
  window.addEventListener('pagehide', flush);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

function report(ok) {
  const save = window.__app?.save;
  if (save) save.stored = ok;
}

// Serialize writes. When an older save fails, retry the latest state, never
// overwrite a newer checkpoint with a delayed response.
async function flush() {
  if (!storage || writing || !dirty.size) return;
  writing = true;
  clearTimeout(retry);
  const keys = [...dirty];
  dirty.clear();
  try {
    await storage.set(keys, keys.map(k => memory.get(k)));
    failures = 0;
    if (!dirty.size) report(true);
  } catch (e) {
    keys.forEach(k => dirty.add(k));
    report(false);
    console.warn('[playgama] storage.set', e);
    if (++failures <= 3) retry = setTimeout(flush, 400 * 2 ** (failures - 1));
    return;
  } finally {
    writing = false;
  }
  if (dirty.size) queueMicrotask(flush);
}

export const localStorage = {
  getItem(key) {
    // If the boot timeout won, don't let a late SDK response mix an older
    // cloud save with the new, already running guest session.
    if (!storage) sessionOnly = true;
    return memory.get(key) ?? null;
  },
  setItem(key, value) {
    memory.set(key, String(value));
    if (!storage) {
      sessionOnly = true;
      throw Error('Bridge storage unavailable');
    }
    const first = !dirty.size;
    dirty.add(key);
    if (first || failures > 0) queueMicrotask(flush);
  },
};
