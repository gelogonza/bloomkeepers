# Bloomkeepers: Complete Project Guide

**The Sleeping Grove · Software vertical slice · Documentation updated December 2, 2026**

This document explains what Bloomkeepers currently does, how its systems fit together, how to run and extend it, and what still needs to happen before a hardware demonstration. It is written for a teammate, instructor, or future maintainer arriving without the development chat.

Implementation details below were checked against the current source. Test results are dated historical results, not new performance or user-research claims. Values are prototype tuning choices, not promises of final balance. The code remains the source of truth when a mechanic changes.

## Contents

- [Project purpose and scope](#project-purpose-and-scope)
- [Story and cooperative roles](#story-and-cooperative-roles)
- [Setup and everyday development](#setup-and-everyday-development)
- [Player controls and screens](#player-controls-and-screens)
- [Progression and encounter rules](#progression-and-encounter-rules)
- [Combat, flinch, and damage feedback](#combat-flinch-and-damage-feedback)
- [Guardian behavior](#guardian-behavior)
- [Camera and character motion](#camera-and-character-motion)
- [Art, shaders, lighting, and assets](#art-shaders-lighting-and-assets)
- [Software architecture](#software-architecture)
- [Controller protocol and hardware bring-up](#controller-protocol-and-hardware-bring-up)
- [Testing and evidence](#testing-and-evidence)
- [Troubleshooting](#troubleshooting)
- [Demo runbook](#demo-runbook)
- [Roadmap and extension rules](#roadmap-and-extension-rules)
- [Repository handoff](#repository-handoff)

## Project purpose and scope

Bloomkeepers is a small solo action game with optional shared-screen co-op. Ember can complete the full encounter alone. When a second controller joins as Dew, the root puzzle and boss shell require coordination between the two players.

The project began with a software-first constraint and a short demo deadline. The computer carries rendering, game state, collision checks, animation, and interface work. Pico 2 W devices are intended to act as wireless controllers. This keeps game complexity out of the microcontrollers and allows the entire adventure to be developed and rehearsed using a keyboard.

The current deliverable is a vertical slice: a complete beginning-to-ending experience in one woodland arena. It includes a title screen, cooperative root puzzle, two regular enemies, a boss encounter, a restoration ending, loss, pause, and replay. Boss practice provides direct access to the most demanding part of the demo.

It does not include multiple levels, an open world, persistent progression, inventory, a dialogue system, a general physics engine, internet multiplayer, or finished physical-controller firmware. Those are separate projects or later milestones. The immediate goal is a reliable, understandable two-person demonstration.

## Story and cooperative roles

The Sleeping Grove has been overtaken by blight. Its guardian, The Hollowbloom, is part of the place the players are trying to restore. The ending frames success as returning life to the forest rather than conquering it.

**Ember, the protector**, is a fox keeper with a travel coat, scarf, leaf cap, boots, satchel, and staff. Ember fights at close range, blocks incoming attacks, and grants nearby protection. The role encourages approaching danger and buying time for the pair.

**Dew, the mender**, is a rabbit keeper with a cloak, scarf, leaf cap, boots, satchel, and flower staff. Dew casts ranged bolts and heals nearby keepers. Healing can revive a fallen Ember. Dew's current evade is deliberately generous and still needs a timed-dodge replacement.

The roles are asymmetric. Ember cannot perform Dew's healing, so the current revival mechanic is not reciprocal. If Dew falls first, Ember can continue fighting but cannot independently revive Dew. This is a balance limitation to evaluate during playtesting, not a hidden second revival system.

The narrative appears through the title copy, objective text, character presentation, boss identity, and restoration transition. There is no implemented dialogue tree or cinematic story system.

## Setup and everyday development

### Requirements

- Node.js 22.12 or newer compatible release, and npm.
- A desktop browser supporting WebGL2 with hardware acceleration enabled.
- A keyboard capable of the required simultaneous key combinations.
- Blender only when rebuilding source art; the browser uses already-exported assets.
- Playwright Chromium for browser tests.

The application uses React 19, React Three Fiber 9, Three.js 0.180-series declarations, TypeScript 5.9, Vite 7, Vitest, Playwright, and `ws`. Consult `package-lock.json` for exact resolved versions. Installing dependencies needs network access; normal local play uses the project's local assets and needs no account or cloud backend.

### Start the development server

Run these commands inside the Bloomkeepers project folder, not a parent repository containing unrelated coursework:

```sh
npm ci
npm run dev
```

The development script binds to `127.0.0.1`. Open `http://127.0.0.1:5173` and wait for the grove to load. If Vite selects another port because 5173 is occupied, use the printed URL for manual play. Browser automation expects port 5173, so resolve the conflict before running it.

### Commands

| Command | Effect |
| --- | --- |
| `npm ci` | Install the dependency versions in the lockfile |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Type-check and create the production `dist/` output |
| `npm test` | Run simulation, input, motion, boss, and bridge tests |
| `npm run test:browser` | Run the Playwright browser checks |
| `npm run bridge` | Start the optional UDP-to-WebSocket controller relay |
| `npx playwright install chromium` | Install the browser used by Playwright |
| `npx vite preview --host 127.0.0.1` | Serve the built application locally |

There is no lint script or preview npm script in the current package. Do not document commands that the package does not provide.

### Production hosting boundaries

The built browser game is static content. The optional Node bridge is a separate process and is not included as a service in `dist/`. Asset URLs currently begin with `/models/` and `/portraits/`; hosting beneath a repository subdirectory requires checking those paths as well as Vite's base path. A successful local build alone does not establish subpath deployment support.

The controller URL is an unencrypted WebSocket using the page hostname and port 8787. The browser may run on a Mac reached through a private SSH/Tailscale network while Vite and the bridge run on Linux. Use `WS_HOST` to bind the bridge only to the trusted private interface. HTTPS hosting would require a secure WebSocket connection and a separate security review.

## Player controls and screens

| Action | Ember | Dew |
| --- | --- | --- |
| Movement | WASD | Arrow keys |
| Attack | F | J |
| Defense | Hold G | Hold K |
| Support ability | H | L |

Camera controls are shared: drag to orbit, wheel to zoom, Q/E to rotate, and R to reset. Movement is transformed using the actual camera orientation, so rotating the view also rotates the meaning of screen-relative movement.

The title offers **Enter the grove** and **Boss practice**. The character review view is available at `/?characters`; it is an asset-review camera rather than a separate gameplay level.

The in-game Pause button opens a pause overlay. Browser focus loss also pauses and clears held keyboard input. **Resume adventure** continues the current run. **Restart grove** starts the normal puzzle sequence, even if the previous run began through Boss practice. A fresh run resets the game state and camera.

### HUD

The two character sections form one strip attached to the bottom edge. Each shows the character's rendered portrait, name, role, health bar, numeric HP, DPS, controls, and support-ability readiness. Brass frames, red fills, hearts, pale depleted tracks, and low-health frame accents make the bars readable against the dark scene.

The boss display is a long red bar with metallic end caps, the name underneath, numeric health, and a short current-action cue. It appears during the boss and restoration phases. Puzzle and regular-combat objectives are text over the scene rather than floating cards.

Health progress elements have accessible labels. Numeric health and text cues supplement color, but this is not a complete accessibility audit. There are no remappable controls, screen-reader equivalent gameplay, or dedicated reduced-motion settings yet.

## Progression and encounter rules

The simulation phase is one of `title`, `puzzle`, `combat`, `boss`, `restoring`, `won`, or `lost`.

The normal route is:

```text
title → puzzle → combat → boss → restoring → won
                           active play → lost when both keepers fall
```

Boss practice starts a fresh game directly in `boss`.

### Root puzzle

The circles are centered at approximately (-3, 2) and (3, 2) in the arena's X/Z plane. Solo Ember holds the first circle for two seconds. When Dew has joined, both circles must be occupied by living keepers within a radius of 0.85 world units. Charge decays when the current requirement is not met.

### Thornlings

Two thornlings begin with four HP each. They pursue a living keeper and deal contact damage at close range. Their current visuals are simpler than the main character meshes. Flinch briefly interrupts their pursuit. Defeating both moves the game to the boss and restores both keepers to six HP, including a keeper who was downed.

### Guardian and restoration

The guardian begins with 24 HP. Normal attacks only damage it while its vulnerability timer is active and it is low enough in its leap. Solo Ember opens a four-second window with the protection ability. In co-op, both support abilities must be used within two seconds while the keepers are less than four world units apart.

A completed leap also opens at least 1.8 seconds of vulnerability. This creates an additional attack opportunity after avoiding a slam. At zero boss HP, live boss hazards and projectiles are cleared, and the restoration transition runs for about three simulation seconds before the victory screen.

If every active keeper reaches zero HP during play, the run ends and boss hazards are cleared. Replay creates fresh state rather than mutating the old fight back into place.

## Combat, flinch, and damage feedback

### Current tuning values

| Rule | Current value |
| --- | --- |
| Keeper maximum health | 6 HP |
| Thornling starting health | 4 HP |
| Guardian starting health | 24 HP |
| Basic successful player hit | 1 HP |
| Normal movement target speed | 3.5 world units/second |
| Ember block movement target speed | 1.3 world units/second |
| Dew evade movement target speed | 6 world units/second |
| Support ability cooldown | 5 seconds |
| Support proximity | Less than 4 world units |
| Protection duration | 2 seconds of invulnerability |
| Heal amount | 2 HP, capped at 6 |
| Post-damage keeper invulnerability | 1 second |
| Ordinary actor flinch | 0.24 seconds |
| Guardian flinch | 0.14 seconds |
| Floating combat text lifetime | 1.1 seconds |

These durations use simulation time. The current frame-delta cap can make the simulation run slowly at extremely low rendering frame rates.

### Attack timing and target selection

Ember's strike has anticipation, contact, and recovery. Its animation lasts about 0.6 seconds; the pending hit resolves when 0.36 seconds remain. The actual melee range is 1.9 world units. Target-facing selection begins with a slightly wider 2.1-unit range.

Dew's cast animation lasts about 0.8 seconds. Its bolt is created when 0.55 seconds remain and travels for about 0.35 seconds. The target must be within 5.2 world units when selected. Damage is applied on arrival if that target is still alive and, for the boss, still vulnerable and sufficiently close to the ground.

Both attacks choose nearby eligible targets rather than using manual aiming or a lock-on interface. The bolt follows its selected actor; it is not a general ballistic projectile with scenery collision. Boss thornfire has its own projectile collision system.

### Blocking, evade, and support

Ember's held block cancels an uncommitted strike and stops blockable damage, with a visible guard, sparks, recoil, and BLOCK text. Blocking does not currently check attack direction or consume stamina. Rootquake damage bypasses ordinary block.

Dew's held evade repeatedly refreshes short invulnerability. In practice, holding K can sustain immunity while moving quickly. This is a known prototype balance issue. It should not be described as a finished cooldown-based dodge.

H grants nearby protection immediately. L heals nearby keepers immediately, including a downed Ember. The animation and particles continue after the gameplay effect is applied. A later flinch can stop the remaining cast pose, but it does not undo a heal or shield already granted.

### Flinch and DPS

Successful unblocked damage flashes the actor, applies short recoil, cancels a pending attack, and resets attack/ability animation state. Keepers cannot immediately start another attack during their flinch. Boss flinch is a smaller reaction and slows roaming; it does not cancel the boss's entire attack state machine.

DPS is actual outgoing damage in the previous five simulation seconds divided by five. For example, one successful hit produces 0.2 DPS until it ages out. It is not a lifetime average and does not divide by the elapsed length of a newly started fight. Damage is capped to the target's remaining HP before entering the record, so overkill does not inflate the statistic. Healing and blocked attacks do not contribute.

## Guardian behavior

The guardian alternates roaming and recovery with three repeating attack types. It approaches and circles a living target instead of staying at the shrine. Target selection varies with the attack cycle and available living players.

| Attack | Warning and motion | Damage | Response |
| --- | --- | --- | --- |
| Leap slam | Locked landing circle, crouch, then visible jump | 2 HP in the marked area | Leave the circle; Ember can block the slam |
| Thornfire | Casting wind-up, then a spread toward each living keeper | 1 HP per successful impact | Sidestep, block, or use protection |
| Rootquake | Patches lock to player positions and erupt after a delay | 2 HP inside an active patch | Move away; ordinary block does not stop it |

### Leap slam

After roaming for about two seconds, the boss records a landing location. It winds up for one second and leaps for about 0.8 seconds, reaching a visual height of 3.5 units. The warning lasts 1.8 seconds; its damaging area remains active for 0.4 seconds. The displayed radius is 2.25 units, with a small collision allowance for player size.

The landing target does not continuously chase the player during the jump. Moving away after the circle appears is the intended response. Landing placement is clamped to the arena and adjusted away from the simple rock obstacles. The jump path is procedural, not rigid-body physics.

### Thornfire

After a 0.85-second wind-up, the boss emits three projectiles toward each living keeper with a small angular spread. They travel at 4.2 world units per second and expire after 3.5 seconds or when leaving their bounds. Swept segment-distance checks detect crossings between frames. Projectiles disappear on a keeper hit, block, or obstacle impact.

### Rootquake

The boss marks each living player's position. The first patch warns for 1.2 seconds; the next receives an additional 0.3-second delay. Each patch has radius 1.5 and remains damaging for 0.65 seconds. The quake pose lasts about 2.1 seconds, then enters recovery. Shared post-hit invulnerability prevents every rendered frame in a patch from dealing another hit.

### Attack readability

Ground rings, filling markers, erupting geometry, particles, cast poses, and cue text communicate attacks. Slam and quake effects also trigger bounded camera reactions. Automated checks establish timing and damage behavior; whether the warnings are obvious to first-time players still requires a human playtest.

## Camera and character motion

The perspective camera follows the midpoint of living keepers and adjusts framing for their separation. Its base boom distance is nine units, with a default pitch of 0.42 radians. User orbit and zoom are clamped. Periodic raycasts against tagged scenery shorten the boom near obstructions.

The camera smooths position and adds small movement look-ahead. Combat effects contribute capped shake rather than an unrestricted displacement. Players can still orbit while the simulation is paused. There is no separate camera per player or split-screen mode.

Keeper locomotion combines acceleration, damping, turning, spring body response, and alternating foot steps. The legs form connected hip/knee/ankle chains, with inverse kinematics constraining reach while feet alternate between planting and swing. Original rest-pose leg parts are hidden where runtime leg meshes take over.

This solves flat-arena presentation. It does not implement ragdolls, player jumping, stair traversal, uneven-ground foot probes, or a general collision physics engine. Logical movement uses simple arena limits and circular rock obstacles; not every decorative scene mesh has a gameplay collider.

Arms and staff attach to shoulder pivots for strikes, casts, and defense. Eased anticipation and recovery, torso damping, breathing, and flinch add continuity between states. These are procedural transforms rather than a library of authored skeletal animation clips.

## Art, shaders, lighting, and assets

### Direction

The scene uses a dark cartoon woodland palette: cool shadows, warm lanterns, rounded keepers, moss, stone, flowers, and a central shrine. The user-supplied references informed the desired atmosphere and HUD treatment. They are not copied runtime textures or models.

The geometry and portraits were generated for this project. The characters have named parts so that runtime animation and future source editing can refer to boots, sleeves, paws, staff components, and facial details.

### Runtime and baked lighting

Characters use a four-step toon ramp, with shader modifications for cool shadow coloration and a subtle rim. The scene combines a moonlit directional light, hemisphere fill, a small ambient contribution, warm point lights, and procedural action lights. Shadows are calculated at runtime for moving actors.

The ground has a real Cycles diffuse bake containing color, direct light, and indirect light with static scenery present. The source script uses 48 samples and writes `assets/source/grove-lightmap.png`; the exported grove embeds the ground texture. Runtime grading darkens the emissive baked surface to match the night palette and changes its appearance during restoration.

This is a ground bake, not a full-scene atlas. Dynamic characters and all effects are not baked into it. Moving grass, water, pollen, and effect shaders remain runtime work. The environment export batches static geometry by material to reduce draw calls.

### Asset locations

| Asset | Runtime | Editable/rebuild source |
| --- | --- | --- |
| Ember | `public/models/ember.glb` | `assets/source/ember.blend`, `tools/build_characters.py` |
| Dew | `public/models/dew.glb` | `assets/source/dew.blend`, `tools/build_characters.py` |
| Guardian | `public/models/guardian.glb` | `assets/source/guardian.blend`, `tools/build_characters.py` |
| Grove | `public/models/grove.glb` | `assets/source/grove-source.blend`, grove build/optimization scripts |
| Ground texture | Embedded in grove GLB | `assets/source/grove-lightmap.png` |
| HUD portraits | `public/portraits/ember.png`, `dew.png` | `tools/render_portraits.py` and character Blender files |

### Rebuilding assets

From the project root, with Blender on your executable path:

```sh
blender --background --python tools/build_characters.py
blender --background --threads 6 --python tools/build_grove.py
blender --background --threads 6 --python tools/optimize_grove.py
blender --background --python tools/render_portraits.py
```

On macOS, replace `blender` with `/Applications/Blender.app/Contents/MacOS/Blender` if needed. The original work used Blender 5.1.1; other versions need their own verification.

Run the grove optimizer after rebuilding the grove. Render portraits after changing character source. These scripts write generated files and can replace manual edits in their output locations. Preserve intentional hand-edited source before rerunning a generator. Inspect both gameplay and `/?characters` after a rebuild; successful export does not guarantee correct materials, proportions, or animation pivots.

## Software architecture

### Frame flow

1. The React application owns a mutable game object in a ref.
2. The R3F scene requests a step on each animation frame.
3. Keyboard and remote adapters produce one normalized input per player.
4. `combine` adds/clamps movement axes and ORs action booleans.
5. `tick` advances the simulation when not paused.
6. Scene components and the HUD reflect the updated state.

`tick` clamps delta time to 0–0.05 seconds. It does not implement a fixed-step accumulator that catches up all lost time. Under severely slow rendering the simulation therefore slows down. A performance pass should consider this explicitly rather than simply raising delta time and risking collision or timing changes.

The game simulation is independent of React and Three.js. This permits tests to drive the same input contract without rendering. Rendering components read the simulation and animate meshes/effects; the controller bridge does not own game state.

### File responsibilities

| File | Responsibility |
| --- | --- |
| `src/game.ts` | Game/actor state, input shape, movement, damage, abilities, progression, effect records, DPS |
| `src/boss.ts` | Boss modes, hazards, projectile motion, landing placement, cue text |
| `src/input.ts` | Keyboard lifecycle, packet parsing, edge buffering, remote reconnect/staleness, input merge |
| `src/motion.ts` | Camera-relative movement helpers, gait, leg solving, spring response |
| `src/Characters.tsx` | GLB loading, toon materials, keeper motion, guardian poses, gallery |
| `src/CameraRig.tsx` | Shared camera, input listeners, framing, obstruction and impact response |
| `src/Environment.tsx` | Grove loading, vegetation, water, motes, restoration treatment |
| `src/World.tsx` | Scene assembly, lighting, arena visuals, frame callback |
| `src/Effects.tsx` | Player action graphics and procedural lights |
| `src/BossEffects.tsx` | Hazard warnings, eruptions, thornfire visuals |
| `src/CombatNumbers.tsx` | Canvas-texture damage/BLOCK sprites and cleanup |
| `src/main.tsx` | App state, pause/start/replay, adapter ownership, HUD and screens |
| `src/style.css` | Screen and HUD presentation, responsive rules |
| `bridge/server.mjs` | UDP validation and WebSocket relay |

The current code favors a small runnable demo over a large engine abstraction. Some earlier boss fields remain in game state, and styling contains successive override blocks. Those are maintenance opportunities, not reasons to rewrite the whole game before the demo.

### Extending mechanics safely

Add gameplay rules in the simulation and corresponding visual events in rendering. Avoid making damage depend on a mesh effect's visibility or a React mount. Keep collision coordinates and visible warning coordinates consistent. If changing obstacle positions, update both player movement and boss/projectile obstacle handling; those definitions currently exist in separate files.

Keep input devices behind the shared `InputSource` contract. Do not put joystick pin numbers, Wi-Fi setup, or debounce logic into character components. That separation is what allows keyboard fallback and hardware development to proceed independently.

## Controller protocol and hardware bring-up

### Topology

```text
Pico controller 1 ─┐
                  ├─ UDP / LAN → Node bridge → WebSocket → browser input → game
Pico controller 2 ─┘
Keyboard ────────────────────────────────────────────────────────┘
```

The wireless transport carries controller state, not synchronized multiplayer world state. There is one game simulation and one shared display. Two remote browsers do not automatically become a synchronized session.

### Wire format

Each datagram is UTF-8 JSON with these fields:

```json
{"player":1,"x":0.5,"y":-0.25,"attack":false,"defend":false,"ability":true}
```

| Field | Meaning |
| --- | --- |
| `player` | Integer 1 for Ember or 2 for Dew |
| `x` | Finite number; left negative, right positive |
| `y` | Finite number; screen-up negative, screen-down positive |
| `attack` | Boolean button state |
| `defend` | Boolean button state |
| `ability` | Boolean button state |

Axis values are clamped to [-1, 1]. Internal simulation players are zero-indexed; `parsePacket` converts the one-indexed wire identity. The bridge rejects malformed JSON, invalid identities, non-finite/non-numeric axes, invalid action types, and datagrams over 512 bytes. It reconstructs the forwarded object from known fields, so unrelated extra fields are not forwarded.

### Transport settings

| Setting | Default |
| --- | --- |
| UDP destination | Game computer's LAN address |
| UDP port | 41234, listening on all IPv4 interfaces |
| WebSocket address | `ws://127.0.0.1:8787` by default; `WS_HOST` may bind a trusted private address |
| Remote-state timeout | 250 ms per player |
| WebSocket reconnect delay | 1.5 seconds |
| Suggested firmware send rate | 30–60 complete states/second |

Override relay ports through `UDP_PORT` and `WS_PORT`. The browser uses its page hostname and port 8787 for WebSocket input, so changing `WS_PORT` also requires updating `controllerUrl` in `src/input.ts`. When the browser runs on a Mac, bind Vite and the bridge WebSocket to the Linux machine's private address and open that address on the Mac. The Pico's UDP destination must separately be reachable from its Wi-Fi network. See the Mac setup in the README.

Send complete state, including release and centered-stick packets. Rising action edges are buffered so a quick press between render frames can still be read. A stale player returns neutral input independently of the other player. The player chooses **Add player 2** after connecting the bridge; a valid player-2 packet then joins Dew. Dew leaves after two seconds without packets or when the player chooses **Remove player 2**. Socket closure invalidates both stored remote states and clears pending remote actions.

Keyboard remains active while remote input is connected. Axes from both sources add and clamp; opposite inputs can cancel. Actions combine with logical OR. Avoid accidentally steering the same keeper from two sources during a hardware demonstration.

### Controller firmware and physical validation

The [Pico 2 W wiring and firmware guide](CONTROLLER_WIRING.md) supplies a pin assignment, a MicroPython program, and a step-by-step bring-up sequence for the two joysticks and six panel buttons. The physical controls, Wi-Fi connection, power budget, and new enclosure fit have not been validated on the boards.

Suggested bring-up sequence:

1. Connect one Pico to the intended Wi-Fi and confirm the computer is reachable on that LAN.
2. Send centered neutral packets for player 1. Confirm no movement without input.
3. Calibrate joystick center and range; apply a dead zone and clamp axes in firmware.
4. Add each button with debouncing, including release states and short taps.
5. Test unplugging or disconnecting the controller while moving. The keeper should stop after the stale-input interval plus frame scheduling delay.
6. Add player 2 with its own identity. Verify one disconnect does not freeze the other.
7. Play through the puzzle, boss, pause/resume, and replay with both devices.
8. Rehearse using the actual computer and network, retaining keyboard fallback.

The bridge has no authentication, encryption, controller ownership handshake, rate limiting, packet sequence numbers, or packet-reordering protection. Use a trusted local network. Its existing validation is not a claim that it is safe as a public internet service.

## Testing and evidence

### Recorded results

On November 30, 2026, the production build, 36 simulation/input/bridge tests, and three browser tests passed. The final portrait/HUD revision subsequently passed its updated targeted browser check. Screenshots were inspected for the final layout. December 2 documentation work checks the description against source; it does not create a new runtime verification claim.

### Automated coverage

| Test area | What it establishes |
| --- | --- |
| Gameplay/input | Progression, puzzle gating, movement, collisions, abilities, revival, loss/reset, packet parsing and stale state |
| Motion | Leg reach/planting, spring behavior, movement orientation, action timing and input buffering |
| Boss | Roaming, leap and landing, warnings, damage zones, thornfire collision, blocking, flinch interruption, DPS expiry, victory cleanup |
| Bridge | Real local UDP delivery for both players through a WebSocket client, plus malformed-data rejection |
| Browser | Scene and asset loading, control interaction, attack/heal effects, camera controls, pause/replay, gallery, health/portrait HUD and exact bottom alignment |

Run the build and tests from the project root using the commands in the README. The bridge integration test uses UDP 41235 and WebSocket 8788, separate from the default manual-demo ports. Port restrictions or conflicts can cause a relay-test timeout even when pure simulation tests pass.

Playwright uses Chromium with SwiftShader at a 960×720 viewport. It can reuse an existing server at 5173. Ensure that server belongs to this project. Software rendering is slow; browser test waits are intentionally longer than a normal interactive frame. Passing these checks does not establish performance on the intended demo hardware.

### What remains unmeasured

There is no recorded two-human usability study, hardware FPS benchmark, Pico latency/loss benchmark, broad device/browser compatibility matrix, or complete accessibility audit. There is also no current dependency-security audit claim in this document. These should be tested and reported separately instead of inferred from a successful build.

## Troubleshooting

| Symptom | Check and next action |
| --- | --- |
| Start button stays on “Growing the grove…” | Check asset requests and browser console; serve through Vite rather than opening HTML as a file |
| Blank or failed 3D scene | Check WebGL2/hardware acceleration and console errors; verify model paths |
| Controls seem stuck | Refocus, resume, release keys; check keyboard rollover and stale remote input |
| Actions disappear with several keys held | Try another keyboard or the controller bridge; physical keyboard rollover is not configurable in game |
| Controls rotate after moving the camera | Expected: movement is camera-relative; press R to reset the view |
| Boss takes no damage | Pair H/L nearby or use the post-leap opening; remain within attack range and avoid attacking while it is high in the air |
| Ground eruption hurts through block | Expected: leave the marked area or use invulnerability |
| Ember is downed | Move living Dew nearby and use L when ready |
| Dew is downed | No reciprocal heal exists; Ember must finish the encounter or restart |
| Controller status stays offline | Start the bridge and confirm the browser can reach its page hostname on port 8787; for a Mac browser, bind `WS_HOST` to the Linux private address |
| Remote movement never stops | Check firmware release packets and repeated non-neutral input; the timeout only applies after updates stop |
| Controller works alone but not on campus Wi-Fi | Investigate client isolation, firewall rules, and UDP reachability; no successful real-network test is assumed |
| Test relay times out | Check permission to bind ports and conflicts on 41235/8788 |
| Browser test starts the wrong app | Stop the unrelated service at 5173; Playwright reuses an existing server |
| Hosted page cannot find models | Root-relative asset paths and deployment base need review for subpath hosting |
| Build reports a large JS chunk | Expected current renderer bundle warning; review splitting/asset budgets before broader release |

## Demo runbook

### Before presenting

- Install dependencies and test browser binaries ahead of time.
- Start the game and allow assets to load before handing over controls.
- Confirm both players can move and use their three action keys simultaneously.
- Check camera reset, Pause, Resume, and Restart.
- Use Boss practice once to check movement, warnings, and the bottom HUD.
- If using Picos, start the bridge and test each controller plus disconnect behavior.
- Keep the keyboard controls visible and available as fallback.
- Use a browser window large enough to read the warning text and both stat areas.

### Suggested walkthrough

Introduce Ember as protection and Dew as healing. Let players discover the two circles, then explain that both must stay in place together. During the thornlings, demonstrate basic attacks, Ember's block, and Dew's heal. At the guardian, point out the warning area before explaining the attack name. Coordinate H and L, attack during the opening, and move clear of the next marked ground patch.

If the full route is taking too long, return to the title and use Boss practice for a focused combat demonstration. Do not present that shortcut as completing the cooperative puzzle. Finish with the restoration ending and explain that the physical devices provide input to the browser simulation.

### Acceptance checklist for the next rehearsal

- Both players understand their role without relying on the developer to perform every action.
- The root puzzle completes with two controllers or the intended keyboard.
- Boss warnings are visible from the default camera.
- Health and damage feedback agree with actual hits.
- A disconnected controller stops safely while the other still works.
- Pause/replay leaves no stuck attack or movement state.
- The full ending can be reached reliably by the actual presenters.

These are proposed rehearsal criteria, not completed user-study findings.

## Roadmap and extension rules

### First: stabilize the current demonstration

Run a two-person session and record specific failures: missed inputs, hidden warnings, confusing roles, unreadable health, or unexpected camera movement. Tune only the values related to those observed problems. Keep the arena and encounter count unchanged until the complete route is reliable.

### Next: complete controller integration

Implement firmware for the chosen hardware, calibrate controls, debounce buttons, verify the packet contract, and test one controller before adding the second. Record actual network conditions and disconnect behavior. Keep the game fully playable without hardware while doing this work.

### Then: improve combat fairness and feedback

Replace continuous evade with a timed window and cooldown, decide whether revival should be reciprocal, and add sound cues for attack warnings, block, heal, hit, and restoration. Verify that warning duration remains adequate for new players. Do not assume more damage or more particles makes the encounter better.

### Later: maintainability and performance

Consolidate tuning values, remove obsolete boss state, share obstacle definitions, and simplify accumulated CSS overrides. Measure rendering on the demo computer before setting asset budgets. Profile shadow cost, vegetation, draw calls, bundle size, and frame-loop/UI updates. Consider a fixed-step simulation only with tests for timing and collision behavior.

Larger levels, uneven terrain, authored skeletal animation, more enemy types, or online synchronization require separate design and engineering work. Do not label them as nearly complete because an adjacent helper already exists.

## Repository handoff

Keep this file at `docs/PROJECT_GUIDE.md` next to the root `README.md`. Copy the whole Bloomkeepers project when moving it into another repository so relative links, scripts, tests, and asset paths remain together. Do not place the README over unrelated coursework documentation by accident.

The essential source handoff includes `src/`, `public/`, `bridge/`, `tests/`, `tools/`, package files, TypeScript/Vite/Playwright configuration, `index.html`, README, and this guide. Include `assets/source/` when the repository is intended to preserve editable art. Review large-file handling before publishing Blender sources. Generated dependencies and local test reports are not substitutes for source.

No repository push, deployment, or license selection is implied by this document. The project has original generated art, but third-party dependencies retain their own licenses. Reference screenshots and private development notes should not be included as public assets without a separate reason and rights review. Choose an explicit project license before claiming open-source redistribution terms.

When reporting the demo, describe the complete software route, the original art pipeline, and the local input bridge accurately. Keep hardware readiness, performance, accessibility, and user testing separate from the implementation inventory.
