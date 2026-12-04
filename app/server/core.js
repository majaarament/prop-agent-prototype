// Server logic shared by the local dev server (server/api.js) and the Vercel functions (api/*.js).
export const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"];
const EFFORTS = ["low", "medium", "high"];

export function readEnv(env) {
  return {
    key: env.ANTHROPIC_API_KEY || "",
    base: (env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, ""),
    code: env.STUDY_CODE || "",
    redisUrl: env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "",
    redisToken: env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || ""
  };
}

// Online, only people with the study code may use the AI (and spend your credits) or read the case.
export function codeOk(cfg, given) {
  return !cfg.code || String(given || "") === cfg.code;
}

export function claudeRequest(cfg, b, signal) {
  const payload = {
    model: MODELS.includes(b.model) ? b.model : MODELS[0],
    max_tokens: 16000,
    stream: true,
    system: String(b.system || ""),
    thinking: { type: "adaptive", display: "summarized" }, // returns a readable summary of Claude's thinking
    output_config: { effort: EFFORTS.includes(b.effort) ? b.effort : "medium" },
    messages: b.messages
  };
  return fetch(cfg.base + "/v1/messages", {
    method: "POST",
    headers: { "x-api-key": cfg.key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal
  });
}

// Where the shared case and the study log live.
// Locally: in memory (+ log files, added by server/api.js). On Vercel: Upstash Redis if it's connected, otherwise nothing is shared.
let memory = { v: 0, kase: null };
export function makeStore(cfg, { persistentMemory } = {}) {
  if (cfg.redisUrl && cfg.redisToken) {
    const redis = async (...cmd) => {
      const r = await fetch(cfg.redisUrl, { method: "POST", headers: { authorization: "Bearer " + cfg.redisToken, "content-type": "application/json" }, body: JSON.stringify(cmd) });
      const b = await r.json();
      if (b.error) throw new Error("Redis: " + b.error);
      return b.result;
    };
    return {
      shared: true,
      async get() { const s = await redis("GET", "propagent:case"); return s ? JSON.parse(s) : { v: 0, kase: null }; },
      async set(state) { await redis("SET", "propagent:case", JSON.stringify(state)); },
      async log(pid, events) { if (events.length) await redis("RPUSH", "propagent:log:" + pid, ...events.map((e) => JSON.stringify(e))); },
      async results() {
        const keys = (await redis("KEYS", "propagent:log:*")) || [];
        const out = {};
        for (const k of keys) out[k.slice("propagent:log:".length)] = ((await redis("LRANGE", k, "0", "-1")) || []).map((s) => JSON.parse(s));
        return out;
      }
    };
  }
  return {
    shared: Boolean(persistentMemory), // one long-running server (npm run dev) can share memory; serverless functions can't
    async get() { return memory; },
    async set(state) { memory = state; },
    async log(pid, events) { for (const e of events) console.log("[study log]", JSON.stringify(e)); },
    async results() { return null; } // nothing stored on this host
  };
}

export async function caseOp(store, b) {
  const state = await store.get();
  let kase = b.reset ? null : { ...(state.kase || {}) };
  if (!b.reset) {
    Object.assign(kase, b.patch || {});
    for (const [k, list] of Object.entries(b.append || {})) kase[k] = [...(kase[k] || []), ...list];
  }
  const next = { v: state.v + 1, kase };
  await store.set(next);
  return next;
}

export const cleanPid = (p) => String(p || "anon").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "anon";
