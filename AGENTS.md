# Agent instructions

This repo is a chat app for Elfa's research API: `index.html` (the page) and `server.mjs` (a local server that adds the API key and forwards `/api/*` to `https://api.elfa.ai/v3/research/*`). It has no dependencies.

## Set it up for the user

The user does not need to create `.env` or give you the key: the page asks for it. Do not ask for the key in chat, and do not wait for the user before starting the app.

1. Run `sh setup.sh` in the background (it keeps running while the app is in use). It checks Node, gets the latest code, starts the server on the first free port from 5620, and opens the page in the browser.
2. When it prints `Elfa Research is running: http://localhost:<port>`, tell the user: the page is open; paste your Elfa API key there the first time, then ask a question.
3. If it prints that Node.js is missing or too old, tell the user to install the LTS version from https://nodejs.org and run the setup again.

Never print the key, echo it into a command, or commit `.env` (it is in `.gitignore`).

If a request in the app fails with `403`, the key lacks research access: the user must ask their Elfa contact. Do not try another key.

## Changing the app

Keep it dependency-free: plain HTML, CSS and JavaScript in `index.html`, Node built-ins in `server.mjs`. The key must never reach the page.
