# CrazyGames listing

Text for the Developer Portal. Everything players see is in English. The build to upload is
`platforms/crazygames/release/cloudhold-crazygames.zip` (a single `index.html` at the root of the zip).

## Game

| Field | Answer |
|---|---|
| Title | Cloudhold |
| Engine | HTML5 (custom JavaScript + three.js, one file, no external requests except the CrazyGames SDK) |
| Orientation | Portrait and landscape |
| Devices | Desktop, tablet and mobile |
| Categories | Tower Defense, Strategy |

**Short description**

Tap to build, save after each story wave and face a new island boss in Daily Defense.

**Description**

Help Tinker protect a castle on ten floating islands. Tap a glowing pad and watch him run over and raise a tower, or steer him yourself. Leap from one defense to the next, scoop up gold and repair towers before the next wave.

Each cleared story wave gives you a checkpoint on this device. Spend stars on Builder Perks, choose new tower types as you explore, and stock up on meteors and freeze bombs. In December, defend the snowy village against Krampus or visit his Christmas workshop.

Try Daily Defense for a shorter fight. A different boss guards the island each day. Survive three waves with a fixed loadout to earn perk stars and extra starting gold for new story runs that day. Your seven winning days can be spread out.

**Controls**

On mobile, tap the gold arrow or the build card for your first tower. The first wave follows automatically. Tap a glowing pad to build. Select a tower to upgrade or repair it. You can also walk to a pad and stand still for three seconds.

Desktop
Move with WASD, the arrow keys or a mouse drag. Enter or Space starts a wave. E buys an item and 1, 2 and 3 use items. Press X twice to demolish a tower. F changes speed, P or Esc pauses and M mutes. Zoom with the mouse wheel.

Mobile
Drag to move, pinch to zoom and use the buttons at the top to call waves, change speed or pause.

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

Cloudhold 1.2.0 — First-time mobile players can tap the gold arrow or the build card to send Tinker straight to the first tower. The first build finishes sooner and wave one follows automatically. Returning players keep their checkpoints, perks and Daily Defense progress. Startup now draws only the portraits needed on screen.

Cloudhold 1.1.0 adds tap-to-build navigation and a shorter first tutorial, local checkpoints at cleared story waves, a three-wave Daily Defense with rotating bosses and permanent perk rewards, and compact portrait and landscape layouts. No interstitial before the first play of a session. Existing saves remain compatible.

## Other portals

Playgama uses the same description and controls. GamePix uses the shorter versions below.

**GamePix description**

Guide Tinker between towers on ten floating islands. Tap a pad to run over and build, collect gold, then hurry back to repair the defenses. The story saves on this device after each wave you survive. In Daily Defense you get three waves, a fixed loadout and a different boss each day. Earn stars for Builder Perks and extra starting gold for today's new story runs. In December, you can also take on Krampus in his snowy workshop.

**GamePix controls**

Desktop
Click a spot to build or a tower to upgrade. Move with WASD, arrow keys or a mouse drag. Enter or Space calls a wave. E buys items, 1–3 use them and X twice demolishes a tower. F changes speed, P pauses and M mutes.

Mobile
Tap the gold arrow or a glowing pad. Drag to steer and pinch to zoom. Use the top buttons to call a wave, speed up or pause.

Tip
Stand still for three seconds to build. Pick up the gold enemies drop and spend it before the next wave.

## Notes for the form

- Also live on Playgama and GamePix, under the same title. No other public release. A private demo may exist on the developer's own server.
- No external accounts, no links out, no in-game purchases.
- English and Chinese. On CrazyGames the language follows the SDK locale and falls back to English.
- The code was written with help from AI coding assistants. Graphics and audio are generated in code. No AI-generated images or audio ship inside the game. The December store covers are AI-generated key art of the in-game characters. The English text was translated from Chinese with AI help.
