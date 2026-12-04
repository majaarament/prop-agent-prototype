// POST /api/ai: forwards the chat to Claude with the key from Vercel's environment variables and streams the answer back.
import { claudeRequest } from "../server/core.js";
import { cfg, json, denied, fail } from "./_shared.js";

export async function POST(request) {
  const no = denied(request);
  if (no) return no;
  const c = cfg();
  if (!c.key) return json({ error: { type: "no_key", message: "Add ANTHROPIC_API_KEY in Vercel: Project → Settings → Environment Variables, then redeploy." } }, 503);
  try {
    const r = await claudeRequest(c, await request.json(), request.signal);
    return new Response(r.body, { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-cache" } });
  } catch (e) {
    return fail(e);
  }
}
