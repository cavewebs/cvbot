#!/bin/sh
# The apply browser is headed (no headless fingerprint), so it needs an X display.
set -e
rm -f /tmp/.X99-lock # runs as pwuser; /tmp/.X11-unix is created in the Dockerfile
Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp &
export DISPLAY=:99
# exec: node becomes PID 1 and receives SIGTERM, so main.ts drains in-flight submits.
cd /app/worker
exec node --import tsx src/main.ts
