#!/usr/bin/env node
// Chat UI for Elfa research sessions. Serves index.html and passes /api/* to
// <base>/v3/research/* with your API key added, so the key never reaches the page.
//
//   node server.mjs                      # key from ELFA_API_KEY, else from .env here, else asked for on the page
//   node server.mjs --port 5620 --base https://api.elfa.ai
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const base = flag("base", "https://api.elfa.ai").replace(/\/$/, "");
const port = Number(flag("port", "5620"));

const readKey = () => {
  if (process.env.ELFA_API_KEY) return process.env.ELFA_API_KEY.trim();
  try {
    const line = readFileSync(join(here, ".env"), "utf8")
      .split("\n")
      .find((l) => l.startsWith("ELFA_API_KEY="));
    return line?.slice("ELFA_API_KEY=".length).trim().replace(/^["']|["']$/g, "") || undefined;
  } catch {
    return undefined;
  }
};
let key = readKey();

// One call with a session id that cannot exist. 404 means the key works and has research
// access; 401 and 403 mean it does not.
const checkKey = async (candidate) => {
  const verdicts = {
    404: [true, "OK: the key works and has research access."],
    401: [false, "The key is wrong or revoked (401)."],
    403: [false, "The key works but has no research access (403). Ask your Elfa contact to turn it on."],
  };
  try {
    const response = await fetch(`${base}/v3/research/sessions/00000000-0000-4000-8000-000000000000`, {
      headers: { "x-elfa-api-key": candidate },
      signal: AbortSignal.timeout(15_000),
    });
    const [ok, message] = verdicts[response.status] ?? [false, `Unexpected answer from ${base}: ${response.status}`];
    return { ok, message };
  } catch (error) {
    return { ok: false, message: `Could not reach ${base}: ${error.message}` };
  }
};

if (args.includes("--check")) {
  if (!key) {
    console.log("No API key yet. Start the app with `node server.mjs` and paste it on the page, or put ELFA_API_KEY=<your key> in .env.");
    process.exit(1);
  }
  const { ok, message } = await checkKey(key);
  console.log(message);
  process.exit(ok ? 0 : 1);
}

const page = join(here, "index.html");

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(readFileSync(page));
      return;
    }
    // The page asks for the key when there is none. A JSON body and a same-origin check keep
    // other websites from setting a key through the browser.
    if (url.pathname === "/setup") {
      if (req.method === "GET") return json(res, 200, { hasKey: Boolean(key) });
      const origin = req.headers.origin;
      if (req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/json") ||
          (origin && origin !== `http://localhost:${port}` && origin !== `http://127.0.0.1:${port}`)) {
        return json(res, 403, { message: "Not allowed." });
      }
      const candidate = String(JSON.parse((await readBody(req)).toString() || "{}").key ?? "").trim();
      if (!candidate || /\s/.test(candidate)) return json(res, 400, { message: "Paste the key itself, with no spaces." });
      const verdict = await checkKey(candidate);
      if (!verdict.ok) return json(res, 400, { message: verdict.message });
      writeFileSync(join(here, ".env"), `ELFA_API_KEY=${candidate}\n`, { mode: 0o600 });
      key = candidate;
      return json(res, 200, { message: verdict.message });
    }
    if (url.pathname.startsWith("/api/")) {
      if (!key) return json(res, 401, { message: "No API key yet. Add it on the page." });
      const target = `${base}/v3/research/${url.pathname.slice("/api/".length)}${url.search}`;
      const body = req.method === "GET" ? undefined : await readBody(req);
      const upstream = await fetch(target, {
        method: req.method,
        headers: { "x-elfa-api-key": key, "content-type": "application/json" },
        body: body && body.length ? body : undefined,
        signal: AbortSignal.timeout(30_000),
      });
      res.writeHead(upstream.status, { "content-type": upstream.headers.get("content-type") ?? "application/json" });
      res.end(Buffer.from(await upstream.arrayBuffer()));
      return;
    }
    res.writeHead(404).end();
  } catch (error) {
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ message: `Could not reach ${base}: ${error.message}` }));
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is in use. Run with --port <another port>.`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Research chat: open http://localhost:${port}`);
  if (!key) console.log("No API key yet: the page will ask for it.");
});
