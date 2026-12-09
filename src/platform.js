// Platform hooks for the plain web build (the self-hosted site). Portal builds replace this module with
// platforms/<name>/adapter.js at build time (build.mjs --platform <name>); an adapter exports the same shape.
//
//   features.cloud       username cloud saves (needs our own server, so portals turn it off)
//   features.fullscreen  in-game fullscreen buttons (portals provide their own)
//   features.quickStart  a first-time player goes straight into level 1 instead of the menu
//   features.debugParams URL switches such as ?level=, ?bot=, ?view=models (developer tools)
//   features.ads         commercialBreak() may show an ad (main.js then waits for it before play resumes)
//   features.adOnResume  an ad break when leaving the pause menu (default on; CrazyGames only ads between levels)
//   features.pauseOnHide pause and report gameplayStop when the tab is hidden (CrazyGames handles focus itself)
//   init()               before boot; may return { lang, device } (device: "desktop" | "mobile" | "tablet")
//   loadingFinished()    the menu or first level is on screen
//   gameplayStart/Stop() the player is (not) actively playing; main.js never repeats the same call twice
//   commercialBreak(onAd) a natural break before returning to play; resolves when the game may continue.
//                        onAd() runs right before an ad shows (main.js mutes and freezes input then)
//   forcedMute()         the portal's mute switch; it wins over the in-game mute button
export const platform = {
  name: 'web',
  features: { cloud: true, fullscreen: true, quickStart: false, debugParams: true, ads: false },
  async init() { return {}; },
  loadingFinished() {},
  gameplayStart() {},
  gameplayStop() {},
  async commercialBreak() {},
  forcedMute() { return false; },
};
