#!/bin/sh
# The apply browser is headed (no headless fingerprint), so it needs an X display.
set -e
rm -f /tmp/.X99-lock # runs as pwuser; /tmp/.X11-unix is created in the Dockerfile
Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp &
export DISPLAY=:99
# Wait (up to ~10 s) for Xvfb's socket, so main.ts's Chromium probe can't start before the display exists.
i=0
while [ ! -S /tmp/.X11-unix/X99 ] && [ "$i" -lt 100 ]; do sleep 0.1; i=$((i + 1)); done
[ -S /tmp/.X11-unix/X99 ] || { echo "Xvfb did not start" >&2; exit 1; }
# exec: node becomes PID 1 and receives SIGTERM, so main.ts drains in-flight submits.
cd /app/worker
exec node --import tsx src/main.ts
