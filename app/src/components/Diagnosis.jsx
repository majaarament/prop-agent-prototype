// S2 Diagnosis, with the explainable-AI card "How I reached this".
import { PAYS, sureWords, THINK_NOTE } from "../data.js";
import { ruleById, LAW_URL } from "../ai/rules.js";
import { log } from "../log.js";
import { AgentBubble, Icon, I } from "./ui.jsx";
import { useT } from "./Tenant.jsx";
import Composer from "./Composer.jsx";
import { useState } from "react";

const SRC = { photo: "Your photo", description: "What you said", rule: "Tenancy rule", knowledge: "General knowledge" };
const Sec = ({ title, children }) => <div className="xai-sec"><p className="sub-title">{title}</p>{children}</div>;

export function Explain({ d, xai, open, onToggle, thinkOpen, onThinkToggle }) {
  const ex = d.explanation;
  if (xai === "off" || !ex) return null;
  const full = xai === "full";
  return (
    <details className="card xai" open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary><span className="eyebrow">How I reached this</span><span className="tag">AI explanation</span></summary>
      <div className="xai-body">
        <Sec title={"How sure I am: " + d.confidence + "%"}>
          <div className="meter" role="img" aria-label={d.confidence + "% confidence"}><i style={{ width: d.confidence + "%" }} /></div>
          {ex.confidenceReason ? <p>{ex.confidenceReason}</p> : null}
        </Sec>
        {ex.steps.length ? (
          <Sec title="Step by step">
            <ol className="xai-steps">{ex.steps.map((s, i) => <li key={i}><div><b>{s.title}</b>{s.detail ? <span>{s.detail}</span> : null}</div></li>)}</ol>
          </Sec>
        ) : null}
        {full && ex.factors.length ? (
          <Sec title="What points to it, and what doesn't">
            <div className="factors">
              {ex.factors.map((f, i) => (
                <div key={i} className={"factor " + f.direction}>
                  <span><span className="dir">{f.direction === "for" ? "+ " : "− "}</span>{f.label}</span>
                  <span className="src">{SRC[f.source]}</span>
                  <span className="bar" role="img" aria-label={(f.direction === "for" ? "Supports" : "Speaks against") + " the diagnosis, " + ["", "weak", "medium", "strong"][f.weight]}>
                    <i style={{ width: Math.round((f.weight / 3) * 100) + "%" }} />
                  </span>
                </div>
              ))}
            </div>
          </Sec>
        ) : null}
        {full && ex.ruledOut.length ? (
          <Sec title="What I ruled out"><ul className="alts">{ex.ruledOut.map((r, i) => <li key={i}><b>{r.option}</b>{r.why ? ": " + r.why : ""}</li>)}</ul></Sec>
        ) : null}
        {ex.wouldChange.length ? <Sec title="What would change my answer"><ul className="alts">{ex.wouldChange.map((w, i) => <li key={i}>{w}</li>)}</ul></Sec> : null}
        {full && ex.limits ? <Sec title="What I can't know"><p>{ex.limits}</p></Sec> : null}
        {full && d.thinking ? (
          <details className="why" open={thinkOpen} onToggle={(e) => onThinkToggle(e.currentTarget.open)}>
            <summary>Show the AI's thought process</summary>
            <div className="why-body"><p className="thought">{d.thinking}</p><span className="think-note">{THINK_NOTE}</span></div>
          </details>
        ) : null}
      </div>
    </details>
  );
}

export default function Diagnosis() {
  const { ui, setUi, kase, settings, go, talkToPerson, send, busy } = useT();
  const [ask, setAsk] = useState("");
  const d = kase.diag;
  const section = (children, foot) => (
    <section className="view" aria-label="Diagnosis" hidden={ui.view !== "diag"}>
      <div className="scroll">{children}</div>
      {foot}
    </section>
  );
  if (!d) {
    return section(
      <div className="card">
        <h3>No diagnosis yet</h3>
        <p>Tell me what's wrong in the chat first, and add a photo if you can.</p>
        <button type="button" className="btn primary sm" onClick={() => go("chat")}>Go to the chat</button>
      </div>
    );
  }
  const low = d.confidence < 70;
  const rule = ruleById(d.ruleId);
  const tenantPays = d.responsibility === "tenant";
  const userMsgs = (kase.msgs || []).filter((m) => m.role === "user");
  const photo = [...userMsgs].reverse().flatMap((m) => m.photos || [])[0];
  const quotes = settings.xai === "off" ? [] : userMsgs.map((m) => m.text).filter((t) => t && t.length <= 40).slice(0, 2);
  const explainOpen = ui.explainOpen == null ? settings.xai === "full" : ui.explainOpen;

  return section(
    <>
      <div className="card">
        <div className="row-between">
          <span className="eyebrow">{low ? "Not sure yet" : "Most likely"}</span>
          <span className="pill soft">{sureWords(d.confidence)}{settings.xai === "full" ? " · " + d.confidence + "%" : ""}</span>
        </div>
        <h3>{d.problem}</h3>
        {d.alternatives.length ? <p className="muted">{(low ? "It could also be: " : "Less likely: ") + d.alternatives.join("; ")}</p> : null}
        <div className="dsec">
          <span className="eyebrow">What I based this on</span>
          <div className="based">
            {photo ? <img src={photo} alt="Your photo" /> : null}
            {quotes.map((q, i) => <span key={i} className="qchip">“{q}”</span>)}
          </div>
          {d.evidence ? <p className="muted">{d.evidence}</p> : null}
        </div>
        <div className="dsec">
          <span className="eyebrow">Rule I applied</span>
          {rule ? (
            <>
              <p>{d.responsibilityReason || rule.text}</p>
              <span className="rule-src">{rule.title} · {rule.law} · <a href={LAW_URL} target="_blank" rel="noopener" onClick={() => log("opened", "the rule")}>Read the rule</a></span>
            </>
          ) : (
            <>
              <p>None of our rules clearly fits this case, so I won't guess who pays. Henk decides.</p>
              {settings.xai !== "off" && d.ruleCheck && d.ruleCheck !== "ok" ? <span className="rulecheck">Checked by the app: {d.ruleCheck}.</span> : null}
            </>
          )}
        </div>
        <div className="paybox">
          <div><span className="eyebrow">Who usually pays</span><b>{PAYS[d.responsibility].who}</b>{tenantPays ? <small>Free if you do it yourself</small> : null}</div>
          <div className="r"><small>Recommendation</small><small>Henk decides</small></div>
        </div>
        {d.quickTip ? (ui.tipOpen || tenantPays
          ? <div className="fixbox"><b>{tenantPays ? "Fix it yourself" : "Something you can do now"}</b><span>{d.quickTip}</span></div>
          : <button type="button" className="link-btn sm" onClick={() => { setUi({ tipOpen: true }); log("opened", "quick tip"); }}>Show a quick tip</button>) : null}
        {low
          ? <button type="button" className="btn primary wide" onClick={() => { log("chose", "add more info"); go("chat"); }}>Add more info</button>
          : <button type="button" className="btn primary wide" onClick={() => { log("agreed with diagnosis"); go("avail"); }}><Icon d={I.check} size={16} />Makes sense</button>}
        <div className="btn-row">
          <button type="button" className="btn plain" onClick={() => { setUi({ disagree: true }); log("disagreed with diagnosis"); setTimeout(() => document.getElementById("askMsg") && document.getElementById("askMsg").focus(), 0); }}>I don't agree</button>
          <button type="button" className="btn plain" onClick={() => talkToPerson("diagnosis")}>Talk to a person</button>
        </div>
      </div>
      {ui.disagree ? <AgentBubble variant={ui.variant}><p>Okay. Tell me below what doesn't fit, and I'll look again. If we still disagree, I'll pass it to Henk with your reason.</p></AgentBubble> : null}
      <Explain d={d} xai={settings.xai} open={explainOpen}
        onToggle={(o) => { if (o !== explainOpen) { setUi({ explainOpen: o }); if (o) log("opened", "diagnosis explanation"); } }}
        thinkOpen={ui.diagThinkOpen}
        onThinkToggle={(o) => { if (o !== ui.diagThinkOpen) { setUi({ diagThinkOpen: o }); if (o) log("opened", "AI thought process (diagnosis)"); } }} />
      {ui.emergencyOpen ? (
        <div className="card emergency">
          <h3>Water flooding, or near sockets?</h3>
          <p>If it's safe, turn off the main water valve or the power. Then call the emergency repair line:</p>
          <p className="num big">[EMERGENCY NUMBER]</p>
          <p className="muted">I'll tell Henk right away.</p>
        </div>
      ) : null}
      <div className="card">
        <span id="rateLabel" style={{ fontSize: 14, fontWeight: 600 }}>How clear and fair is this explanation?</span>
        <div className="rating" role="group" aria-labelledby="rateLabel">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={ui.rating === n} onClick={() => { setUi({ rating: n }); log("explanation rating", n + "/5"); }}>{n}</button>)}
        </div>
        <div className="rating-scale" aria-hidden="true"><span>Not at all</span><span>Very</span></div>
      </div>
    </>,
    <>
      <div className="diag-foot">
        <button type="button" className="link-btn sm" style={{ color: "var(--danger)" }} onClick={() => { if (!ui.emergencyOpen) log("opened", "emergency call"); setUi({ emergencyOpen: !ui.emergencyOpen }); }}>
          {ui.emergencyOpen ? "Hide the emergency line" : "Emergency? Call the repair line"}
        </button>
      </div>
      <Composer id="askMsg" where="diagnosis" value={ask} setValue={setAsk} placeholder="Ask about this diagnosis…" disabled={busy}
        leading={<span className="cam-btn" aria-hidden="true"><Icon d={I.spark} size={18} fill /></span>}
        onSend={() => {
          const t = ask.trim();
          if (!t || busy) return;
          setAsk("");
          log("asked about the diagnosis", "\"" + t.slice(0, 80) + "\"");
          go("chat");
          send(t);
        }} />
    </>
  );
}
