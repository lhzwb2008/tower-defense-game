// GameDistribution adapter. build.mjs --platform gamedistribution swaps this in for src/platform.js.
// head.html sets GD_OPTIONS (the game id) and loads the SDK. The game stays playable when the SDK is
// missing or an ad blocker removes it.
// SDK reference: https://gamedistribution.com/developers/sdk/html5/
let forceMute = false;
let held = false; // we paused a running level because the SDK asked
let pending = null; // the commercialBreak waiting for SDK_GAME_START

function apply() {
  const app = window.__app;
  if (!app) return;
  app.applyMute();
  if (app.ui) app.ui.muteState(app.soundOff());
}

function finishAd() {
  const wait = pending;
  pending = null;
  if (wait) wait.done();
}

// The page that embeds the game can scroll. The wheel zooms the camera, so keep it from scrolling the page.
function keepPageStill() {
  window.addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element && e.target.closest('.panel'))) e.preventDefault();
  }, { passive: false });
}

window.__gdOnEvent = function onGdEvent(event) {
  const name = event && event.name;
  if (name === 'SDK_GAME_PAUSE') {
    forceMute = true;
    apply();
    if (pending) pending.sawPause();
    const app = window.__app;
    if (!app || app.inBreak || !app.game || app.game.demo || app.paused) return;
    held = true;
    app.pause();
    return;
  }
  if (name === 'SDK_GAME_START') {
    forceMute = false;
    apply();
    const app = window.__app;
    if (held && app && !app.inBreak) app.resume();
    held = false;
    finishAd();
  }
};

export const platform = {
  name: 'gamedistribution',
  features: {
    cloud: false,
    fullscreen: false, // the portal page has its own fullscreen
    quickStart: false, // the Play button is the user gesture their pre-roll has to run on
    debugParams: false,
    ads: true,
    adOnResume: false, // mid-rolls sit on Play / Next / Retry, not on unpausing
  },
  forcedMute() { return forceMute; },
  async init() {
    keepPageStill();
    return {};
  },
  loadingFinished() {},
  gameplayStart() {},
  gameplayStop() {},
  // showAd() is called synchronously from the click that started the break, which is what the SDK requires.
  // SDK_GAME_PAUSE mutes; SDK_GAME_START resumes. No pause event means no ad, and the game continues.
  async commercialBreak(onAd) {
    const g = typeof window !== 'undefined' ? window.gdsdk : undefined;
    if (!g || typeof g.showAd !== 'function') return;
    await new Promise((resolve) => {
      let settled = false;
      let giveUp = null;
      let cap = null;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(giveUp);
        clearTimeout(cap);
        if (pending && pending.done === done) pending = null;
        resolve();
      };
      pending = {
        sawPause() {
          clearTimeout(giveUp);
          clearTimeout(cap);
          cap = setTimeout(done, 60000);
          try { onAd && onAd(); } catch (e) { console.warn('[gamedistribution] ad', e); }
        },
        done,
      };
      giveUp = setTimeout(done, 2500);
      let result;
      try { result = g.showAd(); } catch (e) { console.warn('[gamedistribution] showAd', e); done(); return; }
      if (result && typeof result.then === 'function') result.catch(() => done());
    });
  },
};
