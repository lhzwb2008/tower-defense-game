// Playgama Bridge adapter. build.mjs --platform playgama swaps this in for src/platform.js.
// head.html loads the Bridge before the game. files/playgama-bridge-config.json is copied next to
// index.html. The bundled storage binding is isolated from the SDK's own back end.
// SDK reference: https://wiki.playgama.com/playgama/bridge-sdk/api/storage
import { loadStorage } from './storage.js';
const bridge = () => (typeof window !== 'undefined' ? window.bridge : undefined);

let ready = false;
let forceMute = false;
let held = false;
let adWait = null;

function apply() {
  const app = window.__app;
  if (!app) return;
  app.applyMute();
  if (app.ui) app.ui.muteState(app.soundOff());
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
