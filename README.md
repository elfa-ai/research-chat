# Elfa Research

A small chat app for Elfa's research API. Ask a question such as "find people on X fed up with HubSpot", and a research agent searches posts and accounts, then answers with a list of people, why each one matters now, and a link to their post.

It runs on your own computer. Your API key stays on your computer: the page talks to a small local server, and that server adds the key when it calls Elfa.

## What you need

- [Node.js](https://nodejs.org) 18 or later. Check with `node --version`.
- An Elfa API key with research access. Ask your Elfa contact to turn it on for your key.

Nothing else: the app has no packages to install.

## Set it up

1. Get the code:

   ```bash
   git clone https://github.com/elfa-ai/research-chat.git
   cd research-chat
   ```

2. Put your key in a file named `.env` in this folder:

   ```bash
   cp .env.example .env
   ```

   Then open `.env` and replace `your-key-here` with your key.

3. Check the key:

   ```bash
   node server.mjs --check
   ```

   It prints `OK: the key works and has research access.` If it prints something else, see [When something goes wrong](#when-something-goes-wrong).

4. Start the app:

   ```bash
   node server.mjs
   ```

5. Open <http://localhost:5620> in your browser.

To stop it, press Ctrl+C in the terminal. To run it again later, repeat steps 4 and 5.

## Set it up with a coding agent

If you use a coding agent such as Claude Code, Codex or Cursor, paste this prompt and give it your key when it asks:

```text
Clone https://github.com/elfa-ai/research-chat and follow its AGENTS.md to set it up and start it. Ask me for my Elfa API key.
```

## How to use it

- **Ask a question.** Each message starts one research turn. A turn usually takes 30 seconds to 5 minutes, and the page shows that it is working.
- **Follow up.** Messages in the same chat build on what it already found, for example "Which of them are founders?". Use **New chat** for an unrelated question.
- **Answer its questions.** If a question is too broad, the agent replies with a few questions instead of results. Answer them in the chat.
- **Read the results.** Each result shows the kind of signal (such as `switching` or `complaining`), a confidence from 0 to 1, what it is about, the author, why it matters now, and a link to the post.
- **Cancel.** **Cancel** stops a running turn. Results it found before the stop are kept.
- **Table and CSV.** Under each set of results, switch between **Cards** and **Table**. Click a column header in the table to sort by it. **Download CSV** saves the rows on screen, in the current order, for a spreadsheet or CRM.
- **Filter.** Above the results, type in the box to keep only results whose name, handle, signal, topic or reason contains the text, or click a signal chip such as `switching (3)` to keep that signal (click it again to clear). Text and chip combine, and the page shows "N of M" while filtered.

Past chats are listed on the left. The list is saved in this browser only.

### Writing good questions

- Name who you want and the signal: "people who say they just moved to San Francisco", not "good leads".
- Give a time window, such as "in the last 14 days".
- Say what makes a strong result (role, company size, place) and how many you want.
- Narrow with follow-ups instead of writing one long question.

## When something goes wrong

The error shows under the message box.

| Message | What to do |
| --- | --- |
| `No API key` when starting | Check that `.env` is in this folder and has the line `ELFA_API_KEY=<your key>`. |
| `Port 5620 is in use` | Run `node server.mjs --port 5621` and open <http://localhost:5621>. |
| `401` | The key is wrong or was revoked. Check `.env`, then restart the app. |
| `403` | The key does not have research access yet. Ask your Elfa contact. |
| `404` on an old chat | The chat was made with another key. Remove it from the list. |
| `409` | A turn is still running. Wait for it, or press Cancel. |
| A turn ends "Failed" | Send the message again. If it keeps failing, send your Elfa contact the time it happened. |

## Use the API directly

The app calls four routes on `https://api.elfa.ai`, each with your key in the `x-elfa-api-key` header:

| Route | What it does |
| --- | --- |
| `POST /v3/research/sessions` with `{"prompt": "..."}` | Starts a chat. Returns its `id`. |
| `GET /v3/research/sessions/:id` | Returns the chat with every turn. Poll it every few seconds until the last turn's `status` is no longer `queued` or `running`. |
| `POST /v3/research/sessions/:id/messages` with `{"prompt": "..."}` | Sends a follow-up. |
| `POST /v3/research/sessions/:id/cancel` | Stops the running turn. |

This API is in early access and its responses may change.
