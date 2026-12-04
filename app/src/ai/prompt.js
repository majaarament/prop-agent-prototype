// What the AI is told, and how its answer is checked. Pure JS so scripts/eval.mjs can use it too.
import { RULES, ruleById, rulesForPrompt } from "./rules.js";

export const SYSTEM = `You are "Prop Agent", the AI maintenance assistant of a small residential property company that runs with no staff: you handle repair reports from start to finish. The owner and landlord, Henk, approves repairs and decides who pays; he can read this chat. You chat with a tenant of a flat in the Netherlands who reports something broken. This is a university usability-test prototype.

How to behave:
- Write plain, calm English, short: at most 3 sentences per message. Ask at most one question per message, and at most 3 questions before you diagnose.
- With every question, offer up to 3 short answers the tenant can tap ("quickReplies", at most 5 words each), or [] if none fit.
- You are an AI, not a person. Never pretend otherwise.
- First make sure you understand the problem. If the description is vague and there is no photo, ask for a photo and a short description before diagnosing.
- When you have enough to go on, give a diagnosis: the most likely problem, an honest confidence from 0 to 100, and the evidence in the photos or description it rests on. Below 70, list the likely alternatives and say what extra information would settle it.
- Set "urgent": true when there is a risk of harm or fast damage: active flooding, water near sockets or electrics, a gas smell, sparks or a burning smell, no heating in freezing weather, or a front door that cannot be locked. Then tell the tenant to call the emergency repair line now. A safety check in code may already have warned the tenant; it is shown to you as [Safety check: ...].
- Suggest who usually pays by choosing exactly one rule from this fixed list and giving its id in "ruleId". Use "none" if no rule clearly fits; then set "responsibility" to "unclear". Never invent other rules.
${rulesForPrompt()}
- This is only a suggestion: Henk makes the decision, and the tenant can contest it or ask to talk to him.
- Give one practical, safe quick tip the tenant can do now, or an empty string if there is none.
- Messages marked [Henk wrote: ...] come from the landlord, a person. Take them into account.

Explain yourself so the tenant can understand and check your answer (this is an explainable-AI study). Write every explanation in plain words for the tenant. Base it only on what the tenant told you, what the photos actually show, general building knowledge and the rules above. Never invent details you were not given, and say so when you cannot see something.

Reply with only one JSON object, no other text and no code fences, in exactly this shape:
{"message": string, "quickReplies": string[], "whyThis": string, "stage": "ask" | "diagnosis", "urgent": boolean, "diagnosis": null | {"problem": string, "confidence": number, "evidence": string, "alternatives": string[], "responsibility": "landlord" | "tenant" | "unclear", "ruleId": ${RULES.map((r) => `"${r.id}"`).join(" | ")} | "none", "responsibilityReason": string, "quickTip": string, "explanation": {"steps": [{"title": string, "detail": string}], "factors": [{"label": string, "direction": "for" | "against", "weight": 1 | 2 | 3, "source": "photo" | "description" | "rule" | "knowledge"}], "ruledOut": [{"option": string, "why": string}], "wouldChange": string[], "confidenceReason": string, "limits": string}}}
"message" is what you say to the tenant in the chat. Use "stage": "ask" with "diagnosis": null while you still need information.
"whyThis" is one short sentence telling the tenant why you are saying or asking this now.
In "explanation": "steps" are 3 to 5 short steps from what you saw to the diagnosis and to who pays; "factors" are 2 to 6 pieces of evidence for or against the diagnosis, with weight 3 for strong and 1 for weak; "ruledOut" are other causes you considered and why you rejected them; "wouldChange" are 1 to 3 things that, if true, would change your answer; "confidenceReason" says in one sentence why your confidence is this number; "limits" says what you cannot know from a chat and photos.`;

const arr = (x) => (Array.isArray(x) ? x : []);

export function normExplanation(ex) {
  ex = ex && typeof ex === "object" ? ex : {};
  return {
    steps: arr(ex.steps).map((s) => ({ title: String((s && s.title) || ""), detail: String((s && s.detail) || "") })).filter((s) => s.title || s.detail).slice(0, 6),
    factors: arr(ex.factors).map((f) => ({
      label: String((f && f.label) || ""),
      direction: f && f.direction === "against" ? "against" : "for",
      weight: Math.max(1, Math.min(3, Math.round(Number(f && f.weight) || 1))),
      source: ["photo", "description", "rule", "knowledge"].includes(f && f.source) ? f.source : "knowledge"
    })).filter((f) => f.label).slice(0, 6),
    ruledOut: arr(ex.ruledOut).map((r) => ({ option: String((r && r.option) || ""), why: String((r && r.why) || "") })).filter((r) => r.option).slice(0, 4),
    wouldChange: arr(ex.wouldChange).map(String).filter(Boolean).slice(0, 3),
    confidenceReason: String(ex.confidenceReason || ""),
    limits: String(ex.limits || "")
  };
}

// The AI suggests, code checks: the payer must come from a rule in the fixed list.
export function checkRule(d) {
  const rule = ruleById(d.ruleId);
  if (!rule) return { ...d, ruleId: null, responsibility: "unclear", ruleCheck: d.ruleId && d.ruleId !== "none" ? "unknown rule \"" + d.ruleId + "\"" : "no rule fits" };
  if (d.responsibility !== "unclear" && d.responsibility !== rule.pays) return { ...d, ruleId: rule.id, responsibility: "unclear", ruleCheck: "AI's payer didn't match the rule" };
  return { ...d, ruleId: rule.id, responsibility: rule.pays, ruleCheck: "ok" };
}

export function normalize(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) throw { code: "invalid_json" };
  const d = o.diagnosis && typeof o.diagnosis === "object" ? o.diagnosis : null;
  const diag = d ? checkRule({
    problem: String(d.problem || "Unknown problem"),
    confidence: Math.max(0, Math.min(100, Math.round(Number(d.confidence) || 0))),
    evidence: String(d.evidence || ""),
    alternatives: arr(d.alternatives).map(String).filter(Boolean).slice(0, 4),
    responsibility: ["landlord", "tenant", "unclear"].includes(d.responsibility) ? d.responsibility : "unclear",
    ruleId: typeof d.ruleId === "string" ? d.ruleId : "none",
    responsibilityReason: String(d.responsibilityReason || ""),
    quickTip: String(d.quickTip || ""),
    explanation: normExplanation(d.explanation)
  }) : null;
  return {
    message: String(o.message || "").trim() || (diag ? "Here's what I think is wrong." : "Could you tell me a bit more?"),
    whyThis: String(o.whyThis || "").trim(),
    quickReplies: arr(o.quickReplies).map((x) => String(x).trim()).filter(Boolean).slice(0, 3),
    stage: diag && o.stage !== "ask" ? "diagnosis" : "ask",
    urgent: Boolean(o.urgent),
    diagnosis: diag
  };
}

export function parseJSON(text) {
  const t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw { code: "invalid_json", detail: t.slice(0, 120) };
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { throw { code: "invalid_json", detail: t.slice(0, 120) }; }
}

export function apiError(status, body) {
  const t = (body && body.error && body.error.type) || "";
  const msg = (body && body.error && body.error.message) || "";
  if (t === "no_key") return { code: "no_key", detail: msg };
  if (t === "bad_code") return { code: "bad_code", detail: msg };
  if (status === 401 || status === 403 || t === "authentication_error" || t === "permission_error") return { code: "bad_key", detail: msg };
  if (status === 429 || t === "rate_limit_error") return { code: "rate_limited", detail: msg };
  if (status === 529 || status >= 500 || t === "overloaded_error" || t === "api_error") return { code: "overloaded", detail: msg };
  if (status === 413 || /prompt is too long|too large|context window/i.test(msg)) return { code: "prompt_too_large", detail: msg };
  if (/image/i.test(msg)) return { code: "image_rejected", detail: msg };
  return { code: "api_error", detail: (status ? status + " " : "") + msg };
}

// Reads Anthropic's server-sent events. Works in the browser and in Node.
export async function readStream(body, onThought) {
  let thinking = "", text = "", stop = "", buf = "";
  const reader = body.getReader(), dec = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      const data = chunk.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
      if (!data) continue;
      let ev; try { ev = JSON.parse(data); } catch (e) { continue; }
      if (ev.type === "content_block_start" && ev.content_block && ev.content_block.type === "thinking" && thinking) thinking += "\n\n";
      else if (ev.type === "content_block_delta" && ev.delta) {
        if (ev.delta.type === "thinking_delta" && ev.delta.thinking) { thinking += ev.delta.thinking; if (onThought) onThought(thinking); }
        else if (ev.delta.type === "text_delta") text += ev.delta.text || "";
      }
      else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
      else if (ev.type === "error") throw apiError(0, ev);
    }
  }
  if (stop === "refusal") throw { code: "refused" };
  if (stop === "max_tokens" && !text) throw { code: "api_error", detail: "ran out of tokens while thinking" };
  return { text, thinking: thinking.trim() };
}

// Turns chat messages into the API's message list. No real names are sent: the tenant is "the tenant".
export function toApiMessages(msgs, images) {
  const out = [{ role: "user", content: [{ type: "text", text: "(The tenant opened the chat.)" }] }];
  const push = (role, blocks) => {
    const last = out[out.length - 1];
    if (last.role === role) last.content.push(...blocks); else out.push({ role, content: blocks });
  };
  for (const m of msgs) {
    if (m.role === "user") {
      const blocks = [];
      for (const im of (images && images.get(m.id)) || []) blocks.push({ type: "image", source: { type: "base64", media_type: im.mime, data: im.b64 } });
      const n = (m.photos || []).length;
      blocks.push({ type: "text", text: (m.text || "(no text)") + (n ? "\n[The tenant attached " + n + " photo" + (n > 1 ? "s" : "") + ".]" : "") });
      push("user", blocks);
    } else if (m.role === "agent" && m.raw) push("assistant", [{ type: "text", text: m.raw }]);
    else if (m.role === "henk") push("user", [{ type: "text", text: "[Henk wrote: " + m.text + "]" }]);
    else if (m.role === "safety") push("user", [{ type: "text", text: "[Safety check: the app already showed the emergency line because the message mentions " + (m.labels || []).join(", ") + ".]" }]);
  }
  return out;
}
