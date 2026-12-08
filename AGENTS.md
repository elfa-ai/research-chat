# Agent instructions

This repo is a chat app for Elfa's research API: `index.html` (the page) and `server.mjs` (a local server that adds the API key and forwards `/api/*` to `https://api.elfa.ai/v3/research/*`). It has no dependencies.

## Set it up for the user

1. Check that `node --version` is 18 or later. If Node is missing or older, tell the user to install the current LTS from https://nodejs.org and stop.
2. Start the server in the background: `node server.mjs`. It starts without a key. If port 5620 is in use, add `--port <free port>`.
3. Check it: `curl -s -o /dev/null -w '%{http_code}' http://localhost:5620/` must print `200`.
4. Open `http://localhost:<port>` in the user's browser (`open` on macOS, `xdg-open` on Linux, `start` on Windows). Do not stop to wait for the user.
5. If `.env` exists, run `node server.mjs --check` and tell the user its message. If it does not exist, the page asks for the key: tell the user to paste it there. The page checks the key with Elfa and saves it in `.env`. Never ask for the key in chat, print it, echo it into a command, or commit `.env` (it is in `.gitignore`).
6. Tell the user the URL, that they can ask a question once the key is saved, and how to stop the server.

If a request in the app fails with `403`, the key lacks research access: the user must ask their Elfa contact. Do not try another key.

## Changing the app

Keep it dependency-free: plain HTML, CSS and JavaScript in `index.html`, Node built-ins in `server.mjs`. The key must never reach the page.
