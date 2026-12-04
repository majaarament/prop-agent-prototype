// POST /api/log: study events. Saved in Upstash Redis (list propagent:log:<participant>) if connected,
// otherwise printed to the Vercel function logs.
import { cleanPid } from "../server/core.js";
import { store, json, denied, fail } from "./_shared.js";

export async function POST(request) {
  const no = denied(request);
  if (no) return no;
  try {
    const b = await request.json();
    await store().log(cleanPid(b.participant), b.events || []);
    return json({ ok: true });
  } catch (e) { return fail(e); }
}
