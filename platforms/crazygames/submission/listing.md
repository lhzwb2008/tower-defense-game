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

Krampus stole Christmas. Stand still for 3 seconds and a tower bursts out of the snow. Win the presents back.

**Description**

Krampus stole every Christmas present, and tonight it is already snowing.

In Cloudhold you don't click to build. You are the builder. Run Tinker to a glowing spot, stand still for 3 seconds, and a tower bursts out of the ground.

All December, a new game starts on a snowy Christmas night. Gingerbread men and elves rush the castle, Krampus himself is the boss, and clearing the night opens the Christmas challenge: storm the workshop and win the presents back.

Then ten floating islands, one new idea each level. Every tower type, then choosing your own tower, then a shop of meteors and freeze bombs. A boss in every level, 50 enemy types, elites, treasure chests, three difficulties and a story ending.

Arrow, Cannon, Frost, Lightning, Ballista and Flame, plus a Gold Mine. Pick up the gold, upgrade a tower by standing beside it, and hold the castle.

Can you get the presents back?

**Controls**

Desktop: WASD or arrow keys to move, or hold and drag the mouse. Enter or Space starts the wave. E buys in the shop, 1 2 3 use items, X demolishes (press twice), F changes speed, P or Esc pauses, M mutes, and the mouse wheel zooms.

Mobile: drag anywhere to move, pinch to zoom. Buttons along the top start the wave, change speed and pause.

**How to play**

In December you start on a snowy Christmas night. Stand still on a glowing spot for three seconds to build, stop the gingerbread men, and beat Krampus. Clearing that night opens the Christmas challenge. After it, each island adds one new idea: more towers, then choosing your tower, then the item shop.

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

**Christmas covers (December).** `submission/xmas/` here and in the Playgama and GamePix folders holds the
Christmas set: Tinker swinging his hammer as an arrow tower bursts out of the snow, Krampus looming behind
with the stolen presents, gingerbread men and elves around. The three CrazyGames sizes keep the title out of
the top-left label area. This is generated key art (not an in-engine render); everything in it is in the game,
and in December the first level a new player gets is that snowy Christmas night, with Krampus as its boss and
the Christmas challenge offered as soon as it is cleared. Swap back to the covers above after the holidays.

## Update notes (Submit new version)

Christmas update. In December the first level is a snowy Christmas night (gingerbread men, elves, Krampus as
the boss), and clearing it opens the Christmas challenge straight away; the Christmas challenge builds each
spot's own tower. New players start on Normal. One new thing per level: every tower type in level 2, choosing
your tower from level 3 and the item shop from level 4, each with a short guide the first time.

## Other portals

Playgama uses the same description and how-to-play. GamePix caps both at 500 characters, so its release uses the shorter versions: the description ends at the ten islands, three difficulties and the story ending (469 characters), and the instructions lead with desktop and mobile controls, then the December Christmas night (474 characters).

## Notes for the form

- Also live on Playgama and GamePix, under the same title. No other public release. A private demo may exist on the developer's own server.
- No external accounts, no links out, no in-game purchases.
- English and Chinese. On CrazyGames the language follows the SDK locale and falls back to English.
- The code was written with help from AI coding assistants. Graphics and audio are generated in code. No AI-generated images or audio ship inside the game. The December store covers are AI-generated key art of the in-game characters. The English text was translated from Chinese with AI help.
