// GET /api/results: all study logs as one JSON object { participant: [events] } (needs Upstash Redis on Vercel).
import { store, json, denied, fail } from "./_shared.js";

export async function GET(request) {
  const no = denied(request);
  if (no) return no;
  try {
    const r = await store().results();
    if (!r) return json({ error: { type: "not_shared", message: "Connect Upstash Redis to keep results online. Until then, use the copy saved in each browser." } }, 501);
    return json({ savedOn: "Upstash Redis", participants: r });
  } catch (e) { return fail(e); }
}
