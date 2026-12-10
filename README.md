# Bloomkeepers Arcade

A solo woodland adventure with optional shared-screen co-op. Play as Ember to wake the roots, clear the blight, and free the guardian known as **The Hollowbloom**. A second player can join as Dew with another controller.

The arcade is a playable browser demo built with React, TypeScript, Vite, Three.js, and React Three Fiber. It contains Bloomkeepers plus four shorter one-controller games: Colorball, Asteroid Alley, Firefly Courier, and Crossed Wires. The computer runs every game. Optional Pico 2 W controllers send input through a local UDP → WebSocket bridge; they do not render or simulate the games. On the arcade menu, move the joystick up/down to choose and press Attack to enter. In the short games, Attack starts or retries and Defend returns to the arcade.

**Status:** Bloomkeepers is the main game and remains a complete vertical slice. The four arcade games now have playable first rounds, keyboard fallback, controller input, restart, and return to the arcade. Their rules and visuals are first-pass prototypes that still need playtesting and polish. Physical Pico firmware, controller calibration, real Wi-Fi testing, audio, and human difficulty tuning remain unfinished.

See the [complete project guide](docs/PROJECT_GUIDE.md) for the design, mechanics, architecture, asset pipeline, controller protocol, testing, limitations, and demo checklist.

The [arcade guide](docs/ARCADE_PLAN.md) describes the four additional games, their controls, and current scope.

For a Pico controller used with the arcade open on a Mac, follow the [Mac controller setup](docs/MAC_CONTROLLER.md).

## Start playing

Use Node.js 22.12+ and npm, plus a desktop browser with WebGL2 and hardware acceleration. The committed lockfile determines the installed dependency versions. Blender is only needed to rebuild art.

From this project directory:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) and choose a game from the arcade. For Bloomkeepers, wait for **Enter the grove** to become available. Choose **Boss practice** to skip directly to the guardian, or play the full sequence.

### Play from the Mac (Linux PC serves the game over Tailscale)

The Linux PC only serves the page; the game runs in the Mac's browser, so it plays the same at home or away. The Pico controller talks to a bridge on the Mac, not to the PC.

**Start (on the Linux PC, e.g. over SSH from the Mac):**

```sh
cd ~/Coding/bloomkeepers && npm run remote
```

It prints the URL, e.g. `http://<pc-tailscale-ip>:5173/?controller=mac`. It keeps running after you close SSH. `npm run remote:status` shows whether it is up; `npm run remote:stop` stops it. It binds only to the Tailscale address, so it is not exposed on the home network.

**On the Mac:**

1. Plug in the Pico (it starts sending on its own).
2. In a terminal, start the bridge and leave it open: `cd ~/bloomkeepers-controller/bridge && node server.mjs`
3. Open the URL from step 1. The header says `CONTROLLER NO INPUT` once the bridge is reached, and `CONTROLLER CONNECTED` once the Pico's input arrives.

Keyboard play works without the Pico or bridge; drop `?controller=mac` from the URL.

Any USB or Bluetooth gamepad also works without the bridge: stick or d-pad moves, A / Cross is blue, B / Circle is white, X / Square or Y / Triangle is green.

Sound effects are synthesised in the browser. Browsers keep audio silent until the first click or key press on the page, so press any key once if you are playing only with the Pico. **M** mutes; the menu footer has a sound toggle.

**Away from home (e.g. at school):** this works as long as the PC is on, awake, and on Tailscale, and the Mac is on Tailscale. SSH in with `ssh <user>@<pc-tailscale-ip>` and run `npm run remote` as above. The catch is the Pico: it must share a Wi-Fi network with the Mac, and it cannot join eduroam. Use an iPhone hotspot with **Maximize Compatibility** on, join both the Mac and the Pico to it, then rerun `~/bloomkeepers-controller/setup-mac.sh` so the Pico gets the hotspot's name/password and the Mac's new `HOST_IP` (the script asks for both). Run it again at home to switch back. If the PC sleeps or reboots, Tailscale or the server will be down: SSH in and `npm run remote` again.

The Mac-side setup (first time, or after changing Wi-Fi) is in [docs/MAC_CONTROLLER.md](docs/MAC_CONTROLLER.md).

**Powering the Pico:** it sends input over Wi-Fi, so it does not need to be plugged into the Mac. Any USB power works:

- A phone charger in the wall.
- A USB power bank, which makes the controller wireless. Some banks switch off when a device draws very little power; if the controller cuts out after a minute or two, try a different bank.
- Batteries built into the case: 1.8–5.5 V into the Pico's VSYS pin (physical pin 39), for example 3×AA or a LiPo with a charging board. This needs extra wiring and room in the case, so it is a later project.

It still needs the same Wi-Fi as the Mac and the Mac bridge running. Keep the stick centred for the first second after power-on while it calibrates. Plug it into the Mac only for setup (copying firmware/config, changing Wi-Fi with `setup-mac.sh`) or to watch live readings with `.venv/bin/mpremote resume repl` from `~/bloomkeepers-controller`.

If the Mac can SSH to the PC but cannot open port 5173 directly, run `ssh -N -L 5173:<pc-tailscale-ip>:5173 <user>@<pc-tailscale-ip>` in a spare Mac terminal and open `http://127.0.0.1:5173/?controller=mac` instead.

## Bloomkeepers controls

| Action | Ember — protector | Dew — mender |
| --- | --- | --- |
| Move | W / A / S / D | Arrow keys |
| Attack | F — staff strike | J — magic bolt |
| Defend | Hold G — block | Hold K — evade |
| Ability | H — nearby protection | L — nearby healing and revival |

Abilities recharge in five seconds. Movement follows the camera. Drag to orbit, scroll to zoom, use **Q/E** to rotate, and press **R** to reset. The Pause button stops play; losing browser focus also pauses and clears keyboard input.

The game starts with Ember alone. To bring in Dew, connect the controller bridge, choose **Add player 2**, and power a controller configured as player 2. Dew appears after valid packets arrive and leaves after two seconds without packets or when **Remove player 2** is chosen. The keyboard remains a fallback for Ember. Dew's held evade currently grants continuous immunity; a timed dodge is planned.

## The adventure

1. **Wake the roots:** hold Ember on the glowing circle for two seconds. With Dew present, occupy both circles together.
2. **Clear the blight:** defeat the two thornlings. Both keepers return to full health before the boss.
3. **Free the guardian:** every strike chips the guardian's health. Solo Ember uses H to open its shell for four seconds of double damage. With Dew present, stay close and activate both abilities within two seconds of each other. The guardian also briefly exposes itself after landing a leap, and cannot be hit while airborne.
4. **Read the attacks:** move out of slam circles, sidestep or block thornfire, and leave marked rootquake patches before they erupt. Ground eruptions bypass ordinary blocking.
5. **Restore the grove:** defeat the guardian, watch the restoration, and replay. In co-op, Dew can revive a nearby fallen Ember. The run ends when every active keeper falls.

## What is implemented in Bloomkeepers

- Shared third-person camera with orbit, zoom, separation framing, obstruction checks, and bounded impact shake.
- Original fox, rabbit, guardian, and forest assets, with editable Blender sources.
- Toon character lighting, cool woodland shadows, warm lanterns, wind-driven grass, water, pollen, and a real Cycles ground bake.
- Connected procedural legs, planted feet, spring body motion, animated attacks, blocking, healing, and protection.
- A moving guardian with leap slams, thornfire projectiles, and warned ground eruptions.
- Flinch interruption, floating damage and BLOCK text, portrait health bars, ability cooldowns, and rolling five-second DPS.
- Title, pause, loss, restoration, replay, and direct boss-practice screens.
- Validated input adapters and an optional local controller bridge.

## Optional controllers

Run the bridge on the game server. The browser may be on that computer or on a Mac that can reach its private address. In another terminal:

```sh
npm run bridge
```

The browser automatically tries the local bridge while the arcade or a game is open. The connection button inside a game can disconnect or reconnect it. Controllers send complete UTF-8 JSON states to the computer's LAN address on UDP port **41234**:

```json
{"player":1,"x":0.5,"y":-0.25,"attack":false,"defend":false,"ability":true}
```

Use `player: 2` for Dew. Axes range from -1 to 1; negative Y means screen-up. Send neutral/release states too. A suggested firmware rate is 30–60 packets per second. Each player's remote input becomes neutral after 250 ms without a valid update.

By default the bridge exposes WebSocket at `ws://127.0.0.1:8787`; `WS_HOST` changes its bind address for private remote access. It is a trusted-network prototype without authentication, sequence numbers, or internet multiplayer. Physical controllers have not been validated. Use the [Pico 2 W wiring and firmware guide](docs/CONTROLLER_WIRING.md) for controller bring-up, then consult the [protocol and bring-up guide](docs/PROJECT_GUIDE.md#controller-protocol-and-hardware-bring-up) for bridge details.

## Build and verify

```sh
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

The build writes `dist/`. For a local production-build preview:

```sh
npx vite preview --host 127.0.0.1
```

Use the URL printed in the terminal. There is no `npm run preview` script.

**Recorded verification, November 30, 2026:** production build, 36 simulation/input/bridge tests, and three browser tests passed. After the portrait redesign, the updated boss/HUD browser check also passed. This documentation was reconciled with the source on December 2, 2026; it does not represent a new runtime test run or a hardware performance measurement.

**Arcade verification, December 4, 2026:** production build and 43 unit tests passed. Five browser tests passed together; two more targeted browser tests passed for Bloomkeepers's controller-only start/exit and UDP controller menu selection. Browser screenshots were inspected for the arcade menu and all four new games. This verifies the browser paths, not physical controller behavior or final difficulty.

Browser tests cover scene loading, controls, effects, camera controls, replay, character rendering, portrait loading, and bottom HUD alignment. The relay test binds local UDP/WebSocket ports. SwiftShader browser tests run much more slowly than normal hardware rendering and are not an FPS benchmark. The production build reports a large-chunk warning for the renderer.

## Project map

| Location | Purpose |
| --- | --- |
| `src/game.ts`, `src/boss.ts` | Simulation, progression, combat, and boss behavior |
| `src/entry.tsx`, `src/arcade/` | Arcade launcher, four short games, 3D arenas, and arcade styling |
| `src/input.ts`, `bridge/server.mjs` | Keyboard/remote input and UDP relay |
| `src/World.tsx`, `src/Environment.tsx` | Scene, environment, vegetation, and atmosphere |
| `src/Characters.tsx`, `src/motion.ts` | Models, procedural gait, and action poses |
| `src/CameraRig.tsx` | Shared third-person camera |
| `src/Effects.tsx`, `src/BossEffects.tsx`, `src/CombatNumbers.tsx` | Combat graphics and feedback |
| `src/main.tsx`, `src/style.css` | Screens, HUD, and application lifecycle |
| `public/models/`, `public/portraits/` | Runtime assets |
| `assets/source/`, `tools/` | Editable Blender sources and asset-generation scripts |
| `tests/` | Simulation, input, bridge, motion, and browser checks |
| `docs/PROJECT_GUIDE.md` | Full design and technical handoff |

## Bloomkeepers scope and next work

This is one small arena, one cooperative puzzle, two thornlings, and one guardian encounter. It has no save system, online world synchronization, inventory, audio, or general rigid-body physics. Leg motion uses flat-ground inverse kinematics and spring response. The lighting bake covers the ground, not the entire scene.

Next priorities are a two-person playtest, a timed dodge, clear audio cues, one-controller then two-controller hardware bring-up, and rehearsal on the actual demo computer and network. Keep keyboard fallback available.

The geometry, portraits, and baked texture were made for this project. Reference-game assets and watermarked reference images are not runtime assets. No project-wide redistribution license is declared here; choose one explicitly before presenting the repository as licensed open source.
