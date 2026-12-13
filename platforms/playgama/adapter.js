// Playgama Bridge adapter. build.mjs --platform playgama swaps this in for src/platform.js.
// head.html loads the Bridge before the game. files/playgama-bridge-config.json is copied next to
// index.html, which is where Bridge fetches it. Progress goes through bridge.storage, not localStorage:
// init() reads the save keys and points the game's storage calls at that copy.
// SDK reference: https://wiki.playgama.com/playgama/bridge-sdk/api
const bridge = () => (typeof window !== 'undefined' ? window.bridge : undefined);
const SAVE_KEY = 'builders-stand.v1';
const DEVICE_KEY = 'cloudhold.device';

let ready = false;
let forceMute = false;
let held = false;
let adWait = null;
let mem = null;
let dirty = null;
let flushTimer = null;

function apply() {
  const app = window.__app;
  if (!app) return;
  app.applyMute();
  if (app.ui) app.ui.muteState(app.soundOff());
}

function ours(key) {
  return key === SAVE_KEY || key === DEVICE_KEY || (typeof key === 'string' && key.startsWith(SAVE_KEY + '@'));
}

function asStored(value) {
  if (value == null) return null;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function flush() {
  const b = bridge();
  clearTimeout(flushTimer);
  flushTimer = null;
  if (!mem || !dirty || !dirty.size || !b?.storage) return;
  const keys = [...dirty];
  dirty.clear();
  const setK = [];
  const setV = [];
  const del = [];
  for (const key of keys) {
    if (mem.has(key)) { setK.push(key); setV.push(mem.get(key)); } else del.push(key);
  }
  if (setK.length && typeof b.storage.set === 'function') {
    b.storage.set(setK, setV).catch((e) => console.warn('[playgama] storage.set', e));
  }
  if (del.length && typeof b.storage.delete === 'function') {
    b.storage.delete(del).catch((e) => console.warn('[playgama] storage.delete', e));
  }
}

function schedule(key) {
  dirty.add(key);
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 250);
}

// The game's save module calls localStorage. Those two keys are answered from the Bridge copy instead.
function installStorage() {
  mem = new Map();
  dirty = new Set();
  const proto = Storage.prototype;
  const orig = { getItem: proto.getItem, setItem: proto.setItem, removeItem: proto.removeItem };
  proto.getItem = function (key) {
    if (this === localStorage && ours(key)) return mem.has(key) ? mem.get(key) : null;
    return orig.getItem.call(this, key);
  };
  proto.setItem = function (key, value) {
    if (this === localStorage && ours(key)) { mem.set(String(key), String(value)); schedule(String(key)); return; }
    return orig.setItem.call(this, key, value);
  };
  proto.removeItem = function (key) {
    if (this === localStorage && ours(key)) { mem.delete(String(key)); schedule(String(key)); return; }
    return orig.removeItem.call(this, key);
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

function remember(key, value) {
  const stored = asStored(value);
  if (stored == null) mem.delete(key);
  else mem.set(key, stored);
}

async function loadStorage(b) {
  const keys = [SAVE_KEY, DEVICE_KEY];
  const data = await b.storage.get(keys);
  installStorage();
  const list = Array.isArray(data) ? data : [];
  keys.forEach((key, i) => remember(key, list[i]));
  let userKey = '';
  try { userKey = JSON.parse(mem.get(DEVICE_KEY) || 'null')?.user?.key || ''; } catch { userKey = ''; }
  if (userKey) {
    const account = SAVE_KEY + '@' + userKey;
    const extra = await b.storage.get([account]);
    remember(account, extra && extra[0]);
  }
}

function keepPageStill() {
  window.addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element && e.target.closest('.panel'))) e.preventDefault();
  }, { passive: false });
}

function onPause(isPaused) {
  const app = window.__app;
  if (isPaused) {
    if (!app || app.inBreak || !app.game || app.game.demo || app.paused) return;
    held = true;
    app.pause();
    return;
  }
  if (held && app && !app.inBreak) app.resume();
  held = false;
}

function onAudio(isEnabled) {
  forceMute = !isEnabled;
  apply();
}

export const platform = {
  name: 'playgama',
  features: {
    cloud: false,
    fullscreen: false,
    quickStart: false, // welcome menu first; the Christmas challenge is the highlighted way in
    debugParams: false,
    ads: true,
    adOnResume: false, // the Bridge decides the gap between ads; unpausing is not a level break
    pauseOnHide: false, // the Bridge sends PAUSE_STATE_CHANGED when the tab is hidden
  },
  forcedMute() { return forceMute; },
  async init() {
    keepPageStill();
    const b = bridge();
    if (!b || typeof b.initialize !== 'function') return {};
    try { await b.initialize(); } catch (e) { console.warn('[playgama] init', e); return {}; }
    ready = true;
    const events = b.EVENT_NAME || {};
    try {
      if (b.platform && events.AUDIO_STATE_CHANGED) b.platform.on(events.AUDIO_STATE_CHANGED, onAudio);
      if (b.platform && events.PAUSE_STATE_CHANGED) b.platform.on(events.PAUSE_STATE_CHANGED, onPause);
      if (b.advertisement && events.INTERSTITIAL_STATE_CHANGED) {
        b.advertisement.on(events.INTERSTITIAL_STATE_CHANGED, (state) => {
          if (!adWait) return;
          if (state === 'loading' || state === 'opened') adWait.started();
          if (state === 'opened') adWait.opened();
          if (state === 'closed' || state === 'failed') adWait.done();
        });
      }
    } catch (e) { console.warn('[playgama] events', e); }
    try { if (b.storage) await loadStorage(b); } catch (e) { console.warn('[playgama] storage', e); }
    try { if (b.platform && b.platform.isAudioEnabled === false) onAudio(false); } catch (e) { console.warn('[playgama] audio', e); }
    let lang;
    let device;
    try { lang = b.platform && b.platform.language; } catch { /* ignore */ }
    try {
      device = b.device && b.device.type;
      if (device === 'tv') device = 'desktop';
      if (device !== 'mobile' && device !== 'tablet' && device !== 'desktop') device = undefined;
    } catch { device = undefined; }
    return { lang, device };
  },
  loadingProgress(percent) {
    const b = bridge();
    if (!ready || !b || typeof b.setGameLoadingProgress !== 'function') return;
    try { b.setGameLoadingProgress(percent); } catch { /* ignore */ }
  },
  loadingFinished() {
    this.loadingProgress(100);
    // game_ready means the loading screen is gone and the player can interact
    setTimeout(() => {
      const b = bridge();
      if (!ready || !b?.platform || typeof b.platform.sendMessage !== 'function') return;
      try { b.platform.sendMessage('game_ready'); } catch (e) { console.warn('[playgama] game_ready', e); }
    }, 250);
  },
  gameplayStart() {},
  gameplayStop() {},
  async commercialBreak(onAd) {
    const b = bridge();
    if (!ready || !b?.advertisement || typeof b.advertisement.showInterstitial !== 'function') return;
    if (b.advertisement.isInterstitialSupported === false) return;
    await new Promise((resolve) => {
      let settled = false;
      let giveUp = null;
      let cap = null;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(giveUp);
        clearTimeout(cap);
        if (adWait && adWait.done === done) adWait = null;
        resolve();
      };
      adWait = {
        started() {
          clearTimeout(giveUp);
          if (!cap) cap = setTimeout(done, 60000);
        },
        opened() {
          clearTimeout(cap);
          cap = setTimeout(done, 60000);
          try { onAd && onAd(); } catch (e) { console.warn('[playgama] ad', e); }
        },
        done,
      };
      giveUp = setTimeout(done, 2500);
      try { b.advertisement.showInterstitial('level_completed'); } catch (e) { console.warn('[playgama] showInterstitial', e); done(); }
    });
  },
};
