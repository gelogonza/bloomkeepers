# Bloomkeepers Arcade: technical report

INFO-I 341 capstone · Gallery Night, December 9, 2026 · Angelo Gonzalez

## 1. Summary

Bloomkeepers Arcade is an eight-game browser arcade played with a 3D-printed joystick controller built around a Raspberry Pi Pico 2 W. The controller senses the stick and three arcade buttons and sends that state to a MacBook, over Wi-Fi or, as a fallback, over its USB cable. A small relay on the Mac passes it to the browser, which runs and draws every game. The page itself is served from my Arch Linux PC over Tailscale. The selection screen is a Blender-modelled arcade cabinet; the games range from a 3D woodland adventure (Bloomkeepers) to seven shorter one-controller games.

## 2. System architecture

```text
Pico 2 W controller ──UDP :41234 over Wi-Fi (phone hotspot)──────────┐
  stick + 3 buttons                                                  ▼
        └──USB serial (after the battery died)──▶ usb-bridge.py ──▶ Bridge (Node, on the Mac)
                                                                      │ WebSocket 127.0.0.1:8787
                                                                      ▼
Arch Linux PC (Vite) ──HTTP :5173 over Tailscale──▶ Browser arcade (on the Mac)
  serves the page only                               8 games, controller status label
```

| Part | Hardware / software | Job |
| --- | --- | --- |
| Controller | Pico 2 W, analog joystick, blue/white/green arcade buttons, 3D-printed purple PLA case | Sense input, send full state 30×/s |
| Bridge | Node.js, `bridge/server.mjs`, on the Mac | Accept UDP, drop bad messages, relay to the browser |
| USB script | Python, `firmware/usb-bridge.py`, on the Mac | Read the controller's USB serial output and forward it to the bridge |
| Arcade | React, TypeScript, Vite, Three.js / React Three Fiber, Blender assets | Run all eight games and show controller status |
| Page host | Arch Linux PC running Vite (`npm run remote`), reached over Tailscale | Serve the page and assets |

The controller carries input only. There is one simulation, in the browser; nothing is sent back to the controller.

### Games

| Game | Type | Controls |
| --- | --- | --- |
| Bloomkeepers | 3D adventure | Full stick; blue attack, white block, green protect |
| Seed Volley | Duel, first to 5 | Up/down; blue smash |
| Lantern Run | Survival, 60 s | Up/down; blue pulse |
| Colorball | Score attack, 45 s | Full stick; blue fire paint |
| Asteroid Alley | Survival, 55 s | Full stick; blue shoot |
| Firefly Courier | Timed run, 60 s | Full stick; blue gather / deliver |
| Crossed Wires | Puzzle, no timer | Full stick; blue switch character |
| Gridiron Grove | Football, 4 drives | Full stick; hold blue to aim, release to throw; green field goal |

In every short game white returns to the menu.

## 3. Protocol (final)

The full spec is in [PROTOCOL.md](PROTOCOL.md). In short:

- One message = one JSON object with the complete state: `{"player":1,"x":0,"y":-0.73,"attack":true,"defend":false,"ability":false}`.
- Sent every 33 ms whether anything changed or not, so a lost datagram is fixed by the next one.
- Two routes for the same message: UDP over Wi-Fi, and USB serial lines (`PKT {json}`) that `usb-bridge.py` forwards to the bridge. Wi-Fi joins in the background, so the controller keeps reporting over USB while Wi-Fi is down.
- Bridge drops anything over 512 bytes, malformed, or with wrong types; clamps axes; forwards only the six known fields.
- Browser treats a player as neutral after 250 ms of silence, buffers quick taps, smooths the stick over ~45 ms, and reconnects every 1.5 s.
- Legible behaviour: the screen shows `CONTROLLER CONNECTED`, `CONTROLLER NO INPUT` (bridge up, nothing arriving for 1 s) or `CONTROLLER OFFLINE`.

## 4. Fabrication and wiring

- **Body:** 3D-printed purple PLA box with a top-mounted joystick and three arcade buttons (blue, white, green). Visitors held it in both hands or kept it on the table (photos 05–12).
- **Wiring:** blue → GP16, white → GP17, green → GP18 (internal pull-ups, active low); stick axes on GP26/GP27. The stick is mounted turned 90°, handled in firmware (`SWAP_XY`, `INVERT_Y`), not by re-wiring.
- **Faults found and fixed before the event:** white and green fired together (GP17 and GP18 shorted); left/right stuck at centre until hot glue was cleared off the joystick's sensor.
- **Power and input:** for the first part of the night the controller ran on a USB power bank (photo 11) and sent input over Wi-Fi. When the bank ran flat, it was plugged into the Mac's USB port, which powered it and carried its input over USB serial through `usb-bridge.py` for the rest of the event.

## 5. Gallery Night installation

As installed (photos 01–03): the MacBook on the table running the arcade from the Arch Linux PC at `http://<pc-tailscale-ip>:5173/?controller=mac`, the purple controller in front of it, the printed title card flat on the table, and the tri-fold pamphlet standing up beside it. The header read `CONTROLLER CONNECTED`.

**Deviation from the standalone requirement.** The installation relied on a laptop: the Mac ran the bridge (and, later, the USB script) and the browser, and the page came from the Arch Linux PC over Tailscale. The Pico firmware joins an existing network (station mode) rather than creating its own access point. The full arcade build (~10 MB) does not fit the Pico 2 W's 4 MB flash, so the Pico could serve only a much smaller, different front end. A dedicated local host (for example a Raspberry Pi running the bridge and serving the built page) is the route to a laptop-free version.

**Printed materials.** The title card and pamphlet printed for the night say "seven games"; they were made on December 4, and Gridiron Grove was added on December 9, the day of the event (commit `bf83b33`). It was on the menu and played at the event. The submitted pamphlet is updated to eight games; the title card is submitted as it was printed.

## 6. Data collected during Gallery Night

The system did not log input or sessions during the event (the bridge keeps no records), so the data below is observational: what the photos show and what I saw and noted at the table.

### From the photos

| Photo | What it shows |
| --- | --- |
| 01, 03 | Arcade menu with `CONTROLLER CONNECTED`; eight games listed; Seed Volley highlighted |
| 05, 06, 07 | A visitor playing **Gridiron Grove** two-handed: one hand on the stick, thumb on blue |
| 08 | Gridiron Grove mid-game: **Keepers 7 – 7 Thorn**, drive 4 of 4, 3rd & 11, ball on own 24 |
| 09 | A visitor playing **Firefly Courier** at its start screen |
| 10 | A visitor holding the controller with **Colorball** highlighted on the menu |
| 11 | **Bloomkeepers** run finished: the "Even roots need rest" screen, ready for the next visitor |
| 12 | A visitor two-handed on the controller with **Seed Volley** highlighted |

Games seen chosen or in play across the photos: Gridiron Grove, Firefly Courier, Colorball, Seed Volley and Bloomkeepers (5 of 8). Controller status in every photo where the label is readable: connected. In most of the photos, visitors are holding the controller in both hands.

### From the night

My own account from the table, recorded the day after; counts are estimates, not logged figures.

| Measure | Value |
| --- | --- |
| Visitors who played | About 8 |
| Games per visitor | Every visitor played at least one game |
| Games picked most often | Bloomkeepers (a lot of visitors); Gridiron Grove, Firefly Courier and Crossed Wires (some) |
| Controller power and input | Power bank ran flat partway through; from then on the controller was plugged into the Mac, powered by USB and sending input over USB serial instead of Wi-Fi |
| Did strangers start a game without help (within ~15 s)? | Not recorded |
| Where people got stuck | Not recorded |
| Comments or reactions | Not recorded |

The longest game, Bloomkeepers, was the most popular choice, even though the short games were added specifically for quick drop-in play. Taken together with the photos, visitors chose at least six of the eight games: Bloomkeepers, Gridiron Grove, Firefly Courier, Crossed Wires, Colorball and Seed Volley.

## 7. Comparison with other installations

On the gallery walk I looked at how other teams met the standalone and front-end requirements:

| Installation | Front end | How visitors connected |
| --- | --- | --- |
| Wireless 360° Radar Tower | Live 2D/3D radar dashboard in the browser | Pico 2 W access point, page at `192.168.4.1`; network name on a label on the body |
| Hue Break | Breakout game; holding a coloured object to a scanner triggers power-ups | Access point, page at `192.168.4.1`; Wi-Fi QR code in a visitor guide |
| Poker Chip Banker | Phone dashboard driving servo chip dispensers | Open access point with a sign-in pop-up that opens the dashboard |
| Glyph Board | Generative painting on a wall display | Access point, page at `192.168.4.1`; QR codes on the title card |

Every one of these projects was built on a Pico 2 W, as the course required, and the common pattern was the Pico creating its own Wi-Fi network and serving a small page that a phone or laptop renders. It works because those front ends are small. Bloomkeepers Arcade's front end is a ~10 MB 3D build, which is why it ran from a laptop instead; the takeaway is to split the job, with a small device (or the Pico) as the access point and relay and the heavy page served from local storage on a dedicated host.

## 8. What I'd change

1. **Standalone host.** Move the bridge and a built copy of the page onto a small dedicated computer or Pi with its own hotspot, so no laptop is involved.
2. **Built-in logging.** Have the bridge write one line per session (game chosen, start/end time, score) to a CSV, so Gallery Night data is collected automatically.
3. **Printed materials from the source.** Generate the title card and pamphlet game list from the same game list the menu uses, so they can't fall out of date.
4. **Controller power.** The power bank did not last the whole event, which forced the switch to the USB cable. Use a larger bank or a battery inside the case (VSYS, pin 39) sized for the full event, and show battery level on screen.
