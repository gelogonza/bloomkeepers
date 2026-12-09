# Arcade games

Bloomkeepers is the main game. The arcade now launches four short, self-contained first-pass games that work with one Pico 2 W controller or the keyboard. A second controller is optional for Bloomkeepers only; Dew stays absent until the player explicitly chooses to add player 2 and that controller connects.

## Playable lineup

| Game | One-controller loop | Joystick | Required button action | End condition |
| --- | --- | --- | --- | --- |
| Bloomkeepers | Restore the grove through the root puzzle, combat, and guardian | Move Ember | Attack, block, protect | Guardian defeated or Ember falls |
| Gridiron Grove | Top-down football: quarterback four drives against the Thornbacks, whose drives are simulated | Full stick | Hold blue to aim, release to throw; blue after the catch bursts; green kicks a field goal (in range) | Four drives played and the score is not tied (ties go to extra drives) |
| Seed Volley | Paddle duel against the grove spirit, first to 5 | Up/down only | Smash (timed press before the seed arrives) | Either side reaches 5 |
| Lantern Run | Steer a lantern for 60 s, chain fireflies, avoid thorns | Up/down only | Pulse clears thorns ahead (2.5 s cooldown) | Timer ends or three thorn hits |
| Colorball | Hit moving targets with paint and maintain a combo | Move in an arena | Fire paint | Timer ends; show score and best combo |
| Asteroid Alley | Pilot through asteroids, shoot hazards, and score | Steer ship | Shoot | Ship destroyed or round timer ends; show high score |
| Firefly Courier | Collect fireflies and carry them to a delivery point as routes change | Move through maze | Pick up or deliver | Timer ends; show deliveries |
| Crossed Wires | Solve a short two-character spatial puzzle alone | Move selected character | Switch selected character; interact when needed | Both characters reach their goals |

The four additional game descriptions are Angelo's direction. The current rounds use 45 seconds for Colorball, 55 for Asteroid Alley, and 60 for Firefly Courier. Crossed Wires has no timer. The primary action is attack / F in each game; other buttons are not required. Score bests are saved in browser local storage for the timed games. These values and level layouts need human playtesting.

## Up/down-only games (added 2026-12-04)

Seed Volley and Lantern Run were added while the demo controller's stick only reported up/down (left/right was fixed on 2026-12-07). They use one axis plus blue/Attack; white/Defend exits like every short game. They read whichever axis is moving (`axisOf` in `src/arcade/OneAxisGames.tsx`), so they work with the stick mounted either way and with a fully working stick. Both draw on a 2D canvas. Difficulty values (spirit speed, thorn rate) need playtesting with the real controller.

The arcade menu is now a single vertical list (so stick down always moves down) beside a large preview panel with the game's controls by button colour and a chip saying whether it needs up/down only or the full stick. The old gradient cards and landing-page headline were removed.

The menu is styled as a retro arcade (Bungee and Press Start 2P fonts, bundled via @fontsource, OFL). Its centrepiece is a 3D arcade cabinet modelled in Blender by `tools/build_arcade_cabinet.py` (`blender -b -P tools/build_arcade_cabinet.py` rebuilds `public/models/arcade-cabinet.glb` and `assets/source/arcade-cabinet.blend`). In the browser (`src/arcade/Cabinet3D.tsx`) the mesh named `Screen` plays the selected game's animated pixel-art preview (`src/arcade/thumbnails.ts`) and `Marquee` shows its name.

## Arcade structure

The home screen presents Bloomkeepers first and provides a return path from every game. The joystick moves through the game cards; attack selects. Each game automatically tries the local controller bridge when opened, so the Pico can navigate, start, play, retry, and exit without clicking. Each game owns its state, rules, HUD, restart, and cleanup. A fresh WebSocket connection opens when switching games. Bloomkeepers's boss phases remain separate from the four shorter rounds.

Colorball, Asteroid Alley, and Firefly Courier use Three.js arenas. Crossed Wires uses a top-down grid. Asteroid Alley's ship geometry copies the five shape polygons from the portfolio 404 game's logo, and the receding arena grid draws on that 404's perspective-plane treatment. The portfolio source was read, not edited.

Next work: playtest each round with the actual Pico controller, tune difficulty, improve sound and feedback, and avoid reconnecting the WebSocket between games. The 404 game has dodge-only invaders; Asteroid Alley adds shooting and rock hazards rather than copying its full gameplay code.

## Demo checks

- Every game is completable with one controller and has keyboard fallback.
- A disconnected controller returns to neutral input; a round can be restarted.
- Bloomkeepers never renders Dew until **Add player 2** is chosen and player-2 packets arrive.
- Switching games resets the previous game's timers, input, audio, and animation loops.
- The home screen accurately distinguishes playable games from future ideas.
