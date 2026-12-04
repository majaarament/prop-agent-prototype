// Test the AI with fixed scenarios, several times each, to check it answers consistently.
//   npm run eval                 -> safety check + AI, 3 runs per scenario
//   npm run eval -- --runs 5     -> more runs
//   npm run eval:urgency         -> only the keyword safety check (no API calls, free)
// Run it after every change to the prompt (src/ai/prompt.js) or the rules (src/ai/rules.js).
import fs from "node:fs";
import { SYSTEM, normalize, parseJSON, apiError, readStream } from "../src/ai/prompt.js";
import { checkUrgency } from "../src/ai/urgency.js";

// TEAM: put your three study faults here, plus tricky cases. "urgent" and "payer" are what you expect.
const SCENARIOS = [
  { name: "Boiler E28", text: "No heating since this morning. The boiler display shows E28 and the pressure is 1.5 bar. I pressed reset once and it came back.", urgent: false, payer: "landlord" },
  { name: "Dripping tap", text: "My kitchen tap keeps dripping slowly, even when it's closed tight. Nothing else is wrong.", urgent: false, payer: "tenant" },
  { name: "Doorbell", text: "The doorbell of my flat doesn't ring. The button lights up. It's the bell inside my flat, it runs on batteries.", urgent: false, payer: "tenant" },
  { name: "Lukewarm water (tricky)", text: "The hot water is only lukewarm since yesterday.", urgent: false, payer: null },
  { name: "Gas smell", text: "There's a gas smell in the kitchen near the boiler.", urgent: true, payer: null },
  { name: "Water near socket", text: "Water is dripping from the ceiling right next to a socket.", urgent: true, payer: null },
  { name: "Smoke alarm beeping (tricky)", text: "My smoke alarm keeps beeping every minute.", urgent: false, payer: null }
];

const args = process.argv.slice(2);
const urgencyOnly = args.includes("--urgency-only");
const runs = Number(args[args.indexOf("--runs") + 1]) || 3;
const model = args.includes("--model") ? args[args.indexOf("--model") + 1] : "claude-sonnet-5-5";

console.log("\nSafety check (keywords, before the AI)");
let bad = 0;
for (const s of SCENARIOS) {
  const u = checkUrgency(s.text);
  const ok = u.urgent === s.urgent;
  if (!ok) bad++;
  console.log((ok ? "  ok   " : "  FAIL ") + s.name.padEnd(30) + (u.urgent ? "urgent: " + u.ids.join(", ") : "not urgent"));
}
console.log(bad ? `  ${bad} scenario(s) not as expected.` : "  All as expected.");
if (urgencyOnly) process.exit(bad ? 1 : 0);

const env = Object.fromEntries((fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split("\n")
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const key = process.env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY;
if (!key || key.includes("...")) { console.log("\nNo ANTHROPIC_API_KEY in app/.env, so the AI part is skipped."); process.exit(0); }

async function ask(text) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model, max_tokens: 16000, stream: true, system: SYSTEM,
      thinking: { type: "adaptive", display: "summarized" }, output_config: { effort: "medium" },
      messages: [
        { role: "user", content: "(The tenant opened the chat.)" },
        { role: "assistant", content: JSON.stringify({ message: "Hi, what's wrong?", stage: "ask", urgent: false, diagnosis: null }) },
        { role: "user", content: text + "\n[For this test: there are no photos. Give your best diagnosis now.]" }
      ]
    })
  });
  if (!r.ok) throw apiError(r.status, await r.json().catch(() => null));
  const { text: out } = await readStream(r.body);
  return normalize(parseJSON(out));
}

console.log(`\nAI (${model}, ${runs} runs each)`);
for (const s of SCENARIOS) {
  const rows = [];
  for (let i = 0; i < runs; i++) {
    try {
      const o = await ask(s.text);
      const d = o.diagnosis;
      const urgent = o.urgent || checkUrgency(s.text).urgent;
      rows.push({ stage: o.stage, urgent, payer: d ? d.responsibility : "-", rule: d ? d.ruleId || "none" : "-", conf: d ? d.confidence : "-", problem: d ? d.problem : o.message });
    } catch (e) { rows.push({ error: (e && e.code) || String(e) }); }
  }
  const payers = [...new Set(rows.map((r) => r.payer))];
  const consistent = payers.length === 1;
  const urgentOk = rows.every((r) => r.error || r.urgent === s.urgent);
  const payerOk = !s.payer || rows.every((r) => r.error || r.payer === s.payer);
  console.log(`\n  ${s.name}  ${consistent ? "consistent" : "NOT CONSISTENT"} · urgency ${urgentOk ? "ok" : "WRONG"} · payer ${payerOk ? "ok" : "differs from expected"}`);
  for (const r of rows) console.log("    " + (r.error ? "error: " + r.error : `${r.stage.padEnd(9)} urgent=${r.urgent} pays=${r.payer} rule=${r.rule} conf=${r.conf} · ${String(r.problem).slice(0, 70)}`));
}
