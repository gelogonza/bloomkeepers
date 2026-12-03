# Bloomkeepers — The Sleeping Grove

A two-player, shared-screen woodland adventure about restoring a forgotten grove. Ember protects; Dew heals. Together they wake the roots, clear the blight, and free the guardian known as **The Hollowbloom**.

Bloomkeepers is a playable browser demo built with React, TypeScript, Vite, Three.js, and React Three Fiber. The game runs on a computer. Optional Pico 2 W controllers send input through a local UDP → WebSocket bridge; they do not render or simulate the game.

**Status:** working software vertical slice. Keyboard co-op, the complete encounter, original models, baked ground lighting, procedural animation, and controller-bridge software are implemented. Physical Pico firmware, controller calibration, real Wi-Fi testing, audio, and human difficulty tuning remain unfinished.

See the [complete project guide](docs/PROJECT_GUIDE.md) for the design, mechanics, architecture, asset pipeline, controller protocol, testing, limitations, and demo checklist.

## Start playing

Use Node.js 22.12+ and npm, plus a desktop browser with WebGL2 and hardware acceleration. The committed lockfile determines the installed dependency versions. Blender is only needed to rebuild art.

From this project directory:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Wait for **Enter the grove** to become available. Choose **Boss practice** to skip directly to the guardian, or play the full sequence.

## Controls

| Action | Ember — protector | Dew — mender |
| --- | --- | --- |
| Move | W / A / S / D | Arrow keys |
| Attack | F — staff strike | J — magic bolt |
| Defend | Hold G — block | Hold K — evade |
| Ability | H — nearby protection | L — nearby healing and revival |

Abilities recharge in five seconds. Movement follows the camera. Drag to orbit, scroll to zoom, use **Q/E** to rotate, and press **R** to reset. The Pause button stops play; losing browser focus also pauses and clears keyboard input.

Two people share one keyboard and screen. Keyboard rollover varies: if simultaneous inputs disappear, try a different keyboard. Dew's held evade currently grants continuous immunity; a timed dodge is planned.

## The adventure

1. **Wake the roots:** occupy the two glowing circles together for two seconds.
2. **Clear the blight:** defeat the two thornlings. Both keepers return to full health before the boss.
3. **Free the guardian:** stay close and activate H + L within two seconds of each other to open a four-second attack window. The guardian also briefly exposes itself after landing a leap.
4. **Read the attacks:** move out of slam circles, sidestep or block thornfire, and leave marked rootquake patches before they erupt. Ground eruptions bypass ordinary blocking.
5. **Restore the grove:** defeat the guardian, watch the restoration, and replay. Dew can revive a nearby fallen Ember; if both keepers fall, the run ends.

## What is implemented

- Shared third-person camera with orbit, zoom, separation framing, obstruction checks, and bounded impact shake.
- Original fox, rabbit, guardian, and forest assets, with editable Blender sources.
- Toon character lighting, cool woodland shadows, warm lanterns, wind-driven grass, water, pollen, and a real Cycles ground bake.
- Connected procedural legs, planted feet, spring body motion, animated attacks, blocking, healing, and protection.
- A moving guardian with leap slams, thornfire projectiles, and warned ground eruptions.
- Flinch interruption, floating damage and BLOCK text, portrait health bars, ability cooldowns, and rolling five-second DPS.
- Title, pause, loss, restoration, replay, and direct boss-practice screens.
- Validated input adapters and an optional local controller bridge.

## Optional controllers

Keep the game browser and bridge on the same computer. In another terminal:

```sh
npm run bridge
```

Click **Connect controllers** in the game. Controllers send complete UTF-8 JSON states to the computer's LAN address on UDP port **41234**:

```json
{"player":1,"x":0.5,"y":-0.25,"attack":false,"defend":false,"ability":true}
```

Use `player: 2` for Dew. Axes range from -1 to 1; negative Y means screen-up. Send neutral/release states too. A suggested firmware rate is 30–60 packets per second. Each player's remote input becomes neutral after 250 ms without a valid update.

The bridge exposes WebSocket at `ws://127.0.0.1:8787`. It is a trusted-LAN prototype without authentication, sequence numbers, or internet multiplayer. Physical controllers have not been validated. Use the [Pico 2 W wiring and firmware guide](docs/CONTROLLER_WIRING.md) to build two controllers, then consult the [protocol and bring-up guide](docs/PROJECT_GUIDE.md#controller-protocol-and-hardware-bring-up) for bridge details.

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

Browser tests cover scene loading, controls, effects, camera controls, replay, character rendering, portrait loading, and bottom HUD alignment. The relay test binds local UDP/WebSocket ports. SwiftShader browser tests run much more slowly than normal hardware rendering and are not an FPS benchmark. The production build reports a large-chunk warning for the renderer.

## Project map

| Location | Purpose |
| --- | --- |
| `src/game.ts`, `src/boss.ts` | Simulation, progression, combat, and boss behavior |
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

## Scope and next work

This is one small arena, one cooperative puzzle, two thornlings, and one guardian encounter. It has no save system, online world synchronization, inventory, audio, or general rigid-body physics. Leg motion uses flat-ground inverse kinematics and spring response. The lighting bake covers the ground, not the entire scene.

Next priorities are a two-person playtest, a timed dodge, clear audio cues, one-controller then two-controller hardware bring-up, and rehearsal on the actual demo computer and network. Keep keyboard fallback available.

The geometry, portraits, and baked texture were made for this project. Reference-game assets and watermarked reference images are not runtime assets. No project-wide redistribution license is declared here; choose one explicitly before presenting the repository as licensed open source.
