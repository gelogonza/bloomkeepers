#!/usr/bin/env bash
# One-shot Mac setup: flash MicroPython if needed, install the controller
# firmware + config on the Pico 2 W, start the bridge, and show live readings.
# Run from the extracted bundle folder:  ./setup-mac.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
UF2="$HERE/RPI_PICO2_W-20260824-v1.29.0.uf2"
VENV="$HERE/.venv"
GAME_URL="${GAME_URL:-http://<pc-tailscale-ip>:5173/?controller=mac}"  # set GAME_URL to the PC's Tailscale address (tailscale ip -4 on the PC)

# Current assembled controller: blue=GP16, white=GP17, green=GP18, stick click=GP19.
# Stick is mounted turned 90 degrees: swap axes, then flip vertical so up = -1.
ATTACK_PIN=16; DEFEND_PIN=17; ABILITY_PIN=18; STICK_CLICK_PIN=19

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m!! %s\033[0m\n' "$*" >&2; exit 1; }

command -v python3 >/dev/null || die "python3 not found. Run: xcode-select --install"
command -v npm >/dev/null || die "Node.js/npm not found. Install from https://nodejs.org (LTS), then rerun."

say "Installing mpremote (Pico file tool) into $VENV"
[ -x "$VENV/bin/mpremote" ] || { python3 -m venv "$VENV" && "$VENV/bin/pip" install -q mpremote; }
MP="$VENV/bin/mpremote"

serial_port() { ls /dev/cu.usbmodem* 2>/dev/null | head -1 || true; }
boot_volume() { for v in /Volumes/RP2350 /Volumes/RPI-RP2; do [ -d "$v" ] && { echo "$v"; return 0; }; done; return 0; }

flash_uf2() {
  local vol="$1"
  grep -q "RP2350" "$vol/INFO_UF2.TXT" 2>/dev/null || die "$vol is not a Pico 2 (RP2350). Wrong board? Not flashing."
  say "Flashing MicroPython to $vol (board resets afterwards)"
  cp "$UF2" "$vol/"
  for _ in $(seq 30); do [ -n "$(serial_port)" ] && break; sleep 1; done
  [ -n "$(serial_port)" ] || die "Pico did not come back after flashing. Unplug and replug it (without BOOTSEL), then rerun."
  sleep 2
}

say "Looking for the Pico"
for i in $(seq 60); do [ -n "$(boot_volume)" ] || [ -n "$(serial_port)" ] && break
  [ "$i" = 1 ] && echo "Plug the Pico in by USB (data cable). If it has never been flashed, hold BOOTSEL while plugging it in."
  sleep 1; done
VOL="$(boot_volume)"
if [ -n "$VOL" ]; then flash_uf2 "$VOL"
elif [ -n "$(serial_port)" ]; then
  PORT="$(serial_port)"
  echo "Found USB serial device: $PORT"
  HOLDERS="$(lsof -t "$PORT" 2>/dev/null || true)"
  if [ -n "$HOLDERS" ]; then
    echo "These programs already have the Pico open, so nothing else can talk to it:"
    ps -o pid=,comm= -p $(echo $HOLDERS | tr ' ' ',') || true
    die "Close them (quit Thonny / VS Code Pico panel / any 'screen' window, or: kill $HOLDERS), then rerun."
  fi
  echo "Checking it runs MicroPython (up to 20 s)..."
  "$MP" connect "$PORT" exec "import sys; print(sys.implementation.name)" > "$HERE/probe.log" 2>&1 &
  PROBE=$!
  for _ in $(seq 20); do kill -0 $PROBE 2>/dev/null || break; sleep 1; done
  if kill -0 $PROBE 2>/dev/null; then
    kill $PROBE 2>/dev/null || true
    die "The Pico didn't answer. Unplug it, plug it back in (no BOOTSEL), and rerun. If it repeats, unplug, hold BOOTSEL, plug in, and rerun to reflash."
  fi
  if ! grep -q micropython "$HERE/probe.log"; then
    cat "$HERE/probe.log"
    die "Pico found but it isn't running MicroPython. Unplug it, hold BOOTSEL, plug it back in, and rerun."
  fi
  echo "MicroPython already installed; skipping flash."
else die "No Pico found. Check the cable (some are charge-only)."; fi

say "Wi-Fi for the Pico (must be 2.4 GHz and the SAME network the Mac is on)"
echo "Campus eduroam won't work for the Pico. An iPhone hotspot with 'Maximize Compatibility' ON is easiest; join the Mac to it too."
read -r -p "Wi-Fi name (SSID): " SSID
read -r -s -p "Wi-Fi password (Enter if open): " PASS; echo
DEFAULT_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
read -r -p "This Mac's IP on that network [${DEFAULT_IP:-unknown}]: " HOST_IP
HOST_IP="${HOST_IP:-$DEFAULT_IP}"
[ -n "$HOST_IP" ] || die "Need the Mac's Wi-Fi IP (System Settings > Wi-Fi > Details)."

CFG="$HERE/firmware/config.py"
SSID="$SSID" PASS="$PASS" HOST_IP="$HOST_IP" python3 - "$CFG" <<PY
import os, sys
e = os.environ
open(sys.argv[1], "w").write(f'''WIFI_SSID = {e["SSID"]!r}
WIFI_PASSWORD = {e["PASS"]!r}
HOST_IP = {e["HOST_IP"]!r}
PLAYER = 1
STICK_X_PIN = 26
STICK_Y_PIN = 27
ATTACK_PIN = $ATTACK_PIN
DEFEND_PIN = $DEFEND_PIN
ABILITY_PIN = $ABILITY_PIN
STICK_CLICK_PIN = $STICK_CLICK_PIN
INVERT_X = False
INVERT_Y = True
SWAP_XY = True
SIDEWAYS_CLICK = False
DEBUG = True
''')
PY

say "Copying firmware to the Pico (keep the joystick centered; it calibrates on boot)"
"$MP" connect "$(serial_port)" cp "$HERE/firmware/main.py" :main.py + cp "$CFG" :config.py + reset
sleep 3

say "Starting the bridge"
( cd "$HERE/bridge" && npm ci --silent >/dev/null && exec node server.mjs ) > "$HERE/bridge.log" 2>&1 &
BRIDGE=$!
trap 'kill $BRIDGE 2>/dev/null' EXIT
sleep 2; kill -0 $BRIDGE 2>/dev/null || { cat "$HERE/bridge.log"; die "Bridge failed to start."; }
echo "Bridge running (log: $HERE/bridge.log). Allow Node incoming connections if macOS asks."

say "Open in your browser:  $GAME_URL"
echo "Blue = attack/select, white = defend/back, green = ability."
echo "Live Pico readings below (one line per second). Press buttons and watch attack/defend/ability flip to True."
echo "Ctrl-] stops watching; Ctrl-C then stops the bridge."
"$MP" resume repl || true
echo "Bridge still running. Press Ctrl-C to stop it."
wait $BRIDGE
