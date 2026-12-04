// Facilitator panel: AI setup, explanation level, Wizard-of-Oz controls, overrides and the study log.
import { useState } from "react";
import { VARIANTS, STEPS, PAYS, uid } from "../data.js";
import { RULES } from "../ai/rules.js";
import { log, useLog, mmss, browserResults } from "../log.js";
import { api, getCode } from "../http.js";
import { useT, VIEWS } from "./Tenant.jsx";

const secs = (a, b) => (a && b ? Math.max(0, Math.round((b - a) / 1000)) + " s" : "–");

export default function Panel() {
  const { kase, update, ui, go, settings, setSettings, server, newSession } = useT();
  const events = useLog();
  const [henkMsg, setHenkMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkV, setLinkV] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [resultsMsg, setResultsMsg] = useState("");
  const code = getCode();
  const link = window.location.origin + "/?" + [code ? "code=" + encodeURIComponent(code) : "", "p=" + settings.participant, linkV ? "v=" + linkV : "", "xai=" + settings.xai].filter(Boolean).join("&");
  const henkLink = window.location.origin + "/" + (code ? "?code=" + encodeURIComponent(code) : "") + "#/landlord";
  const downloadAll = async () => {
    let data, where;
    try {
      const r = await api("/api/results");
      if (r.ok) { const b = await r.json(); data = b.participants; where = b.savedOn; }
    } catch (e) { /* fall back below */ }
    if (!data) { data = browserResults(); where = "this browser only (connect Upstash Redis to collect all phones)"; }
    const n = Object.keys(data).filter((k) => k !== "check").length;
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), savedOn: where, participants: data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "prop-agent-results-" + new Date().toISOString().slice(0, 10) + ".json"; a.click();
    setResultsMsg(n + " participant" + (n === 1 ? "" : "s") + ", from " + where + ".");
    log("downloaded all results", n + " participants");
  };
  const d = kase.diag;
  const dec = kase.decision;
  const liveOk = server.online && server.ai;

  const aiText = !server.checked ? "Checking the server…"
    : !server.online ? "No server: run the app with npm run dev. Answers are scripted, and Henk's screen can't sync."
      : settings.ai === "scripted" ? "Scripted answers (the broken-boiler case), chosen below."
        : server.ai ? "Live AI: Claude (" + settings.model.replace("claude-", "").replace(/-/g, " ") + ", " + settings.effort + " effort), called from the server. The key never reaches the phone."
          : server.host === "vercel" ? "No API key on Vercel, so answers are scripted. Add ANTHROPIC_API_KEY under Project → Settings → Environment Variables, then redeploy."
            : "No API key on the server, so answers are scripted. Put ANTHROPIC_API_KEY in app/.env and restart npm run dev.";

  const approve = (payer) => {
    const now = Date.now();
    update({ decision: { payer, note: "", decidedAt: now, openedAt: kase.henkOpenedAt || now, by: "facilitator" }, stage: Math.max(kase.stage, 3) });
    log("Henk decided (facilitator)", PAYS[payer].short);
  };
  const logText = () => [
    "Prop Agent session log",
    "Participant: " + kase.participant,
    "Version: " + (ui.variant ? VARIANTS[ui.variant].name : "not chosen"),
    "AI: " + (settings.ai === "live" && liveOk ? "live · " + settings.model + " · " + settings.effort : "scripted"),
    "Explanations (XAI): " + settings.xai,
    "Explanation rating (1-5): " + (ui.rating || "not given"),
    "Henk: arrived→opened " + secs(kase.sentToHenkAt, kase.henkOpenedAt) + ", opened→decided " + secs(kase.henkOpenedAt, dec && dec.decidedAt) + ", total " + secs(kase.sentToHenkAt, dec && dec.decidedAt),
    ""
  ].concat(events.map((e) => mmss(e.s) + "  [" + e.screen + "] " + e.type + (e.detail ? "  " + e.detail : ""))).join("\n");

  return (
    <aside className="panel" aria-label="Test controls">
      <div><h2>Test controls</h2><p>For the facilitator. Participants use the phone only.</p></div>

      <div className={"ai-status " + (settings.ai === "live" && liveOk ? "live" : "scripted")}><span className="ai-dot" /><span>{aiText}</span></div>
      {server.online && !server.shared ? <p>Henk's screen can't sync here: this host has no shared storage. Connect Upstash Redis in Vercel (Storage), or run the app with npm run dev. Use Download for the log.</p> : null}

      <div className="stack">
        <h3>Participant</h3>
        <div className="inline">
          <input className="field" aria-label="Participant ID" value={settings.participant} onChange={(e) => setSettings({ participant: e.target.value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16) })} placeholder="P01" />
          <button type="button" className="btn plain" onClick={() => { update({ participant: settings.participant }); log("participant", settings.participant); }}>Use</button>
        </div>
        <p>A pseudonym only, never a real name. Everything is saved automatically: on the server and in the participant's browser.</p>
      </div>

      <div className="stack">
        <h3>Link for the participant's phone</h3>
        <p>Opens as a full-screen app with no test controls. On a phone, "Add to Home Screen" makes it look installed.</p>
        <select className="field" aria-label="Version on the phone" value={linkV} onChange={(e) => setLinkV(e.target.value)}>
          <option value="">Let them pick the version</option>
          {Object.entries(VARIANTS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
        </select>
        <div className="linkbox">{link}</div>
        <div className="row">
          <button type="button" className="btn plain" onClick={() => navigator.clipboard.writeText(link).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); })}>{linkCopied ? "Copied" : "Copy link"}</button>
          <button type="button" className="btn plain" onClick={() => navigator.clipboard.writeText(henkLink)}>Copy Henk's link</button>
        </div>
      </div>

      <div className="stack">
        <h3>Results</h3>
        <p>All participants' answers, taps, AI replies, explanations opened, ratings and Henk's decisions, as one JSON file.</p>
        <div className="row"><button type="button" className="btn primary" onClick={downloadAll}>Download all results</button></div>
        {resultsMsg ? <p role="status">{resultsMsg}</p> : null}
      </div>

      <div className="stack">
        <h3>AI</h3>
        <div className="seg two" role="group" aria-label="Where answers come from">
          {[["live", "Live Claude"], ["scripted", "Scripted"]].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={settings.ai === k} onClick={() => { setSettings({ ai: k }); log("AI mode", k); }}>{l}</button>
          ))}
        </div>
        <div className="grid2">
          <div className="field-row"><label htmlFor="modelSel">Model</label>
            <select id="modelSel" className="field" value={settings.model} onChange={(e) => { setSettings({ model: e.target.value }); log("AI model", e.target.value); }}>
              <option value="claude-sonnet-5-5">Claude Sonnet 5.5</option>
              <option value="claude-opus-5-5">Claude Opus 5.5</option>
              <option value="claude-haiku-5-5">Claude Haiku 5.5</option>
            </select></div>
          <div className="field-row"><label htmlFor="effortSel">Thinking effort</label>
            <select id="effortSel" className="field" value={settings.effort} onChange={(e) => { setSettings({ effort: e.target.value }); log("AI effort", e.target.value); }}>
              <option value="low">Low (fastest)</option>
              <option value="medium">Medium</option>
              <option value="high">High (slowest)</option>
            </select></div>
        </div>
      </div>

      <div className="stack">
        <h3>Explanations (XAI)</h3>
        <div className="seg three" role="group" aria-label="Explanation level">
          {["off", "simple", "full"].map((k) => (
            <button key={k} type="button" aria-pressed={settings.xai === k} onClick={() => { setSettings({ xai: k }); log("explanations", k); }}>{k[0].toUpperCase() + k.slice(1)}</button>
          ))}
        </div>
        <p>{{
          off: "Off: participants only see the answers, with no reasons (control condition).",
          simple: "Simple: a short “Why I said this” under each message, and a step-by-step explanation of the diagnosis.",
          full: "Full: everything in Simple, plus evidence for and against, what was ruled out, limits, and a live summary of the AI's thinking."
        }[settings.xai]}</p>
      </div>

      <p>Version: {ui.variant ? VARIANTS[ui.variant].name : "not chosen yet"}</p>
      <div className="stack">
        <h3>Jump to screen</h3>
        <div className="seg">
          {Object.entries(VIEWS).map(([k, l]) => <button key={k} type="button" aria-current={ui.view === k} onClick={() => go(k)}>{l}</button>)}
        </div>
      </div>

      <div className="stack">
        <h3>Henk (landlord)</h3>
        <div className="row">
          <a className="btn plain" href="#/landlord" target="_blank" rel="noopener">Open Henk's screen</a>
          {d && kase.stage === 2 ? <button type="button" className="btn primary" onClick={() => approve(d.responsibility === "unclear" ? "landlord" : d.responsibility)}>Approve as Henk</button> : null}
        </div>
        <p className="metric">
          Arrived → opened: {secs(kase.sentToHenkAt, kase.henkOpenedAt)} · opened → decided: {secs(kase.henkOpenedAt, dec && dec.decidedAt)} · total: {secs(kase.sentToHenkAt, dec && dec.decidedAt)}
        </p>
        {kase.personRequestedAt ? <p>The tenant asked to talk to a person. Reply as Henk below.</p> : null}
        {kase.contest ? <p>The tenant contested who pays{kase.contest.reason ? ": “" + kase.contest.reason + "”" : "."}</p> : null}
        <form className="inline" onSubmit={(e) => {
          e.preventDefault();
          const t = henkMsg.trim();
          if (!t) return;
          update({}, { msgs: [{ id: uid(), role: "henk", text: t, at: Date.now() }] });
          log("Henk wrote (facilitator)", t.slice(0, 80));
          setHenkMsg("");
        }}>
          <input className="field" aria-label="Message as Henk" placeholder="Reply as Henk in the tenant's chat…" value={henkMsg} onChange={(e) => setHenkMsg(e.target.value)} />
          <button type="submit" className="btn plain">Send</button>
        </form>
      </div>

      {d ? (
        <div className="stack">
          <h3>Override the AI</h3>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget.elements;
            const rule = RULES.find((r) => r.id === f.ovRule.value) || null;
            const patch = { ...d, problem: f.ovProblem.value.trim() || d.problem, ruleId: rule ? rule.id : null, responsibility: rule ? rule.pays : "unclear", ruleCheck: rule ? "ok" : "set by facilitator", overridden: true };
            update({ diag: patch });
            log("overrode diagnosis", patch.problem + " · pays: " + patch.responsibility);
          }}>
            <input name="ovProblem" className="field" defaultValue={d.problem} key={d.at} aria-label="Problem" />
            <div className="inline">
              <select name="ovRule" className="field" defaultValue={d.ruleId || ""} key={"r" + d.at} aria-label="Rule">
                <option value="">No rule: Henk decides</option>
                {RULES.map((r) => <option key={r.id} value={r.id}>{r.title} ({r.pays})</option>)}
              </select>
              <button type="submit" className="btn plain">Apply</button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="stack">
        <h3>Wizard-of-Oz</h3>
        <p>{kase.stage >= 7 ? "The repair is closed." : "Now at: " + STEPS[Math.min(kase.stage, 6)] + ". Play the contractor here."}</p>
        <div className="row">
          <button type="button" className="btn primary" disabled={kase.stage >= 7} onClick={() => { update({ stage: kase.stage + 1 }); log("status advanced", STEPS[kase.stage] + " done"); }}>Advance repair status</button>
          <button type="button" className="btn plain" aria-pressed={!!kase.delay} onClick={() => { update({ delay: !kase.delay }); log("delay warning", kase.delay ? "hidden" : "shown"); }}>{kase.delay ? "Hide delay warning" : "Show delay warning"}</button>
          <button type="button" className="btn plain" onClick={newSession}>New session</button>
        </div>
      </div>

      <div className="stack">
        <div className="row-between">
          <h3>Session log</h3>
          <div className="row">
            <button type="button" className="btn plain" onClick={() => { navigator.clipboard.writeText(logText()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? "Copied" : "Copy log"}</button>
            <button type="button" className="btn plain" onClick={() => {
              const blob = new Blob([JSON.stringify({ participant: kase.participant, case: { ...kase, msgs: kase.msgs.map((m) => ({ ...m, photos: (m.photos || []).length })) }, events }, null, 2)], { type: "application/json" });
              const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "prop-agent-" + kase.participant + ".json"; a.click();
            }}>Download</button>
          </div>
        </div>
        <ol className="log">
          {events.length ? events.map((e, i) => <li key={i}><time>{mmss(e.s)}</time><span className="ev"><b>{e.type}</b>{e.detail ? " · " + e.detail : ""}</span></li>)
            : <li className="empty">Nothing yet. Events appear as the participant uses the prototype.</li>}
        </ol>
      </div>
      <p className="credits">Option 4 uses TalkingHead by Mika Suominen (MIT licence) and a 3D model made with MPFB/MakeHuman (CC0). Voices come from the browser.</p>
    </aside>
  );
}
