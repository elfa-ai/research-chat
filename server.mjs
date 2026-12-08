#!/usr/bin/env node
// Chat UI for Elfa research sessions. Serves index.html and passes /api/* to
// <base>/v3/research/* with your API key added, so the key never reaches the page.
//
//   node server.mjs                      # key from ELFA_API_KEY, else from .env here
//   node server.mjs --port 5620 --base https://api.elfa.ai
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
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
const key = readKey();
if (!key) {
  console.error("No API key. Put ELFA_API_KEY=<your key> in .env next to server.mjs, or set ELFA_API_KEY.");
  process.exit(1);
}

// --check: one call with a session id that cannot exist. 404 means the key works and has
// research access; 401 and 403 mean it does not.
if (args.includes("--check")) {
  const verdicts = {
    404: ["OK: the key works and has research access.", 0],
    401: ["The key is wrong or revoked (401). Check .env.", 1],
    403: ["The key works but has no research access (403). Ask your Elfa contact to turn it on.", 1],
  };
  try {
    const response = await fetch(`${base}/v3/research/sessions/00000000-0000-4000-8000-000000000000`, {
      headers: { "x-elfa-api-key": key },
      signal: AbortSignal.timeout(15_000),
    });
    const [message, code] = verdicts[response.status] ?? [`Unexpected answer from ${base}: ${response.status}`, 1];
    console.log(message);
    process.exit(code);
  } catch (error) {
    console.log(`Could not reach ${base}: ${error.message}`);
    process.exit(1);
  }
}

const page = join(here, "index.html");

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(readFileSync(page));
      return;
    }
    if (url.pathname.startsWith("/api/")) {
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
});
