"""Copy to config.py on each Pico 2 W, then fill in local values."""

WIFI_SSID = "your-2.4-ghz-network"
WIFI_PASSWORD = "your-password"  # Set to "" for an open network
HOST_IP = "192.168.1.100"  # LAN IPv4 address of the computer running the bridge
PLAYER = 1                 # 1 = Ember; use 2 on the other controller

# Reverse an axis if the character moves opposite the stick on your assembled unit.
INVERT_X = False
INVERT_Y = False

# Print readings and connection status over USB while testing.
DEBUG = False
