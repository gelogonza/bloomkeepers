#!/usr/bin/env bash
# Serve the game over Tailscale so another of your devices (e.g. the Mac) can open it.
#   npm run remote          start in the background (survives closing SSH)
#   npm run remote:stop     stop it
#   npm run remote:status   show whether it is running and the URL
set -euo pipefail
cd "$(dirname "$0")/.."
PIDFILE=.remote-vite.pid
LOG=.remote-vite.log
PORT=5173

running() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }
ip() { tailscale ip -4 2>/dev/null | head -1; }

case "${1:-start}" in
  start)
    if running; then echo "Already running: http://$(ip):$PORT/?controller=mac"; exit 0; fi
    IP="$(ip)"; [ -n "$IP" ] || { echo "Tailscale is not up. Run: sudo tailscale up"; exit 1; }
    [ -d node_modules ] || npm ci
    nohup npx vite --host "$IP" --port "$PORT" --strictPort > "$LOG" 2>&1 &
    echo $! > "$PIDFILE"
    for _ in $(seq 20); do curl -sf -o /dev/null "http://$IP:$PORT/" && break; sleep 0.5; done
    if curl -sf -o /dev/null "http://$IP:$PORT/"; then
      echo "Game running. On the Mac open: http://$IP:$PORT/?controller=mac"
      echo "(Start the bridge on the Mac too: cd ~/bloomkeepers-controller/bridge && node server.mjs)"
    else echo "Failed to start; see $LOG"; cat "$LOG"; exit 1; fi ;;
  stop)
    if running; then pkill -P "$(cat "$PIDFILE")" 2>/dev/null || true; kill "$(cat "$PIDFILE")" 2>/dev/null || true; echo "Stopped."
    else echo "Not running."; fi
    rm -f "$PIDFILE" ;;
  status)
    if running; then echo "Running: http://$(ip):$PORT/?controller=mac"; else echo "Not running."; fi ;;
  *) echo "Usage: $0 [start|stop|status]"; exit 1 ;;
esac
