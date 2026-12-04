// Safety net that runs in plain code BEFORE the AI. If it fires, the tenant sees the emergency line at once.
// The AI can add urgency, but it can never switch this off.
// TEAM: extend the lists with your own test cases (see scripts/eval.mjs).
const CHECKS = [
  { id: "gas", label: "a possible gas leak", re: /\bgas\s?(smell|leak)|smell(s|ing)?\s+(of\s+)?gas\b|\bgaslucht\b/i },
  { id: "co", label: "a carbon monoxide alarm", re: /carbon monoxide|\bco[- ]?(alarm|melder)\b|koolmonoxide/i },
  { id: "fire", label: "sparks, smoke or burning", re: /\bsparks?\b|\bsparking\b|burning smell|smell(s|ing)? (of )?burning|\bsmok(e|ing)\b|\bon fire\b|\bmelt(ed|ing)\b|\bvonk/i, not: /smoke (alarm|detector|melder)/i },
  { id: "flood", label: "water flooding in", re: /\bflood(s|ing|ed)?\b|\bpouring\b|\bgushing\b|\bspraying\b|\bburst\b|water (is )?(everywhere|coming through|through the ceiling)|ceiling (is )?(leaking|dripping)/i },
  { id: "water-electric", label: "water near electrics", re: /(water|leak|wet|drip)[^.]{0,40}(socket|plug|outlet|fuse|electric|light fitting|stopcontact)|(socket|plug|outlet|fuse|electric|light fitting|stopcontact)[^.]{0,40}(water|leak|wet|drip)/i },
  { id: "lock", label: "a front door that won't lock", re: /(front )?door (won't|wont|doesn't|does not|can't|cannot) (lock|close)|broken (front door )?lock|can't lock (the|my) (front )?door/i }
];

export function checkUrgency(text) {
  const t = String(text || "");
  const hits = CHECKS.filter((c) => c.re.test(t) && !(c.not && c.not.test(t)));
  return { urgent: hits.length > 0, ids: hits.map((h) => h.id), labels: hits.map((h) => h.label) };
}
