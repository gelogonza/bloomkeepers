# Use the Pico controller with the Mac browser

The browser page can keep running on Linux while the Pico sends input to a bridge running on the Mac:

```text
Pico 2 W ── UDP over local Wi-Fi ──▶ Mac bridge ── localhost WebSocket ──▶ Mac browser
Linux machine ── private web connection ───────────────────────────────▶ Mac browser
```

The Pico cannot normally send to a Tailscale `100.x` address because it does not run Tailscale. For this setup, put the Pico and Mac on a Wi-Fi network that lets devices reach each other. The Mac may use 5 GHz if the same router also offers compatible 2.4 GHz Wi-Fi for the Pico. Campus guest/IoT networks can isolate devices; a private router or phone hotspot is easier for first bring-up.

## 1. Prepare the controller

Wire the joystick and three buttons using [CONTROLLER_WIRING.md](CONTROLLER_WIRING.md). Flash Pico 2 W MicroPython. The Mac bundle in step 2 contains `firmware/main.py` and `firmware/config.example.py`; copy `config.example.py` to `config.py`, fill it in, and copy `main.py` plus `config.py` onto the board. For the one-controller setup, set `PLAYER = 1`.

On the **Mac**, find its Wi-Fi LAN IPv4 address:

```sh
ipconfig getifaddr en0
```

If that is empty, inspect Network settings for the active Wi-Fi adapter. Put that local address, not the Linux `100.x` Tailscale address and not `127.0.0.1`, in the Pico's `HOST_IP`. Set `WIFI_SSID` and `WIFI_PASSWORD` for the Pico's 2.4 GHz-compatible network. Set `DEBUG = True` during bring-up. Leave the stick centered for the first second after powering the Pico so its center calibration is accurate.

If the assembled controls use different Pico GPIO pins from the default wiring map, set `STICK_X_PIN`, `STICK_Y_PIN`, `ATTACK_PIN`, `DEFEND_PIN`, and `ABILITY_PIN` in `config.py`. The analog stick pins must be among GP26–GP28; button pins must be distinct GP0–GP22. To discover button pins at the MicroPython prompt, hold one button at a time and run `from machine import Pin; print([n for n in range(23) if Pin(n, Pin.IN, Pin.PULL_UP).value() == 0])`. If one press reports two pins, inspect the wiring for a short to restore separate actions.

On Angelo's current assembled controller, blue is GP16 (attack), white is GP17 (defend), green is GP18 (ability), and the joystick click is GP19 (unused). Set `ATTACK_PIN = 16`, `DEFEND_PIN = 17`, `ABILITY_PIN = 18`, and `STICK_CLICK_PIN = 19`. These are GPIO numbers, not physical pin numbers.

The stick is mounted turned 90°, so up/down reads on GP26 and left/right on GP27; use `SWAP_XY = True` and `INVERT_Y = True`.

Angelo confirmed on 2026-12-07 that all three buttons and both stick directions work in the game. Two earlier faults are fixed: white and green triggered together (GP17 and GP18 were shorted), and left/right stayed at its centre value (~33200) until hot glue was removed from the joystick's sensor. Keep glue off the sensors when remounting the stick. If left/right fails again, set `SIDEWAYS_CLICK = True`: holding the stick click then turns up into right and down into left.

In the browser, up/down moves the arcade menu, blue enters a game and starts or retries a short game, white returns to the arcade, and holding white + green for 1.5 s leaves Bloomkeepers.

If the page says `CONTROLLER NO INPUT`, the bridge is running but no Pico packets are arriving. Usually the Mac has left the hotspot (often after sleeping) and joined eduroam, or its address on the hotspot changed and the Pico's `HOST_IP` is stale.

`firmware/setup-mac.sh` (included in the Mac bundle) installs mpremote, flashes MicroPython if the board is in BOOTSEL mode, writes `config.py` with this mapping, copies the firmware, starts the bridge, and shows live readings.

## 2. Run the bridge on the Mac

The Linux machine has a ready-to-copy archive with the bridge, Pico program, and the stable Pico 2 W MicroPython UF2 at `/tmp/bloomkeepers-mac-controller.tar.gz`. In a **Mac terminal**, run:

```sh
scp <user>@<pc-tailscale-ip>:/tmp/bloomkeepers-mac-controller.tar.gz ~/Downloads/
mkdir -p ~/bloomkeepers-controller
tar -xzf ~/Downloads/bloomkeepers-mac-controller.tar.gz -C ~/bloomkeepers-controller
cd ~/bloomkeepers-controller/bridge
npm ci
npm start
```

Node.js and npm must be installed on the Mac. Keep this terminal running. If macOS asks whether Node may accept incoming connections, allow it on this trusted network. The bridge listens for Pico UDP on port 41234 and serves the browser only on Mac localhost port 8787.

If the Pico is in BOOTSEL mode, Finder may show a drive called `RP2350` (or `RPI-RP2` on earlier boards). Confirm the board is a **Pico 2 W** before copying `RPI_PICO2_W-20260824-v1.29.0.uf2` from the extracted archive to that drive. It resets after flashing. If MicroPython is already installed and a serial device is present, skip flashing. The UF2 was downloaded from the [official Pico 2 W MicroPython release page](https://micropython.org/download/RPI_PICO2_W/).

## 3. Open the arcade in Mac bridge mode

Open **`http://<pc-tailscale-ip>:5173/?controller=mac`** in the Mac browser. The `controller=mac` switch tells the browser to connect to `ws://127.0.0.1:8787` on the Mac rather than to the Linux bridge. The arcade header shows `CONTROLLER NO INPUT` once the Mac bridge is reached, and `CONTROLLER CONNECTED` only while Pico packets are arriving.

Move the joystick. On the arcade menu, up/down changes the highlighted game. Press Attack to enter. In a short game, Attack starts or retries and Defend returns to the arcade. In Bloomkeepers, Attack starts; hold Defend + Ability for 1.5 seconds to return. Dew stays absent with the one-controller setup.

## 4. If the menu does not move

1. Check the Pico USB serial output with `DEBUG = True`: it should show its Wi-Fi address and changing `x`/`y` values. If it never connects, check SSID, password, and 2.4 GHz support.
2. Check `HOST_IP` against the Mac's current Wi-Fi address. The Mac and Pico need a route that permits UDP port 41234.
3. Check that `npm start` is still running on the Mac and that macOS firewall allowed Node's incoming UDP.
4. Check the arcade header. `CONTROLLER OFFLINE` means the browser cannot reach the Mac bridge; `CONTROLLER NO INPUT` means the bridge is reached but the Pico's UDP packets have not arrived in the last second or are invalid. `CONTROLLER CONNECTED` means packets are arriving.
5. If movement is reversed, change `INVERT_X` or `INVERT_Y` in the Pico config and restart the Pico.

This software path was tested with a local bridge and browser, but the physical Pico, Mac Wi-Fi route, and actual assembled controller have not been tested here.

## Playing over the USB cable instead of Wi-Fi

The firmware also prints every reading over USB as a `PKT {json}` line. If Wi-Fi is down, or the controller is plugged into the Mac anyway, run the USB script next to the bridge:

```sh
cd ~/bloomkeepers-controller && .venv/bin/python firmware/usb-bridge.py
```

It forwards each reading to the bridge's UDP port, so the game behaves exactly as it does over Wi-Fi. Close anything else holding the Pico's port first (mpremote, Thonny). This is how the controller ran at Gallery Night after the power bank died.
