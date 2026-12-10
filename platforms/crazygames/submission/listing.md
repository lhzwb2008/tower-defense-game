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

Don't click to build: run there! Stand still for 3 seconds and a tower bursts out of the ground. Stop goblin hordes and giant bosses across 10 floating islands.

**Description**

No menus, no clicking: in Cloudhold YOU are the builder. Sprint Tinker to a glowing spot, stand still for 3 seconds, and a tower bursts out of the ground, just in time for the goblin horde.

Grab the gold enemies drop, upgrade a tower by standing beside it, patch up towers the Bomb Imps blow apart, and pick the right tower for every road: Arrow, Cannon, Frost, Lightning, Ballista, Flame and Gold Mine.

- 10 floating islands, from sunny farms and snowy forests to lava and the Shadow Throne
- A boss in every level: Slime Queen, Frost Giant, Lava Lord, Hydra, the Shadow Dragon and more
- 50+ enemy types, elites with special powers, treasure chests, and a shop with meteors and freeze bombs
- 3 difficulties, star upgrades for Tinker, and a story ending
- Christmas special: win the presents back from Krampus

Can you hold the last island?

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
| `preview-landscape.mp4` | 1920×1080, about 17 seconds at real speed, no audio |
| `preview-portrait.mp4` | 1080×1620, about 17 seconds at real speed, no audio |

The covers are a staged in-engine scene (Tinker hammering on a build spot, goblins on the road, the Lava Lord
behind) with the title as the only text. The videos open on that exact frame, then cut through building a
tower, a meteor and freeze on a full wave, and the Shadow Dragon going down.

Regenerate them, with the Playgama and GamePix covers, using `npm run build && node tools/store-art.mjs`.

## Update notes (Submit new version)

New covers and preview videos. The first level gets to the action faster: no intro cards, and the first wave
comes on its own a few seconds in.

## Other portals

GamePix and Playgama use the same short description, description and controls.

## Notes for the form

- Not released on another web portal. A private demo may exist on the developer's own server; it is not a public release.
- No external accounts, no links out, no in-game purchases.
- English and Chinese. On CrazyGames the language follows the SDK locale and falls back to English.
- The code was written with help from AI coding assistants. Graphics and audio are generated in code. No AI-generated images or audio ship inside the game. The English text was translated from Chinese with AI help.
