# Elfa Research API

Ask a question in plain English, such as "find people fed up with HubSpot who are thinking of switching", and a research agent finds the people who match. It searches social posts and the web, and answers with a short summary and a list of people. Each person comes with why they matter now and a link to the post.

Research works as a conversation. You ask a question, then refine it with follow-ups such as "which of them are founders?". Each follow-up builds on what the agent already found.

## Before you start

- **Base URL:** `https://api.elfa.ai`. Every route below starts with `/v3/research`.
- **API key:** send it in the `x-elfa-api-key` header. Your key needs research access. If a call returns `403`, ask your Elfa contact to turn it on.
- **Format:** send and receive JSON. Times are Unix seconds.

## How it works

A research job takes from 30 seconds to a few minutes, so the API works in two steps: you send a message, then you check back for the answer.

1. **Ask.** `POST /v3/research/sessions` with your question. This starts a *session* and returns at once. The agent works on your question in the background.
2. **Check back.** `GET /v3/research/sessions/{id}` every 2 to 5 seconds. While the agent works, `progress` shows short lines about what it is doing.
3. **Read the answer.** When the latest turn's `status` is no longer `queued` or `running`, read its `answer` and `results`.
4. **Follow up.** `POST /v3/research/sessions/{id}/messages` with your next message, then go back to step 2.

Each message you send, and the agent's work on it, is one *turn*. A session holds all its turns, oldest first.

## Endpoints

| Method and path | Body | Returns | What it does |
| --- | --- | --- | --- |
| `POST /v3/research/sessions` | `{"prompt": "..."}` | `202` | Starts a session with your first question. |
| `GET /v3/research/sessions/{id}` | none | `200` | Returns the session and all its turns. |
| `POST /v3/research/sessions/{id}/messages` | `{"prompt": "..."}` | `202` | Sends a follow-up. You can send one only after the current turn has ended. |
| `POST /v3/research/sessions/{id}/cancel` | none | `200` or `202` | Stops the current turn. |

Every endpoint returns the whole session:

```json
{
  "id": "7dbe36f1-f75a-4ef3-af2c-14b8f23ca580",
  "status": "answered",
  "createdAt": 1796751446,
  "turns": [ { "...": "one object per turn, see Reading a turn" } ]
}
```

`status` is the status of the latest turn.

A `prompt` is 3 to 4,000 characters. Send no other fields.

A session belongs to the API key that created it. Other keys get `404` for it.

## Quick start

This example uses `curl` and `jq`.

```bash
export ELFA_API_KEY=...   # your Elfa API key
B=https://api.elfa.ai/v3/research/sessions

# 1. Ask a question
S=$(curl -s -X POST "$B" \
  -H "x-elfa-api-key: $ELFA_API_KEY" -H 'Content-Type: application/json' \
  -d '{"prompt": "Find people fed up with HubSpot or thinking of switching CRM in the last 14 days."}' \
  | jq -r .id)

# 2. Check back until the turn ends
while :; do
  J=$(curl -s -H "x-elfa-api-key: $ELFA_API_KEY" "$B/$S")
  st=$(jq -r .status <<<"$J"); echo "$st"
  [[ $st == queued || $st == running ]] || break
  sleep 5
done

# 3. Read the answer and the people found
jq '.turns[-1] | {status, answer, results}' <<<"$J"

# 4. Follow up in the same session, then repeat step 2
curl -s -X POST "$B/$S/messages" \
  -H "x-elfa-api-key: $ELFA_API_KEY" -H 'Content-Type: application/json' \
  -d '{"prompt": "Which of them are founders or work at companies under 50 people?"}'
```

## Turn status

A turn is in progress while it is `queued` or `running`. Every other status means it has ended, and you can send a follow-up.

| Status | Meaning | What to do |
| --- | --- | --- |
| `queued` | Waiting to start. At busy times this can take a little while. | Keep checking. |
| `running` | The agent is working. `progress` shows what it is doing. | Keep checking, or cancel. |
| `answered` | Done. `answer` and `results` are ready. `results` can be empty if nothing matched. | Read the turn, or follow up. |
| `needs_input` | The question was too broad to search. `answer` holds a few numbered questions. | Answer them with a follow-up. |
| `stopped_limit` | The turn ran out of time or budget before it finished. It returns what it found so far. | Read the partial answer, or ask a narrower question. |
| `cancelled` | You cancelled the turn. Any results it found before stopping are kept. | Follow up if you want. |
| `interrupted` | The turn was interrupted on our side. | Send the message again. |
| `failed` | An error ended the turn. `error` has a `code` and `message`. | Send the message again. If it fails again, contact Elfa. |

## Reading a turn

Read the last item in `turns`.

| Field | What it holds |
| --- | --- |
| `id`, `seq` | The turn's id, and its number in the session (1 for the first). |
| `status` | See [Turn status](#turn-status). |
| `stoppedLimit` | For `stopped_limit` only: which limit was reached (`time`, `cost`, `steps` or `reads`). |
| `prompt` | The message that started the turn. |
| `progress` | While the turn is in progress: `activity`, a list of `{ "label": "...", "done": true }` lines, one for each thing the agent did, oldest first. `null` once the turn has ended. Use it for display only. |
| `answer` | A short written answer, or the agent's questions when `status` is `needs_input`. |
| `results` | The people found. See below. |
| `error` | For `failed` only: `{ "code": "...", "message": "..." }`. |
| `summary` | Details about the finished turn. `summary.durationMs` is how long it took. |
| `createdAt`, `finishedAt` | When the turn started, and when it ended. |

### Results

Each item in `results` is one person and one post:

| Field | What it holds |
| --- | --- |
| `signal` | What the person shows, as a short label such as `switching`, `complaining` or `moving_soon`. |
| `confidence` | How sure the agent is, from 0 to 1. |
| `about` | The products, companies or topics the post is about. |
| `whyNow` | One or two sentences on why this person matters now. |
| `author` | `name`, `handle`, `profileUrl` and `headline` (title and company, where the source gives them). Any of them can be `null`. |
| `source` | Where the post is, such as `x`, `reddit` or `linkedin`. |
| `url` | A link to the post. |
| `postedAt` | When the post was published. |
| `rating` | For reviews only: the star rating. |

Every result links to a real post the agent read. The answer and `whyNow` are written in the agent's own words and do not copy post text. To read what the person wrote, open `url`.

### Follow-ups

- A follow-up that narrows the list, such as "only the founders", returns the narrowed list in its own `results`.
- A follow-up that does not change the list, such as "thanks" or "why is the second one there?", returns an `answer` and an empty `results`. The earlier turn's results still apply.
- Use a new session for an unrelated question.

## Cancelling

`POST /v3/research/sessions/{id}/cancel` stops the current turn:

- A `queued` turn ends `cancelled` at once, and you get `200`.
- A `running` turn finishes the step it is on, then writes up what it found and ends `cancelled`. You get `202`. This usually takes 10 to 30 seconds, so keep checking until the status changes.

You cannot change a turn's direction while it runs. To steer, cancel the turn, wait for it to end, then send a follow-up. The follow-up builds on what the cancelled turn found.

## Limits

- A turn stops after 20 minutes, or when it reaches its research budget. It then ends `stopped_limit` with what it found so far.
- You can make up to 60 requests a minute to these endpoints with one key. Checking back every 2 to 5 seconds stays well inside this.
- One turn at a time per session: a follow-up sent while a turn is in progress returns `409`.

## Errors

Errors return `{ "code", "message", "details", "errorId", "requestId" }`. Include `requestId` when you report a problem.

| Status | When |
| --- | --- |
| `400` | The body is not valid: the prompt is shorter than 3 or longer than 4,000 characters, or there is an extra field. `details` names the field. |
| `401` | The API key is missing or not valid. |
| `403` | The key does not have research access. Ask your Elfa contact. |
| `404` | The session does not exist, or it belongs to another key. |
| `409` | `details.reason` says why. `turn_running`: a turn is still in progress, so wait for it or cancel it. `turn_not_open`: you sent a cancel, but nothing is in progress. |
| `429` | Too many requests. Wait a few seconds and try again. |

## Writing good questions

- Name who you want and what they show: "people who say they just moved to San Francisco", not "good leads". A question that is too broad ends `needs_input`.
- Give a time window, such as "in the last 14 days".
- Say what makes a strong result, such as role, company size or location, and how many people you want.
- Start broad, then narrow with follow-ups, for example "Which of them are founders?".
