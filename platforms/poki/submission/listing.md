# Poki listing text

Answers for Poki's "Share your game" form (https://developers.poki.com/guide/share) and the game settings in
Poki for Developers. Everything Poki shows to players is in English.

## Share your game form

| Field | Answer |
|---|---|
| Full name / email | (yours) |
| Company / studio name | wenbo (no registered company) |
| Registered company? | No |
| Where is your team based? | China |
| Team size | 1 |
| Released games before on | This is our first game |
| Game title | Cloudhold |
| Engine | Custom JavaScript + three.js (WebGL), single HTML file, no external requests |
| Playable build | Test build: https://td.101.201.237.149.sslip.io/?lang=en (private demo on my own server, not a release). Later, upload `release/cloudhold-poki.zip` in Poki for Developers |
| Screenshots | `screenshot-1.png`, `screenshot-2.png`, `screenshot-3.png` |
| Already released elsewhere? | No. The link above is only a test build for sharing the game |

**Describe your game in a few sentences**

Cloudhold is a 3D tower defense where you are the builder. Run Tinker around a floating island and stand on a
build spot for three seconds to raise a tower; stand by it again to upgrade it. Grab the gold enemies drop,
repair towers that get blown up, and hold the castle through 10 hand-made levels with a boss in every level,
7 towers, over 50 enemy types, an item shop and three difficulties. Beating the last level plays a short story
ending, and a Christmas special level (its own enemies, boss, map, music and ending) can be played on its own.

**What makes it fun or different?**

Building is physical: instead of clicking menus you move a character, so every build and upgrade is a small
decision about where to be while the wave is coming. Standing on a spot builds its tower; stepping into one of
the circles beside it picks a different one. Each level brings its own enemies and boss, and Normal and Hard
add elite traits, tower-wrecking Bomb Imps and power-up chests.

**Why is it a good fit for Poki?**

It loads in about a second (under 1 MB), drops a first-time player straight into a short tutorial level,
plays the same with touch (drag anywhere to move) and keyboard, and works on phones, tablets and desktop.

## Game page settings

- **Title:** Cloudhold
- **Suggested categories:** Tower Defense, Strategy, 3D, Casual
- **Short description:** Run, build and defend: a 3D tower defense where you raise towers by standing on the spot.
- **Controls:**
  - Desktop: WASD / arrow keys (or hold and drag the mouse) to move · Enter / Space to start the wave · E buy in the shop · 1 2 3 use items · X demolish (press twice) · F speed · P / Esc pause · M mute · mouse wheel zoom
  - Mobile: drag anywhere on the screen to move · pinch to zoom · buttons at the top for wave, speed and pause

## AI disclosure (if asked)

The code was written with help from AI coding assistants. All graphics are generated in code at runtime
(three.js geometry and shaders), and all sound effects and music are synthesized in code. No AI-generated
images or audio ship with the game. The English text was translated from Chinese with AI help.
