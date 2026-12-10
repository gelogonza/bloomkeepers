# Bloomkeepers Arcade controller protocol: final spec

Final version for Gallery Night, December 9, 2026. Everything here is taken from the code in this repository: `firmware/main.py` and `firmware/usb-bridge.py` (the versions on the Mac controller bundle, last edited December 9), `bridge/server.mjs`, `src/input.ts` and the game source at the build shown in the Gallery Night photos (commit `12119d9`). Controller settings come from the Pico `config.py` used at the event (not committed, it holds Wi-Fi credentials), `docs/MAC_CONTROLLER.md` and `firmware/setup-mac.sh`.

## 1. What the protocol carries

The controller only sends **input state**: where the stick is and which buttons are down. Every game runs and renders in the browser. The controller never receives game state, and nothing travels back to it.

```text
Wi-Fi:  Pico 2 W ──UDP over Wi-Fi──────────────────────┐
                                                       ▼
USB:    Pico 2 W ──serial "PKT {json}"──▶ usb-bridge.py ──UDP──▶ bridge (Node, Mac)
                                                                    │ WebSocket
                                                                    ▼ 127.0.0.1:8787
Arch Linux PC ──HTTP over Tailscale (Vite, :5173)──────────▶ browser arcade (Mac)
```

Both input paths carry the same JSON message and end at the same bridge port, so the bridge and browser can't tell which one a reading came over.

| Hop | Transport | Address | Direction |
| --- | --- | --- | --- |
| Controller → bridge (Wi-Fi) | UDP datagram, UTF-8 JSON | `HOST_IP:41234`, set in the Pico's `config.py` | one way |
| Controller → Mac (USB) | USB serial, 115200 baud, one line per reading: `PKT ` + JSON | `/dev/cu.usbmodem*` on the Mac | one way |
| USB script → bridge | UDP datagram, the JSON after `PKT ` | `127.0.0.1:41234` | one way |
| Bridge → browser | WebSocket text frame, UTF-8 JSON | `ws://127.0.0.1:8787` | one way, fanned out to every open client |
| Page server → browser | HTTP | `http://<pc-tailscale-ip>:5173/?controller=mac` | page and assets only |

`?controller=mac` (or any HTTPS page) points the browser at the bridge on its own machine (`127.0.0.1`). Without it the browser uses the page's hostname, port 8787.

## 2. Message format

Each UDP datagram, each WebSocket frame, and each `PKT` line on USB (after the `PKT ` prefix) is one complete JSON object:

```json
{"player":1,"x":0.0,"y":-0.734,"attack":true,"defend":false,"ability":false}
```

| Field | Type | Range / values | Meaning |
| --- | --- | --- | --- |
| `player` | integer | `1` or `2` | Which controller. 1 = Ember (and the arcade menu), 2 = Dew |
| `x` | number | −1 … 1 | Stick left (−) / right (+) |
| `y` | number | −1 … 1 | Stick up (−) / down (+), i.e. screen-up is negative |
| `attack` | boolean | | **Blue** button held |
| `defend` | boolean | | **White** button held |
| `ability` | boolean | | **Green** button held |

Every message is the **full state**, not an event. Releases and a centred stick are sent like any other state, so a lost datagram is repaired by the next one.

## 3. Controller (sender) behaviour

| Setting | Value | Source |
| --- | --- | --- |
| Send interval | 33 ms (~30 messages/s), continuous | `SEND_INTERVAL_MS` |
| Button debounce | 20 ms stable reading | `DEBOUNCE_MS` |
| Stick dead zone | 0.12 of travel, then rescaled so the ends still reach ±1 | `DEADZONE` |
| Axis precision | rounded to 3 decimals | `axis()` |
| Centre calibration | average of 32 samples over ~0.6 s at boot; **stick must be left alone** | `calibrate_center()` |
| Wi-Fi | station mode (`STA_IF`); joins in the background and retries every 15 s; never blocks the send loop | `wifi_ready()`, `WIFI_RETRY_MS` |
| Wi-Fi send | each reading sent by UDP only while Wi-Fi is joined; a failed send prints the error and the loop carries on | main loop |
| USB send | every reading also printed over USB serial as `PKT {json}`, Wi-Fi or not (on by default) | `USB_SERIAL` |

Gallery controller wiring (GPIO numbers): blue = GP16, white = GP17, green = GP18, stick click = GP19, stick on GP26/GP27 with `SWAP_XY = True` and `INVERT_Y = True` because the stick is mounted turned 90°. `SIDEWAYS_CLICK = True`: while the stick is clicked in and the left/right axis reads centre, up/down is sent as right/left (a workaround from when left/right was faulty).

### USB script (`firmware/usb-bridge.py`)

Runs on the Mac next to the bridge. It finds the Pico's USB serial port, reads lines at 115200 baud, forwards every line starting with `PKT ` to `127.0.0.1:41234` as a UDP datagram, prints other lines as Pico messages, and reconnects if the cable is unplugged.

## 4. Bridge (relay) behaviour

A datagram is **dropped silently** if any of these hold:

- it is longer than 512 bytes;
- it is not valid JSON;
- `player` is not exactly 1 or 2;
- `x` or `y` is not a finite number;
- `attack`, `defend` or `ability` is not a boolean.

Otherwise the bridge clamps `x` and `y` to [−1, 1], **rebuilds** the object from the six known fields only (extra fields never reach the browser), and sends it to every open WebSocket client. The WebSocket server rejects frames over 1024 bytes. Ports can be changed with `UDP_PORT`, `WS_PORT` and `WS_HOST`.

## 5. Browser (receiver) behaviour

The browser validates every frame again (`parsePacket`) and stores the latest state per player with its arrival time.

| Rule | Value |
| --- | --- |
| Stale input | A player whose last message is **older than 250 ms** reads as neutral (stick centred, nothing pressed) |
| Quick taps | A button that goes from up to down between frames is buffered, so a press shorter than one frame still registers once |
| Stick smoothing | x/y ease toward the latest value over ~45 ms, so the 33 ms steps don't show |
| Reconnect | If the WebSocket closes, both players go neutral and the browser retries every 1.5 s |
| Player 2 joins / leaves | Joins after **Add player 2** plus a valid player-2 message; leaves after 2 s of silence or **Remove player 2** |
| Keyboard and gamepad | Stay active. Axes add and clamp; buttons combine with OR |

### Status shown on screen (top right)

| Label | Meaning |
| --- | --- |
| `CONTROLLER OFFLINE` | The browser can't reach the bridge |
| `CONTROLLER NO INPUT` | Bridge reached, but no valid controller message in the last **1 s** |
| `CONTROLLER CONNECTED` | Valid messages arriving |

## 6. What each input does

| Input | Arcade menu | Short games | Bloomkeepers |
| --- | --- | --- | --- |
| Stick up/down | Highlight a game | Move (per game) | Move |
| Stick left/right | Also highlights a game (whichever axis is pushed further counts) | Move (full-stick games) | Move |
| Blue (`attack`) | Enter the game | Start, retry, game action | Staff strike |
| White (`defend`) | — | Back to the arcade | Block |
| Green (`ability`) | — | Field goal in Gridiron Grove; not used by the other short games | Protection |
| Hold white + green 1.5 s | — | — | Back to the arcade |

Keyboard equivalents: W/A/S/D move, F = blue, G = white, H = green. Player 2: arrows, J/K/L.

## 7. Limits

This is a trusted-local-network protocol. It has no authentication, encryption, sequence numbers, reordering protection or rate limiting. Anyone on the same network who knows the port can send input. The USB path adds no protection either; it trusts whatever the serial port prints. The protocol carries no acknowledgements, so the controller can't tell whether anything is listening; the on-screen status label is the only feedback.
