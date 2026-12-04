// Small API that runs inside the Vite server (npm run dev / npm run preview).
//   GET  /api/health  -> is an Anthropic key configured?
//   POST /api/ai      -> forwards a request to Claude and streams the answer back. The key stays here, never in the browser.
//   GET  /api/case    -> the shared test case (tenant, landlord and facilitator screens all read it)
//   POST /api/case    -> { patch } merges fields, { append: { msgs: [...] } } adds to lists, { reset: true } clears it
//   POST /api/log     -> appends study events to logs/<participant>.jsonl
import fs from "node:fs";
import path from "node:path";

const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"];
const EFFORTS = ["low", "medium", "high"];

export function apiPlugin(env) {
  const key = env.ANTHROPIC_API_KEY || "";
  const base = (env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "");
  const logDir = path.resolve(process.cwd(), "logs");
  let state = { v: 0, kase: null };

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
      if (url.pathname === "/api/health") return send(res, 200, { ok: true, ai: Boolean(key) });

      if (url.pathname === "/api/case" && req.method === "GET") return send(res, 200, state);
      if (url.pathname === "/api/case" && req.method === "POST") {
        const b = await readBody(req);
        let kase = b.reset ? null : { ...(state.kase || {}) };
        if (!b.reset) {
          Object.assign(kase, b.patch || {});
          for (const [k, list] of Object.entries(b.append || {})) kase[k] = [...(kase[k] || []), ...list];
        }
        state = { v: state.v + 1, kase };
        return send(res, 200, state);
      }

      if (url.pathname === "/api/log" && req.method === "POST") {
        const b = await readBody(req);
        const pid = String(b.participant || "anon").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "anon";
        const lines = (b.events || []).map((e) => JSON.stringify(e)).join("\n");
        if (lines) {
          fs.mkdirSync(logDir, { recursive: true });
          fs.appendFileSync(path.join(logDir, pid + ".jsonl"), lines + "\n");
        }
        return send(res, 200, { ok: true });
      }

      if (url.pathname === "/api/ai" && req.method === "POST") {
        if (!key) return send(res, 503, { error: { type: "no_key", message: "Add ANTHROPIC_API_KEY to app/.env and restart npm run dev." } });
        const b = await readBody(req);
        const payload = {
          model: MODELS.includes(b.model) ? b.model : MODELS[0],
          max_tokens: 16000,
          stream: true,
          system: String(b.system || ""),
          thinking: { type: "adaptive", display: "summarized" }, // returns a readable summary of Claude's thinking
          output_config: { effort: EFFORTS.includes(b.effort) ? b.effort : "medium" },
          messages: b.messages
        };
        const ac = new AbortController();
        res.on("close", () => { if (!res.writableEnded) ac.abort(); });
        const r = await fetch(base + "/v1/messages", {
          method: "POST",
          headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: ac.signal
        });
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
