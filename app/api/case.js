// GET/POST /api/case: the shared test case. Needs Upstash Redis on Vercel (functions don't share memory).
import { caseOp } from "../server/core.js";
import { store, json, denied, fail } from "./_shared.js";

export async function GET(request) {
  const no = denied(request);
  if (no) return no;
  const s = store();
  if (!s.shared) return json({ error: { type: "not_shared", message: "Connect Upstash Redis to share the case between screens." } }, 501);
  try { return json(await s.get()); } catch (e) { return fail(e); }
}

export async function POST(request) {
  const no = denied(request);
  if (no) return no;
  const s = store();
  if (!s.shared) return json({ error: { type: "not_shared" } }, 501);
  try { return json(await caseOp(s, await request.json())); } catch (e) { return fail(e); }
}
