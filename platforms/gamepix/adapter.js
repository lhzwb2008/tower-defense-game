// GamePix adapter. build.mjs --platform gamepix swaps this in for src/platform.js.
// head.html turns on the manual lifecycle and loads the SDK before the game reads localStorage,
// which is how GamePix syncs saves. The game stays playable when the SDK is missing.
// SDK reference: https://partners.gamepix.com/sdk/doc/javascript
const sdk = () => (typeof window !== 'undefined' ? window.GamePix : undefined);
// Pause and audio commands are independent. Neither should change the saved preference.
let playerPaused = false;
let playerMuted = false;
let held = false;
let adOn = null;
let ready = false;
let started = false;
let pendingStart = false;

function apply() {
  const app = window.__app;
  if (!app) return;
  app.applyMute();
  if (app.ui) app.ui.muteState(app.soundOff());
}

function setPlayerMuted(value) {
  // The v3 player can call both the public listener and the legacy alias.
  if (playerMuted === value) return;
  playerMuted = value;
  apply();
}
const onSoundOff = () => setPlayerMuted(true);
const onSoundOn = () => setPlayerMuted(false);

function onPause() {
  playerPaused = true;
  apply();
  try { adOn && adOn(); } catch (e) { console.warn('[gamepix] pause', e); }
  const app = window.__app;
  if (!app || app.inBreak || !app.game || app.game.demo || app.paused) return;
  app.pause();
  held = !!app.paused;
}

function onResume() {
  playerPaused = false;
  apply();
  const app = window.__app;
  if (held && app && !app.inBreak) app.resume();
  held = false;
}

// GamePix counts one start per session. If input beats the Player acknowledgement,
// remember it without blocking rendering, controls or the local save.
function reportStart() {
  const g = sdk();
  if (!ready || started || !pendingStart || typeof g?.lifecycle?.gameStart !== 'function') return;
  try {
    g.lifecycle.gameStart();
    started = true;
  } catch (e) { console.warn('[gamepix] gameStart', e); }
}

function keepPageStill() {
  window.addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element && e.target.closest('.panel'))) e.preventDefault();
  }, { passive: false });
}

export const platform = {
  name: 'gamepix',
  features: {
    cloud: false, // progress stays in localStorage; the SDK syncs it with the GamePix player
    fullscreen: false,
    quickStart: false, // main menu with story progress and Daily Defense
    debugParams: false,
    ads: true,
    adOnResume: false,
  },
  forcedMute() { return playerPaused || playerMuted; },
  async init() {
    keepPageStill();
    const g = sdk();
    if (!g) return {};
    try {
      if (g.events && typeof g.events.on === 'function') {
        g.events.on('pause', onPause);
        g.events.on('resume', onResume);
        g.events.on('soundOff', onSoundOff);
        g.events.on('soundOn', onSoundOn);
      }
      // Older GamePix players still check these slots before dispatching sound.
      g.soundOff = onSoundOff;
      g.soundOn = onSoundOn;
    } catch (e) { console.warn('[gamepix] events', e); }
    let lang;
    try { lang = typeof g.lang === 'function' ? g.lang() : undefined; } catch (e) { console.warn('[gamepix] lang', e); }
    try { g.lifecycle && g.lifecycle.loading(0); } catch { /* progress is optional */ }
    return { lang };
  },
  loadingProgress(percent) {
    const g = sdk();
    if (!g?.lifecycle || typeof g.lifecycle.loading !== 'function') return;
    try { g.lifecycle.loading(percent); } catch { /* ignore */ }
  },
  async loadingFinished() {
    const g = sdk();
    if (!g?.lifecycle) return;
    // The last boot step in src/main.js has already reported 100%.
    try {
      await g.lifecycle.loaded();
      ready = true;
      reportStart();
    } catch (e) { console.warn('[gamepix] loaded', e); }
  },
  // gameStart is once per session, the first time someone is actually playing
  gameplayStart() {
    pendingStart = true;
    reportStart();
  },
  gameplayStop() {},
  // The SDK pauses (and then resumes) around the ad. onAd runs from that pause, only when an ad starts.
  async commercialBreak(onAd) {
    const g = sdk();
    if (!ready || !g?.ads || typeof g.ads.interstitial !== 'function') return;
    adOn = onAd;
    try { await g.ads.interstitial(); } catch (e) { console.warn('[gamepix] interstitial', e); } finally { adOn = null; }
  },
};
