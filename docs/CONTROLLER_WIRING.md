# Pico 2 W controllers: wire and bring up

![Compact controller wiring: jumper wires between Pico and joystick, three soldered button signal leads, and one shared button ground](assets/bench-wiring.png)

Build one controller for Ember with `PLAYER = 1`. A second identical controller with `PLAYER = 2` is optional for Dew. Each has one analog joystick and three momentary buttons. The first print has one large opening and three smaller openings, but the current print is larger and thicker. Measure that print and the actual controls before drilling, tightening, or fixing wire lengths; the photos cannot establish fit or depth.

## Parts per controller

- Pico 2 W with headers, analog joystick (`GND`, `+5V`, `VRx`, `VRy`, `SW`), and three normally open momentary panel buttons.
- Five female-to-female jumper wires for the joystick (four if leaving the stick-click switch disconnected). For the compact soldered button harness below, make four female-ended leads by cutting female-to-female jumpers; two jumpers yield four leads if each piece reaches after dry fitting, otherwise use longer jumpers or one jumper per lead. Add short stranded hookup wire for the shared ground, solder, and heat shrink. For a temporary no-solder test instead, use six female-Dupont-to-alligator-clip leads. Also use a micro-USB data cable for setup and USB power for play.
- Standoffs or mounts and cable strain relief. Choose screw lengths after measuring the thicker print.

The OLED and 1602 displays are outside the first working build. The joystick push switch is diagnostic by default, but can serve as an action button through `STICK_CLICK_PIN` and one of the action pin settings in `config.py`.

## Pin map — use for each Pico

This is the default wiring. `firmware/config.py` can override the joystick and action-button GPIO numbers when an assembled controller uses different pins.

Physical pin numbers assume the component side faces you, USB socket at the top. `GP` numbers are GPIO names, not physical pin numbers. See the official [Pico 2 W pinout](https://pip-assets.raspberrypi.com/categories/1088-raspberry-pi-pico-2-w/documents/RP-008305-DS-1-pico-2-w-pinout.pdf).

| Part terminal | Pico connection | Physical pin | Function |
| --- | --- | ---: | --- |
| Joystick `GND` | `GND` | 33 (AGND) | Ground |
| Joystick `+5V` or `VCC` | `3V3(OUT)` | 36 | Power at 3.3 V despite the module label; verify the module works at 3.3 V |
| Joystick `VRx` | `GP26` / ADC0 | 31 | Horizontal axis |
| Joystick `VRy` | `GP27` / ADC1 | 32 | Vertical axis |
| Joystick `SW` | `GP15` | 20 | Optional stick click, diagnostic only |
| Attack button `COM` | `GND` | 18 | Common ground |
| Attack button `NO` | `GP14` | 19 | Attack |
| Defend button `COM` | `GND` | 18 | Common ground |
| Defend button `NO` | `GP13` | 17 | Block for Ember; evade for Dew |
| Ability button `COM` | `GND` | 18 | Common ground |
| Ability button `NO` | `GP12` | 16 | Protect for Ember; heal for Dew |

All grounds are electrically common. Split one ground wire to the three button `COM` lugs, or use other Pico ground pins. On typical joystick modules, `SW` closes to module ground; check with a continuity meter before connecting it to GP15. If yours differs, leave `SW` disconnected. Do not connect any joystick output or button GPIO to `VBUS`/5 V. The [MicroPython RP2 reference](https://docs.micropython.org/en/latest/rp2/quickref.html#adc-analog-to-digital-conversion) specifies a 0–3.3 V ADC range.

Buttons use internal pull-ups. Released reads `1`; pressing joins `NO` to `COM`/ground and reads `0`. If a button has LED lugs, identify the switch pair with a continuity meter; the LED lugs are separate and unused here. Insulate exposed solder joints. Never bridge `3V3(OUT)` to ground.

## Compact soldered button harness (recommended)

The Pico already has male header pins, so each button wire only needs **one female socket at the Pico end**. Measure the required lengths in the open shell, then cut female-to-female jumpers to make four female-ended leads. Two jumpers can yield four leads if both cut pieces are long enough; otherwise use longer or additional jumpers. Solder the cut ends of three leads directly to the buttons' `NO` tabs. Plug their sockets onto GP14, GP13, and GP12. Solder the fourth lead to one `COM` tab, then use short insulated wire links to join that `COM` to the other two buttons' `COM` tabs. Plug the ground lead's socket onto Pico GND pin 18. This uses four Pico sockets and four wires running back from the button group; there is no loose bare-wire-to-jumper connection or extra connector inside the shell.

```text
Pico GP14 ─── female socket ─── wire soldered to Attack NO
Pico GP13 ─── female socket ─── wire soldered to Defend NO
Pico GP12 ─── female socket ─── wire soldered to Ability NO
Pico GND  ─── female socket ─── wire soldered to Attack COM
                                      │ short insulated link
                                 Defend COM
                                      │ short insulated link
                                 Ability COM
```

Disconnect USB power and check the switch tabs with a continuity meter before soldering, especially if an illuminated button has separate LED tabs. Measure lead length with the new shell open and leave enough slack to lift the rear cover without pulling a tab. Slide heat-shrink tubing onto each lead before soldering, insulate each tab afterward, and secure the bundle so a tug on the cover cannot pull a solder joint. Keep the joystick on its own female-to-female jumper wires. A properly crimped female connector on stranded hookup wire is a sturdier later replacement for a cut jumper, but the cut-jumper harness is the quickest compact prototype.

## Mount and wire in order

1. Place the larger print, joystick, all three buttons, Pico, rear plate, and grips together without wiring. Check depth and rear-cover clearance; keep the Pico USB socket reachable. Mark the intended top and player-facing side.
2. With USB power, connect only joystick power, ground, `VRx`, and `VRy`. In the MicroPython REPL, run `from machine import ADC, Pin; print(ADC(Pin(26)).read_u16(), ADC(Pin(27)).read_u16())`. Values should change smoothly with stick movement. If the module does not work at 3.3 V, check its specifications; do not feed 5 V analog outputs into the Pico.
3. Add one button at a time between its GPIO and ground. In the REPL, `from machine import Pin; b=Pin(14, Pin.IN, Pin.PULL_UP); print(b.value())` should read `1` released and `0` pressed. Repeat for GP13 and GP12.
4. Wire `SW` only after checking its contact arrangement. With `DEBUG = True`, its state prints over USB, but it does not trigger a game action.
5. Solder and insulate final leads. Route them clear of button motion and rear-cover screw holes. Secure the wire bundle and power lead, close the shell, and check every control again.

## Install and run firmware

1. Flash the Pico 2 W MicroPython UF2 using [Raspberry Pi's setup instructions](https://www.raspberrypi.com/documentation/microcontrollers/micropython.html). Select the board-specific image.
2. Copy `firmware/main.py` and a copy of `firmware/config.example.py` named `config.py` to Pico 1. Enter your Wi-Fi credentials and the game computer's LAN IPv4 address. Set `PLAYER = 1`. The local `firmware/config.py` is ignored by Git.
3. A second Pico is optional; if added, use `PLAYER = 2`. The Pico and bridge computer need a network path that allows UDP between them. At IU, [campus guidance](https://bulletin.indiana.edu/general/connecting-iu-network.html) directs IoT devices to IU PublicNet; follow its device-registration instructions. Set `WIFI_PASSWORD = ""` for an open SSID. An IU login on the computer does not by itself connect the Pico or prove that IU PublicNet can reach the computer on eduroam. Test that route on campus; a phone hotspot or local router remains a fallback. Use a compatible 2.4 GHz network.
4. Leave each stick centered during the first second after power-on for center calibration. If a character drifts, restart with the stick untouched and inspect raw values and wiring.
5. Run `npm run dev` and `npm run bridge` in separate terminals from the game directory. Open the game on that computer; it connects to the bridge automatically. To play from a Mac over a private SSH/Tailscale connection, use the remote-host commands in the README. The bridge receives UDP on port 41234; allow it through the computer's firewall if prompted.
6. Move each stick and press each button. `x` is negative left; `y` is negative screen-up. If an axis is reversed, set `INVERT_X` or `INVERT_Y` to `True` on that controller and restart. The firmware sends complete press and release states about 30 times per second.
7. Unplug the controller while moving: Ember should stop after the 250 ms stale-input timeout. Test restart and a complete solo round before the demo. If a second controller is added later, test that one disconnect does not freeze the other.

With `DEBUG = True`, the USB serial console prints outgoing packets and stick-click state each second. If Wi-Fi connects but the game does not move, confirm `HOST_IP` is the computer's LAN address (never `127.0.0.1`), both devices are on the same network, the bridge is running, and the browser says connected. This firmware and wiring map have not yet been verified on the physical boards or measured in the new enclosure.
