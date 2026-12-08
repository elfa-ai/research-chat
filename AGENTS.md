# Agent instructions

This repo is a chat app for Elfa's research API: `index.html` (the page) and `server.mjs` (a local server that adds the API key and forwards `/api/*` to `https://api.elfa.ai/v3/research/*`). It has no dependencies.

## Set it up for the user

1. Check that `node --version` is 18 or later. If Node is missing or older, tell the user to install the current LTS from https://nodejs.org and stop.
2. If `.env` does not exist, ask the user for their Elfa API key, then write `.env` with the single line `ELFA_API_KEY=<key>`. Never print the key, echo it into a command, or commit `.env` (it is in `.gitignore`).
3. Run `node server.mjs --check`. It must print `OK: ...`; otherwise show the user its message and stop.
4. Start the server in the background: `node server.mjs`. If port 5620 is in use, add `--port <free port>`.
5. Check it: `curl -s -o /dev/null -w '%{http_code}' http://localhost:5620/` must print `200`.
6. Tell the user to open `http://localhost:<port>`, and how to stop the server.

If a request in the app fails with `403`, the key lacks research access: the user must ask their Elfa contact. Do not try another key.

## Changing the app

Keep it dependency-free: plain HTML, CSS and JavaScript in `index.html`, Node built-ins in `server.mjs`. The key must never reach the page.
