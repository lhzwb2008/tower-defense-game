# CrazyGames listing

Text for the Developer Portal. Everything players see is in English. The build to upload is
`platforms/crazygames/release/cloudhold-crazygames.zip` (a single `index.html` at the root of the zip).

## Game

| Field | Answer |
|---|---|
| Title | Cloudhold |
| Engine | HTML5 (custom JavaScript + three.js, one file, no external requests except the CrazyGames SDK) |
| Orientation | Landscape |
| Devices | Desktop, tablet and mobile |
| Categories | Tower Defense, Strategy |

**Short description**

Run, build and defend. Raise towers by standing on the spot.

**Description**

Cloudhold is a 3D tower defense where you are the builder. Run Tinker around a floating island and stand on a build spot for three seconds to raise a tower; stand by it again to upgrade it. Grab the gold enemies drop, repair towers that get blown up, and hold the castle through 10 hand-made levels with a boss in every level, 7 towers, over 50 enemy types, an item shop and three difficulties. Beating the last level plays a short story ending, and a Christmas special level can be played on its own.

Building is physical: instead of clicking menus you move a character, so every build and upgrade is a small decision about where to be while the wave is coming. Standing on a spot builds its tower; stepping into one of the circles beside it picks a different one.

**Controls**

Desktop: WASD or arrow keys to move, or hold and drag the mouse. Enter or Space starts the wave. E buys in the shop, 1 2 3 use items, X demolishes (press twice), F changes speed, P or Esc pauses, M mutes, and the mouse wheel zooms.

Mobile: drag anywhere to move, pinch to zoom. Buttons along the top start the wave, change speed and pause.

**How to play**

Stand still on a glowing spot for three seconds to build. Start the wave when your towers are up, pick up the coins, and keep the castle alive. Each level has its own enemies and a boss.

## Covers and video

CrazyGames asks for three covers and two silent preview videos:

| File | Size |
|---|---|
| `cover-landscape.png` | 1920×1080 |
| `cover-portrait.png` | 800×1200 |
| `cover-square.png` | 800×800 |
| `preview-landscape.mp4` | 1920×1080, about 15 seconds, no audio |
| `preview-portrait.mp4` | 1080×1620, about 15 seconds, no audio |

Regenerate them with `npm run build && node tools/crazygames-assets.mjs`.

## Notes for the form

- Not released on another web portal. A private demo may exist on the developer's own server; it is not a public release.
- No external accounts, no links out, no in-game purchases.
- English and Chinese. On CrazyGames the language follows the SDK locale and falls back to English.
- The code was written with help from AI coding assistants. Graphics and audio are generated in code. No AI-generated images or audio ship inside the game. The English text was translated from Chinese with AI help.
