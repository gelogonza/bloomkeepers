"""Bloomkeepers controller for Raspberry Pi Pico 2 W (MicroPython).

Install this and a filled-in config.py on each board. One board uses PLAYER=1,
the other PLAYER=2. Keep the stick untouched during the first second of boot.
"""

import network
import socket
import time
import ujson
from machine import ADC, Pin

import config


PORT = 41234
SEND_INTERVAL_MS = 33
DEBOUNCE_MS = 20
DEADZONE = 0.12

if config.PLAYER not in (1, 2):
    raise ValueError("PLAYER must be 1 or 2")

def configured_pin(name, default, allowed):
    value = getattr(config, name, default)
    if type(value) is not int or value not in allowed:
        raise ValueError(name + " is not a supported GPIO pin")
    return value


stick_x = ADC(Pin(configured_pin("STICK_X_PIN", 26, (26, 27, 28))))
stick_y = ADC(Pin(configured_pin("STICK_Y_PIN", 27, (26, 27, 28))))


class Button:
    def __init__(self, gpio):
        self.pin = Pin(gpio, Pin.IN, Pin.PULL_UP)
        self.stable = self.pin.value()
        self.last_raw = self.stable
        self.changed_at = time.ticks_ms()

    def pressed(self, now):
        raw = self.pin.value()
        if raw != self.last_raw:
            self.last_raw = raw
            self.changed_at = now
        if time.ticks_diff(now, self.changed_at) >= DEBOUNCE_MS:
            self.stable = raw
        return self.stable == 0


button_pins = (
    configured_pin("ATTACK_PIN", 14, range(23)),
    configured_pin("DEFEND_PIN", 13, range(23)),
    configured_pin("ABILITY_PIN", 12, range(23)),
)
if len(set(button_pins)) != 3:
    raise ValueError("Button GPIO pins must be different")
attack = Button(button_pins[0])
defend = Button(button_pins[1])
ability = Button(button_pins[2])
stick_click = Button(configured_pin("STICK_CLICK_PIN", 15, range(23)))


def calibrate_center():
    # The stick must be released while these samples are taken.
    total_x = 0
    total_y = 0
    for _ in range(32):
        total_x += stick_x.read_u16()
        total_y += stick_y.read_u16()
        time.sleep_ms(20)
    return total_x // 32, total_y // 32


def axis(value, center, invert):
    span = (65535 - center) if value >= center else center
    if span == 0:
        return 0.0
    scaled = (value - center) / span
    if invert:
        scaled = -scaled
    magnitude = abs(scaled)
    if magnitude < DEADZONE:
        return 0.0
    # Remove the dead zone while retaining full speed at the ends.
    result = (magnitude - DEADZONE) / (1.0 - DEADZONE)
    if result > 1.0:
        result = 1.0
    return round(result if scaled > 0 else -result, 3)


# Wi-Fi never blocks the loop: the controller keeps reporting over USB while Wi-Fi is down
# or absent, and retries joining every 15 seconds in the background.
WIFI_RETRY_MS = 15000
wifi_attempt = None
wifi_reported = False


def wifi_ready(wlan, now):
    global wifi_attempt, wifi_reported
    if wlan.isconnected():
        if not wifi_reported:
            print("Wi-Fi connected:", wlan.ifconfig()[0])
            wifi_reported = True
        return True
    wifi_reported = False
    if wifi_attempt is None or time.ticks_diff(now, wifi_attempt) >= WIFI_RETRY_MS:
        if wifi_attempt is not None:
            print("Wi-Fi unavailable; retrying")
            wlan.disconnect()
        print("Connecting to Wi-Fi...")
        wlan.active(True)
        if config.WIFI_PASSWORD:
            wlan.connect(config.WIFI_SSID, config.WIFI_PASSWORD)
        else:
            wlan.connect(config.WIFI_SSID)
        wifi_attempt = now
    return False


center_x, center_y = calibrate_center()
print("Joystick center:", center_x, center_y)
# SWAP_XY: the stick is mounted turned 90 degrees, so its X pin reads up/down.
SWAP_XY = getattr(config, "SWAP_XY", False)


def horizontal():
    if SWAP_XY:
        return stick_y.read_u16(), center_y
    return stick_x.read_u16(), center_x


def vertical():
    if SWAP_XY:
        return stick_x.read_u16(), center_x
    return stick_y.read_u16(), center_y


# SIDEWAYS_CLICK: workaround for a dead left/right axis. While the stick is
# clicked in, up moves right and down moves left. A working axis still wins.
SIDEWAYS_CLICK = getattr(config, "SIDEWAYS_CLICK", False)


def direction(clicked):
    x = axis(*horizontal(), config.INVERT_X)
    y = axis(*vertical(), config.INVERT_Y)
    if SIDEWAYS_CLICK and clicked and x == 0 and y != 0:
        return -y, 0.0
    return x, y


wlan = network.WLAN(network.STA_IF)
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
destination = (config.HOST_IP, PORT)
last_debug = time.ticks_ms()

# USB_SERIAL: also print every reading over USB as "PKT {json}", so a Mac script
# (firmware/usb-bridge.py) can forward it when the controller is plugged in instead of on Wi-Fi.
USB_SERIAL = getattr(config, "USB_SERIAL", True)

while True:
    now = time.ticks_ms()
    online = wifi_ready(wlan, now)
    click = stick_click.pressed(now)
    x, y = direction(click)
    packet = {
        "player": config.PLAYER,
        "x": x,
        "y": y,
        "attack": attack.pressed(now),
        "defend": defend.pressed(now),
        "ability": ability.pressed(now),
    }
    data = ujson.dumps(packet)
    if online:
        try:
            sock.sendto(data.encode(), destination)
        except OSError as exc:
            print("UDP send failed:", exc)
    if USB_SERIAL:
        print("PKT", data)

    if config.DEBUG and time.ticks_diff(now, last_debug) >= 1000:
        print(packet, "stick click:", click, "wifi:", online)
        last_debug = now
    time.sleep_ms(SEND_INTERVAL_MS)
