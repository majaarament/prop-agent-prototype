// "What I did": the agent's report to Henk (SitRep pattern, Amershi G18).
// One line per action, newest last, with a "Why" Henk can expand (progressive disclosure).
import { useState } from "react";
import { fmtDay, fmtTime, slotLabel, sureWords } from "../data.js";
import { ruleById } from "../ai/rules.js";
import { log } from "../log.js";

const PAY = { landlord: "you pay", tenant: "the tenant pays", unclear: "no suggestion, you decide" };

export function reportItems(kase) {
  const items = [];
  const msgs = kase.msgs || [];
  const users = msgs.filter((m) => m.role === "user");
  const asks = msgs.filter((m) => m.role === "agent" && m.raw && m.id !== "m0" && !m.diag);
  const photos = users.reduce((a, m) => a + (m.photos || []).length, 0);
  const d = kase.diag;
  const dec = kase.decision;
  const slots = kase.slots || [];
  const first = kase.shared && !kase.cancelled && slots.length ? slots[0] : null;

  if (kase.reportedAt) {
    items.push({
      id: "report", at: kase.reportedAt,
      text: "Sam reported a problem" + (users[0] && users[0].text ? ": “" + users[0].text.slice(0, 60) + "”" : "") + ". I asked " + asks.length + " question" + (asks.length === 1 ? "" : "s") + ".",
      why: [
        "Sam sent " + users.length + " message" + (users.length === 1 ? "" : "s") + " and " + photos + " photo" + (photos === 1 ? "" : "s") + ".",
        asks.length ? "I asked: " + asks.map((a) => "“" + a.text + "”").join(" ") : "I didn't need to ask anything.",
        "I ask at most 3 questions, and ask for a photo when the description is vague, so the diagnosis rests on evidence."
      ]
    });
    const safety = msgs.find((m) => m.role === "safety");
    items.push(safety
      ? { id: "safety", at: kase.reportedAt, warn: true, text: "Safety check fired: I told Sam to call the emergency repair line.", why: ["The message mentions " + (safety.labels || []).join(" and ") + ".", "This check is plain keyword matching that runs before the AI, so it works even if the AI is wrong."] }
      : { id: "safety", at: kase.reportedAt, text: "Safety check: nothing urgent found.", why: ["I checked for a gas smell, sparks or burning, flooding, water near electrics and a door that won't lock.", "This check runs before the AI, in plain code."] });
  }
  if (d) {
    const ex = d.explanation || {};
    items.push({
      id: "diag", at: d.at,
      text: "I diagnosed: " + d.problem + " (" + sureWords(d.confidence).toLowerCase() + ", " + d.confidence + "%).",
      why: [
        ...(ex.steps || []).map((s) => s.title + ": " + s.detail),
        d.alternatives.length ? "Other possibilities: " + d.alternatives.join("; ") + "." : null,
        ex.confidenceReason || null,
        ex.limits ? "What I can't know: " + ex.limits : null,
        d.overridden ? "A facilitator edited this diagnosis." : null
      ].filter(Boolean)
    });
    const rule = ruleById(d.ruleId);
    items.push({
      id: "rule", at: d.at,
      text: rule ? "I applied the rule “" + rule.title + "” (" + rule.law + "): " + PAY[d.responsibility] + "." : "No rule from your list fits, so I didn't suggest who pays.",
      why: [
        d.responsibilityReason || null,
        rule ? rule.text : null,
        d.ruleCheck && d.ruleCheck !== "ok" ? "The app checked my choice: " + d.ruleCheck + "." : "The app checked that the rule and the payer match.",
        "This is only a suggestion. You decide, and Sam can contest it."
      ].filter(Boolean)
    });
    items.push({ id: "sent", at: kase.sentToHenkAt || d.at, text: "I sent it to you for approval.", why: ["I never approve a repair or decide who pays on my own."] });
  }
  if (kase.shared && slots.length) {
    items.push({
      id: "times", at: kase.sharedAt || d && d.at,
      text: "I asked Sam when someone can come. Sam shared " + slots.length + " time" + (slots.length === 1 ? "" : "s") + ".",
      why: [slots.map(slotLabel).join(" · "), kase.letIn ? "The repair company may let themselves in with your spare key." : "Sam wants to be home for the visit."]
    });
  }
  if (dec) items.push({ id: "decided", at: dec.decidedAt, you: true, text: "You approved it: " + PAY[dec.payer] + "." + (dec.note ? " Your note: “" + dec.note + "”" : "") });
  if (first) {
    if (!dec) items.push({ id: "next", next: true, text: "Once you approve, I'll book " + slotLabel(first) + " with [CONTRACTOR NAME].", why: ["It's the earliest time Sam ticked.", "[CONTRACTOR NAME] is your usual repair company."] });
    else if (kase.stage > 3) items.push({ id: "booked", at: dec.decidedAt, text: "I booked " + slotLabel(first) + " with [CONTRACTOR NAME] and told Sam.", why: ["It was the earliest time Sam ticked that the repair company had free."] });
    else items.push({ id: "booking", next: true, text: "I'm booking " + slotLabel(first) + " with [CONTRACTOR NAME].", why: ["It's the earliest time Sam ticked. I'll tell you and Sam once they confirm."] });
  } else if (dec) {
    items.push({ id: "next", next: true, text: "I'm waiting for Sam's times, then I'll book the repair.", why: ["Sam hasn't shared times yet. I'll remind Sam tomorrow if needed."] });
  }
  if (kase.personRequestedAt) items.push({ id: "person", at: kase.personRequestedAt, warn: true, text: "Sam asked to talk to a person. I told Sam you'd reply.", why: ["Sam can always skip me and reach you."] });
  if (kase.contest) items.push({ id: "contest", at: kase.contest.at, warn: true, text: "Sam contests who pays.", why: [kase.contest.reason ? "Sam's reason: “" + kase.contest.reason + "”" : "Sam gave no reason."] });
  if (kase.notFixed) items.push({ id: "notfixed", at: Date.now(), warn: true, text: "Sam says it's not fixed yet. I reopened the case.", why: ["I'll ask the repair company to come back."] });
  if (kase.stage > 5) items.push({ id: "fixed", at: null, text: "Sam confirmed it works. I'll close the case." });

  return items.sort((a, b) => (a.next ? 1 : 0) - (b.next ? 1 : 0) || (a.at || 0) - (b.at || 0));
}

export default function AgentReport({ kase, lastSeen }) {
  const [open, setOpen] = useState({});
  const items = reportItems(kase);
  if (!items.length) return null;
  return (
    <div className="card report">
      <div className="row-between"><span className="eyebrow">What I did</span><span className="tag-ai">AI · Case #{kase.id}</span></div>
      <ol className="report-list">
        {items.map((it) => {
          const isNew = it.at && it.at > lastSeen && !it.next;
          return (
            <li key={it.id} className={(it.next ? "next " : "") + (it.warn ? "warn " : "") + (it.you ? "you" : "")}>
              <div className="report-row">
                <time>{it.next ? "Next" : it.at ? fmtTime(it.at) : ""}</time>
                <div className="report-txt">
                  <p>{isNew ? <span className="badge-new">New</span> : null} {it.text}</p>
                  {it.why && it.why.length ? (
                    <details open={!!open[it.id]} onToggle={(e) => {
                      const o = e.currentTarget.open;
                      if (o && !open[it.id]) log("Henk opened a reason in the report", it.id);
                      if (o !== !!open[it.id]) setOpen((x) => ({ ...x, [it.id]: o }));
                    }}>
                      <summary>Why</summary>
                      <ul>{it.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
                    </details>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {kase.reportedAt ? <p className="muted" style={{ fontSize: 12 }}>Case opened {fmtDay(kase.reportedAt)}. Everything I do on this case shows up here, with the reason.</p> : null}
    </div>
  );
}
