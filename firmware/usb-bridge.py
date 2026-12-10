"""Play with the controller plugged in by USB instead of over Wi-Fi.

Reads the "PKT {json}" lines the Pico prints over USB (firmware main.py, USB_SERIAL = True) and
forwards each one to the bridge's UDP port, exactly as the Pico would over Wi-Fi. Run it on the Mac
next to the normal bridge (node server.mjs), using the bundle's Python, which already has pyserial:

    cd ~/bloomkeepers-controller && .venv/bin/python firmware/usb-bridge.py

Close anything else holding the Pico's port first (mpremote, Thonny). Ctrl-C stops it.
"""
import glob
import socket
import sys
import time

import serial  # pyserial, installed with mpremote

BRIDGE = ("127.0.0.1", 41234)


def find_port():
    ports = sorted(glob.glob("/dev/cu.usbmodem*")) + sorted(glob.glob("/dev/ttyACM*"))
    return ports[0] if ports else None


def main():
    out = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    waiting = False
    while True:
        port = find_port()
        if not port:
            if not waiting:
                print("Waiting for the Pico on USB…")
                waiting = True
            time.sleep(1)
            continue
        waiting = False
        try:
            with serial.Serial(port, 115200, timeout=1) as pico:
                print("Reading the controller on", port, "→ bridge UDP", BRIDGE[1])
                sent, shown = 0, time.monotonic()
                while True:
                    line = pico.readline().decode(errors="ignore").strip()
                    if line.startswith("PKT "):
                        out.sendto(line[4:].encode(), BRIDGE)
                        sent += 1
                    elif line:
                        print("Pico:", line)
                    if time.monotonic() - shown >= 5:
                        print(f"{sent} readings forwarded in the last 5 s" if sent else
                              "No readings from the Pico yet. Is the new main.py on it? (see the README steps)")
                        sent, shown = 0, time.monotonic()
        except (serial.SerialException, OSError) as exc:
            print("Lost the Pico:", exc)
            time.sleep(1)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(0)
