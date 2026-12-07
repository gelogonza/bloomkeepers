"""Copy to config.py on each Pico 2 W, then fill in local values."""

WIFI_SSID = "your-2.4-ghz-network"
WIFI_PASSWORD = "your-password"  # Set to "" for an open network
HOST_IP = "192.168.1.100"  # LAN IPv4 address of the computer running the bridge
PLAYER = 1                 # 1 = Ember; use 2 on the other controller

# GPIO numbers, not physical pin numbers. Change these if the assembled
# controller is wired to different pins; use the Pico REPL to identify them.
STICK_X_PIN = 26            # Analog pins: 26, 27, or 28
STICK_Y_PIN = 27
ATTACK_PIN = 14             # Button pins: 0 through 22, each distinct
DEFEND_PIN = 13
ABILITY_PIN = 12
STICK_CLICK_PIN = 15        # Used for diagnostics; may also be an action pin

# Reverse an axis if the character moves opposite the stick on your assembled unit.
INVERT_X = False
INVERT_Y = False
# Set True if the stick is mounted turned 90 degrees (up/down moves x).
# Swapping happens first; INVERT_X/INVERT_Y then apply to the on-screen axes.
SWAP_XY = False
# Workaround for a dead left/right axis: hold the stick click and push up for
# right, down for left. Use a separate pin for ABILITY_PIN when this is on.
SIDEWAYS_CLICK = False

# Print readings and connection status over USB while testing.
DEBUG = False
