// GET /api/health: is the key set, can the case be shared between phones, is a study code needed?
import { cfg, store, json } from "./_shared.js";

export function GET() {
  const c = cfg();
  return json({ ok: true, ai: Boolean(c.key), shared: store().shared, needsCode: Boolean(c.code), host: "vercel" });
}
