// Local server: runs inside Vite (npm run dev / npm run preview). On Vercel the same routes are the files in api/.
//   GET  /api/health  -> is a key configured, can the case be shared, is a study code needed?
//   POST /api/ai      -> forwards a request to Claude and streams the answer back. The key stays here, never in the browser.
//   GET  /api/case    -> the shared test case (tenant, landlord and facilitator screens all read it)
//   POST /api/case    -> { patch } merges fields, { append: { msgs: [...] } } adds to lists, { reset: true } clears it
//   POST /api/log     -> study events; locally also written to logs/<participant>.jsonl
import fs from "node:fs";
import path from "node:path";
import { readEnv, codeOk, claudeRequest, makeStore, caseOp, cleanPid } from "./core.js";

export function apiPlugin(env) {
  const cfg = readEnv({ ...env, ...process.env });
  const store = makeStore(cfg, { persistentMemory: true });
  const logDir = path.resolve(process.cwd(), "logs");

  const send = (res, code, obj) => {
    res.statusCode = code;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(obj));
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    let b = "";
    req.on("data", (c) => { b += c; if (b.length > 25e6) reject(new Error("request too large")); });
    req.on("end", () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
    req.on("error", reject);
  });

  async function handler(req, res, next) {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith("/api/")) return next();
    try {
      if (url.pathname === "/api/health") return send(res, 200, { ok: true, ai: Boolean(cfg.key), shared: store.shared, needsCode: Boolean(cfg.code) });
      if (!codeOk(cfg, req.headers["x-study-code"])) return send(res, 401, { error: { type: "bad_code", message: "Wrong or missing study code." } });

      if (url.pathname === "/api/case" && req.method === "GET") return send(res, 200, await store.get());
      if (url.pathname === "/api/case" && req.method === "POST") return send(res, 200, await caseOp(store, await readBody(req)));

      if (url.pathname === "/api/log" && req.method === "POST") {
        const b = await readBody(req);
        const pid = cleanPid(b.participant);
        const events = b.events || [];
        if (events.length) {
          fs.mkdirSync(logDir, { recursive: true });
          fs.appendFileSync(path.join(logDir, pid + ".jsonl"), events.map((e) => JSON.stringify(e)).join("\n") + "\n");
          if (cfg.redisUrl) await store.log(pid, events);
        }
        return send(res, 200, { ok: true });
      }

      if (url.pathname === "/api/results" && req.method === "GET") {
        // All study logs as one JSON object: { participant: [events] }
        const out = {};
        if (fs.existsSync(logDir)) {
          for (const f of fs.readdirSync(logDir).filter((f) => f.endsWith(".jsonl"))) {
            out[f.slice(0, -6)] = fs.readFileSync(path.join(logDir, f), "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
          }
        }
        return send(res, 200, { savedOn: "this computer (app/logs)", participants: out });
      }

      if (url.pathname === "/api/ai" && req.method === "POST") {
        if (!cfg.key) return send(res, 503, { error: { type: "no_key", message: "Add ANTHROPIC_API_KEY to app/.env and restart npm run dev." } });
        const ac = new AbortController();
        res.on("close", () => { if (!res.writableEnded) ac.abort(); });
        const r = await claudeRequest(cfg, await readBody(req), ac.signal);
        res.statusCode = r.status;
        res.setHeader("content-type", r.headers.get("content-type") || "application/json");
        res.setHeader("cache-control", "no-cache");
        for await (const chunk of r.body) res.write(chunk);
        return res.end();
      }

      return send(res, 404, { error: { type: "not_found" } });
    } catch (e) {
      if (e && e.name === "AbortError") return res.end();
      if (res.headersSent) return res.end();
      return send(res, 500, { error: { type: "server_error", message: String((e && e.message) || e) } });
    }
  }

  return {
    name: "prop-agent-api",
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); }
  };
}
