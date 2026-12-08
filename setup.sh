#!/bin/sh
# Sets up and starts Elfa Research, then opens it in the browser. Run it again any time to
# start the app. The page asks for your API key the first time.
#
#   sh setup.sh
set -u
cd "$(dirname "$0")" || exit 1

say() { printf '%s\n' "$*"; }
open_url() {
  if [ "$(uname)" = Darwin ]; then open "$1"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1
  else say "Open $1 in your browser."; fi
}

if ! command -v node >/dev/null 2>&1; then
  say "Node.js is not installed. Install the LTS version from https://nodejs.org, then run: sh setup.sh"
  open_url https://nodejs.org
  exit 1
fi
major=$(node -p 'process.versions.node.split(".")[0]')
if [ "$major" -lt 18 ]; then
  say "Node.js $(node --version) is too old. Install the LTS version from https://nodejs.org, then run: sh setup.sh"
  open_url https://nodejs.org
  exit 1
fi

if [ -d .git ]; then
  git pull --ff-only --quiet 2>/dev/null || say "Could not get the latest version; starting the one you have."
fi

# Already running? Open it instead of starting a second copy.
for port in 5620 5621 5622 5623 5624; do
  if curl -s --max-time 2 "http://localhost:$port/setup" 2>/dev/null | grep -q hasKey; then
    say "Elfa Research is already running: http://localhost:$port"
    open_url "http://localhost:$port"
    exit 0
  fi
done

for port in 5620 5621 5622 5623 5624; do
  node server.mjs --port "$port" &
  pid=$!
  tries=0
  while [ $tries -lt 20 ]; do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    # Only this app answers /setup with hasKey, so another program on the port does not count.
    if curl -s --max-time 1 "http://localhost:$port/setup" 2>/dev/null | grep -q hasKey; then
      trap 'kill "$pid" 2>/dev/null; exit 0' INT TERM
      say ""
      say "Elfa Research is running: http://localhost:$port"
      say "The first time, paste your Elfa API key on the page. Press Ctrl+C here to stop."
      open_url "http://localhost:$port"
      wait "$pid"
      exit $?
    fi
    tries=$((tries + 1))
    sleep 0.25
  done
  kill "$pid" 2>/dev/null
done
say "Could not start the app: ports 5620 to 5624 are all in use."
exit 1
