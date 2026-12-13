// CrazyGames adapter: plugs the HTML5 SDK v3 into the game's platform hooks (same shape as src/platform.js).
// build.mjs --platform crazygames bundles this file in place of src/platform.js; head.html loads the SDK.
// The game stays playable when the SDK is missing, blocked, or still disabled (Basic Launch turns ads off).
// SDK reference: https://docs.crazygames.com/sdk/intro/
const sdk = () => (typeof window !== 'undefined' && window.CrazyGames ? window.CrazyGames.SDK : undefined);
let ready = false;
let booted = false;
let forceMute = false;

function call(name) {
  const g = sdk()?.game;
  if (!ready || !g || typeof g[name] !== 'function') return;
  try { g[name](); } catch (e) { console.warn('[crazygames]', name, e); }
}

// CrazyGames can mute the whole site. That switch wins over the in-game mute button.
function syncMute(settings) {
  forceMute = !!(settings && settings.muteAudio);
  const app = window.__app;
  if (!app) return;
  app.applyMute();
  if (app.ui) app.ui.muteState(app.soundOff());
}

// The game sits in a CrazyGames page. Arrow keys and Space are already kept from scrolling it
// (src/input.js); the mouse wheel zooms the camera, so stop it from scrolling the page too.
function keepPageStill() {
  window.addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element && e.target.closest('.panel'))) e.preventDefault();
  }, { passive: false });
  // iOS suspends AudioContext when the app is backgrounded; resume only works from a user gesture
  window.addEventListener('touchend', () => {
    const ctx = window.__app?.audio?.ctx;
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }, { passive: true });
}

export const platform = {
  name: 'crazygames',
  features: {
    cloud: false, // no external login; progress stays in localStorage until a Full Launch cloud save
    fullscreen: false, // CrazyGames provides fullscreen
    quickStart: false, // welcome menu first; the Christmas challenge is the highlighted way in
    debugParams: false,
    ads: true, // midgame between levels; Basic Launch answers with adsDisabled and the game continues
    adOnResume: false, // a pause menu is not a level break
    pauseOnHide: false, // CrazyGames already handles the tab losing focus
  },
  forcedMute() { return forceMute; },
  async init() {
    keepPageStill();
    const s = sdk();
    if (!s || typeof s.init !== 'function') return {};
    try { await s.init(); } catch (e) { console.warn('[crazygames] init', e); return {}; }
    // off CrazyGames (and off localhost) every SDK call throws; keep playing without it
    if (s.environment !== 'local' && s.environment !== 'crazygames') return {};
    ready = true;
    const game = s.game;
    if (game) {
      syncMute(game.settings);
      if (typeof game.addSettingsChangeListener === 'function') game.addSettingsChangeListener(syncMute);
      call(booted ? 'loadingStop' : 'loadingStart');
    }
    let lang, device;
    try {
      const info = s.user && s.user.systemInfo;
      lang = info && info.locale;
      device = info && info.device && info.device.type;
    } catch (e) { console.warn('[crazygames] systemInfo', e); }
    return { lang, device };
  },
  loadingFinished() {
    booted = true;
    call('loadingStop');
  },
  gameplayStart() { call('gameplayStart'); },
  gameplayStop() { call('gameplayStop'); },
  // CrazyGames decides whether an ad plays. onAd runs from adStarted only, never for a miss.
  async commercialBreak(onAd) {
    const s = sdk();
    if (!ready || !s?.ad || typeof s.ad.requestAd !== 'function') return;
    if (s.environment !== 'local' && s.environment !== 'crazygames') return;
    await new Promise((resolve) => {
      let settled = false;
      const done = () => { if (settled) return; settled = true; clearTimeout(timer); resolve(); };
      const timer = setTimeout(done, 15000);
      try {
        s.ad.requestAd('midgame', {
          adStarted: () => { clearTimeout(timer); try { onAd && onAd(); } catch (e) { console.warn('[crazygames] adStarted', e); } },
          adFinished: done,
          adError: done,
        });
      } catch (e) {
        console.warn('[crazygames] requestAd', e);
        done();
      }
    });
  },
};
