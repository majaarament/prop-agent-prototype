// Henk's screen (#/landlord). Open it on another phone or tab: it reads the same case from the server.
// Opening the card and deciding are timed, for the "decision within a minute" criterion.
import { useEffect, useState } from "react";
import { PAYS, CASE_ID, fmtDay, fmtTime, sureWords, slotLabel, uid } from "../data.js";
import { ruleById } from "../ai/rules.js";
import AgentReport, { reportItems } from "./AgentReport.jsx";
import { log, setLogContext, snapshot } from "../log.js";
import { useAppMode } from "../params.js";
import { PhoneHeader, AiStrip, Icon, I, Chev } from "./ui.jsx";
import { Explain } from "./Diagnosis.jsx";

const PAST = [
  { t: "Doorbell not working", sub: "Apt 14 · 12 Oct · you paid", pill: ["Pending", "warn"] },
  { t: "Dripping kitchen tap", sub: "Apt 14 · 3 Sep · tenant fixed it", pill: ["Fixed", "done"] }
];

export default function Landlord({ shared, server }) {
  const { kase, update, ref } = shared;
  const appMode = useAppMode();
  const d = kase.diag;
  const dec = kase.decision;
  const waiting = d && !dec;
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [why, setWhy] = useState(false);
  const [thinkOpen, setThinkOpen] = useState(false);
  const [chooseOther, setChooseOther] = useState(false);
  // G18: remember when Henk last looked, so new agent actions are marked "New".
  const [lastSeen] = useState(() => { try { return Number(localStorage.getItem("propagent.henkSeen")) || 0; } catch (e) { return 0; } });
  useEffect(() => {
    const save = () => { try { localStorage.setItem("propagent.henkSeen", String(Date.now())); } catch (e) { /* ignore */ } };
    window.addEventListener("pagehide", save);
    return () => { save(); window.removeEventListener("pagehide", save); };
  }, []);
  const newCount = reportItems(kase).filter((it) => it.at && it.at > lastSeen && !it.next).length;

  useEffect(() => { setLogContext({ pid: kase.participant, who: "landlord" }); }, [kase.participant]);
  useEffect(() => { document.title = "Prop Agent · Henk"; }, []);

  // Time stamp: when the approval card is first on Henk's screen.
  useEffect(() => {
    if (waiting && !kase.henkOpenedAt) {
      const at = Date.now();
      update({ henkOpenedAt: at });
      log("Henk opened the approval card", kase.sentToHenkAt ? Math.round((at - kase.sentToHenkAt) / 1000) + " s after it arrived" : "");
    }
  }, [waiting, kase.henkOpenedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (payer, how) => {
    const now = Date.now();
    how = (payer === rec ? "as recommended" : rec === "unclear" ? "no recommendation" : "against recommendation") + ", " + how + " (AI " + (d ? d.confidence : "?") + "%)";
    update({ decision: { payer, note: note.trim(), decidedAt: now, openedAt: kase.henkOpenedAt || now, by: "henk" }, stage: Math.max(kase.stage, 3) });
    log("Henk decided", PAYS[payer].short + " · " + how + " · " + Math.round((now - (kase.henkOpenedAt || now)) / 1000) + " s after opening" + (note.trim() ? " · note: \"" + note.trim().slice(0, 60) + "\"" : ""));
    setChooseOther(false);
    setTimeout(() => log("case snapshot", "after Henk's decision", snapshot(ref.current)), 0);
  };
  const sendMsg = (e) => {
    e.preventDefault();
    const t = msg.trim();
    if (!t) return;
    update({}, { msgs: [{ id: uid(), role: "henk", text: t, at: Date.now() }] });
    log("Henk wrote to the tenant", t.slice(0, 80));
    setMsg("");
  };

  const userMsgs = (kase.msgs || []).filter((m) => m.role === "user");
  const photos = userMsgs.flatMap((m) => m.photos || []);
  const rule = d ? ruleById(d.ruleId) : null;
  const rec = d ? d.responsibility : "unclear";
  // Against automation bias (Bond et al.): only a sure, rule-backed suggestion gets the one-tap button.
  const oneTap = Boolean(d) && rec !== "unclear" && d.confidence >= 80;
  const openN = (waiting ? 1 : 0) + 1;

  const phone = (
    <div className={"phone" + (appMode ? " fullscreen" : "")}>
      <PhoneHeader title="Prop Agent · Owner" sub="Kastanjelaan 12 · 1 building" avatar={<Icon d={I.home} size={20} />}
        right={<button type="button" className="icon-btn" aria-label="Your account" style={{ marginLeft: "auto" }} onClick={() => log("tapped", "account (Henk)")}><Icon d={I.account} size={22} /></button>} />
      <AiStrip home />
      <div className="scroll">
        <div className="hello"><h2>Hi Henk</h2><p>{waiting ? "One repair is waiting for your decision." : "Nothing is waiting for you right now."}{newCount ? " " + newCount + " update" + (newCount === 1 ? "" : "s") + " from me since you last looked." : ""}</p></div>

        {kase.urgent && waiting ? <div className="warnbox"><b>Urgent: the safety check fired</b><p>The tenant was told to call the emergency repair line.</p></div> : null}
        {kase.personRequestedAt ? <div className="warnbox"><b>The tenant asked to talk to you</b><p>Reply below, or call them.</p></div> : null}
        {kase.contest ? <div className="warnbox"><b>The tenant contests who pays</b><p>{kase.contest.reason ? "“" + kase.contest.reason + "”" : "No reason given."}</p>
          {dec ? <div className="btn-row">
            <button type="button" className="btn plain" onClick={() => { update({ contest: null }); log("Henk kept his decision after a contest"); }}>Keep my decision</button>
            <button type="button" className="btn primary" onClick={() => { update({ contest: null, decision: { ...dec, payer: "landlord", decidedAt: Date.now() } }); log("Henk changed his decision after a contest", "landlord pays"); }}>I'll pay</button>
          </div> : null}</div> : null}

        {d ? (
          <div className="card ll-card">
            <div className="row-between">
              <span className="eyebrow">Case #{CASE_ID} · Apt 14</span>
              {waiting ? <span className="badge-new">Needs you</span> : <span className="pill done">Decided</span>}
            </div>
            <h3>{d.problem}</h3>
            <p className="muted">Reported {fmtDay(kase.reportedAt)}, {fmtTime(kase.reportedAt)} · AI: {sureWords(d.confidence).toLowerCase()} ({d.confidence}%){d.overridden ? " · edited by the facilitator" : ""}</p>
            {photos.length ? <div className="thumbs">{photos.map((p, i) => <img key={i} src={p} alt="Tenant's photo" />)}</div> : null}
            <div className="dsec">
              <span className="eyebrow">What the tenant said</span>
              <ul className="ll-said">{userMsgs.map((m) => m.text ? <li key={m.id}>{m.text}</li> : null)}</ul>
            </div>
            <div className="dsec">
              <span className="eyebrow">Rule the AI applied</span>
              {rule ? <p><b>{rule.title}</b> · {rule.law}. {d.responsibilityReason}</p> : <p>No rule from your list fits, so the AI doesn't suggest who pays.{d.ruleCheck && d.ruleCheck !== "ok" ? " (" + d.ruleCheck + ")" : ""}</p>}
            </div>
            <div className="paybox">
              <div><span className="eyebrow">AI suggests</span><b>{rec === "landlord" ? "You pay" : rec === "tenant" ? "Tenant pays" : "Unsure, you decide"}</b></div>
              <div className="r"><small>You decide</small><small>The tenant sees why</small></div>
            </div>
            {kase.shared && (kase.slots || []).length ? <p className="muted">Tenant's times: {kase.slots.map(slotLabel).join(" · ")}{kase.letIn ? " · may let themselves in" : ""}</p> : null}
            <button type="button" className="link-btn sm" onClick={() => { if (!why) log("Henk opened the AI explanation"); setWhy(!why); }}>{why ? "Hide why the AI thinks this" : "Why does the AI think this?"}</button>
            {why ? <Explain d={d} xai="full" open onToggle={() => {}} thinkOpen={thinkOpen} onThinkToggle={(o) => { setThinkOpen(o); if (o) log("Henk opened the AI thought process"); }} /> : null}

            {waiting ? (
              <>
                <label htmlFor="henkNote" className="sr">Note for the tenant</label>
                <textarea id="henkNote" className="ll-note" rows={2} placeholder="Note for the tenant (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="decide-ctx">
                  <div className="row-between"><span className="eyebrow">How sure the AI is</span><b>{sureWords(d.confidence)} · {d.confidence}%</b></div>
                  <div className="meter" role="img" aria-label={d.confidence + "% confidence"}><i style={{ width: d.confidence + "%" }} /></div>
                  {d.alternatives.length ? <p>It could also be: {d.alternatives.join("; ")}.</p> : <p>The AI gave no other likely causes.</p>}
                  {d.explanation && d.explanation.wouldChange.length ? <p>It would change its mind if: {d.explanation.wouldChange[0]}</p> : null}
                </div>
                {oneTap && !chooseOther ? (
                  <>
                    <button type="button" className="btn primary wide" onClick={() => decide(rec, "one tap")}><Icon d={I.check} size={16} />Approve · {rec === "landlord" ? "I pay" : "tenant pays"}</button>
                    <button type="button" className="btn plain wide" onClick={() => { setChooseOther(true); log("Henk chose to decide differently"); }}>Decide differently</button>
                  </>
                ) : (
                  <>
                    <p className="muted">{rec === "unclear" ? "No rule fits, so the AI doesn't suggest who pays. Choose:" : oneTap ? "Choose who pays:" : "The AI isn't sure enough to recommend one option. Choose who pays:"}</p>
                    <div className="btn-row">
                      {["landlord", "tenant"].map((p) => (
                        <button key={p} type="button" className="btn plain" onClick={() => decide(p, "equal options")}>
                          Approve · {p === "landlord" ? "I pay" : "tenant pays"}{rec === p ? " (AI's suggestion)" : ""}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="decided">You approved it: {dec.payer === "landlord" ? "you pay" : dec.payer === "tenant" ? "the tenant pays" : "who pays is open"} · {fmtTime(dec.decidedAt)}</div>
            )}
          </div>
        ) : (
          <div className="card"><h3>No new reports</h3><p className="muted">When a tenant reports something, the AI's diagnosis shows up here for you to approve.</p></div>
        )}

        {d || kase.reportedAt ? <AgentReport kase={kase} lastSeen={lastSeen} /> : null}

        <form className="card" style={{ gap: 8 }} onSubmit={sendMsg}>
          <label htmlFor="henkMsg" className="eyebrow">Message the tenant</label>
          <div className="inline" style={{ display: "flex", gap: 8 }}>
            <input id="henkMsg" className="field" style={{ flex: 1, minWidth: 0 }} placeholder="Shows up in their chat as you" value={msg} onChange={(e) => setMsg(e.target.value)} />
            <button type="submit" className="btn primary">Send</button>
          </div>
        </form>

        <div className="card" style={{ gap: 4 }}>
          <div className="row-between"><span className="eyebrow">All issues</span><span className="muted" style={{ fontSize: 12 }}>{openN} open</span></div>
          {PAST.map((it) => (
            <div key={it.t} className="issue"><span className="it"><b>{it.t}</b><span>{it.sub}</span></span><span className={"pill " + it.pill[1]}>{it.pill[0]}</span><Chev /></div>
          ))}
        </div>
      </div>
    </div>
  );
  if (appMode) return phone;
  return (
    <div className="wrap">
      <header className="top">
        <h1>Henk's screen</h1>
        <p>The landlord's view of Prop Agent. Keep the tenant's screen open in another tab or phone; this one updates by itself.{!server.online ? " No server found, so nothing will sync. Start the app with npm run dev." : server.shared ? "" : " This host can't share the case between screens yet (see the README: Upstash Redis)."}</p>
      </header>
      <div className="stage">
        {phone}
      </div>
    </div>
  );
}
