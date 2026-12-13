// Poki adapter: plugs the Poki SDK into the game's platform hooks (same shape as src/platform.js).
// build.mjs --platform poki bundles this file in place of src/platform.js; head.html loads the SDK script.
// Poki requires the game to stay playable when an ad blocker removes the SDK, so every call is a no-op then.
// SDK reference: https://developers.poki.com/guide/sdk-html5
const sdk = () => (typeof window !== 'undefined' ? window.PokiSDK : undefined);
let ready = false;

function call(name) {
  const s = sdk();
  if (!ready || !s || typeof s[name] !== 'function') return;
  try { s[name](); } catch (e) { console.warn('[poki]', name, e); }
}

// The game sits inside a longer, scrollable Poki page. Arrow keys and Space are already kept from scrolling
// it (src/input.js); the mouse wheel zooms the camera, so stop it from scrolling the page too, except inside
// our own scrollable panels (level select, help).
function keepPageStill() {
  window.addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element && e.target.closest('.panel'))) e.preventDefault();
  }, { passive: false });
}

export const platform = {
  name: 'poki',
  features: {
    cloud: false, // Poki blocks external requests; progress stays in localStorage
    fullscreen: false, // the Poki page has its own fullscreen button
    quickStart: false, // welcome menu first; the Christmas challenge is the highlighted way in
    debugParams: false, // "remove all development tools" (?bot=, ?level=, ?view=models ...)
    ads: true,
  },
  async init() {
    keepPageStill();
    const s = sdk();
    if (!s) return {};
    // per Poki's sample: load the game whether init succeeds or not
    try { await s.init(); } catch (e) { console.warn('[poki] init', e); }
    ready = true;
    return {};
  },
  loadingFinished() { call('gameLoadingFinished'); },
  gameplayStart() { call('gameplayStart'); },
  gameplayStop() { call('gameplayStop'); },
  // Poki decides whether an ad actually plays; onAd runs right before one does (the game mutes then)
  async commercialBreak(onAd) {
    const s = sdk();
    if (!ready || !s || typeof s.commercialBreak !== 'function') return;
    try { await s.commercialBreak(() => onAd && onAd()); } catch (e) { console.warn('[poki] commercialBreak', e); }
  },
};
