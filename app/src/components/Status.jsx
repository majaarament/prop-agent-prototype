// S4 Status: the case timeline. It updates by itself when Henk decides on his own screen.
import { CASE_ID, PAYS, STEPS, fmtDay, fmtTime, slotLabel, sureWords } from "../data.js";
import { log, snapshot } from "../log.js";
import { Icon, I, CheckMark } from "./ui.jsx";
import { useT } from "./Tenant.jsx";

export default function Status() {
  const { ui, setUi, kase, update, go, talkToPerson, ref } = useT();
  const d = kase.diag;
  const st = kase.stage;
  const slots = kase.slots || [];
  const booked = kase.shared && !kase.cancelled && slots.length ? slots[0] : null;
  const dec = kase.decision;
  const userMsgs = (kase.msgs || []).filter((m) => m.role === "user");
  const photos = userMsgs.reduce((a, m) => a + (m.photos || []).length, 0);
  const payer = dec ? dec.payer : d ? d.responsibility : "unclear";
  const payerLine = !dec ? "" : dec.payer === "tenant" ? "You pay" : dec.payer === "landlord" ? "Henk pays" : "Henk will tell you who pays";
  const asRecommended = dec && d && dec.payer === d.responsibility ? ", as recommended." : ".";

  const steps = [
    { t: STEPS[0], time: kase.reportedAt ? fmtDay(kase.reportedAt) + ", " + fmtTime(kase.reportedAt) : "", det: [kase.reportedAt ? photos + " photo" + (photos === 1 ? "" : "s") + ", " + userMsgs.length + " answer" + (userMsgs.length === 1 ? "" : "s") : "Not reported yet"] },
    { t: STEPS[1], time: d ? fmtTime(d.at) : "", det: [d ? d.problem + " · " + sureWords(d.confidence).toLowerCase() : "Waiting for the chat"] },
    {
      t: st > 2 ? "Approved by Henk" : "Henk reviewing", time: dec ? fmtDay(dec.decidedAt) + ", " + fmtTime(dec.decidedAt) : "",
      now: kase.delay ? "Waiting 2 days · usually under 1 day" : "Usually within a day",
      det: st > 2 && dec
        ? [<b key="p" style={{ color: "var(--ink)" }}>{payerLine + asRecommended}</b>, dec.note ? <span key="n" className="quote">“{dec.note}” · Henk</span> : null]
        : ["Suggested: " + PAYS[payer].short]
    },
    {
      t: STEPS[3],
      now: booked ? "Your " + slots.length + " time" + (slots.length === 1 ? " is" : "s are") + " saved for this" : "Share your times first",
      det: st > 3 && booked
        ? [<div key="b" className="booked"><b>{slotLabel(booked)}</b><span>[CONTRACTOR NAME], Henk's usual repair company{kase.letIn ? " · may let themselves in" : ""}</span></div>]
        : booked ? [slots.map(slotLabel).join(" · ")] : [<button key="s" type="button" className="link-btn sm" onClick={() => go("avail")}>Share your times</button>]
    },
    { t: STEPS[4], det: [payer === "tenant" ? "You pay after the repair" : "Henk pays the repair company directly"] },
    { t: STEPS[5], det: [st > 5 ? "You confirmed it works" : kase.notFixed ? "You said it's not fixed yet. I've reopened it with Henk." : "I'll ask you after the visit."] },
    { t: STEPS[6], det: [] }
  ];

  return (
    <section className="view" aria-label="Repair status" hidden={ui.view !== "status"}>
      <div className="scroll">
        <div className="case-head">
          <small>Case #{CASE_ID}{kase.reportedAt ? " · opened " + fmtDay(kase.reportedAt) : ""}</small>
          <h2>{d ? d.problem : "No repair reported yet"}</h2>
        </div>
        {kase.delay && st <= 3 ? (
          <div className="card delay">
            <h3>Nothing has happened for 2 days</h3>
            <p>Henk hasn't replied yet. I reminded him twice. A priority repair shouldn't take this long.</p>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => talkToPerson("delay warning")}><Icon d={I.person} size={16} />Talk to a person</button>
              <button type="button" className="btn plain" onClick={() => { setUi({ contactOpen: true }); log("opened", "call Henk (delay)"); }}><Icon d={I.phone} size={16} />Call Henk</button>
            </div>
          </div>
        ) : null}
        <div className="card">
          <ol className="tl">
            {steps.map((s, i) => {
              const state = i < st ? "done" : i === st ? "current" : "todo";
              return (
                <li key={i} className={state + (state === "current" && kase.delay && i <= 3 ? " late" : "")} aria-current={state === "current" ? "step" : undefined}>
                  <div className="rail"><span className="dot">{state === "done" ? <CheckMark /> : null}</span>{i < steps.length - 1 ? <span className="line" /> : null}</div>
                  <div>
                    <div className="row1"><b>{s.t}</b>{s.time ? <time>{s.time}</time> : null}</div>
                    <div className="det">{state === "current" && s.now ? <span className="now">{s.now}</span> : null}{s.det}</div>
                    <span className="sr">{state === "done" ? " (done)" : state === "current" ? " (in progress)" : " (to do)"}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        {booked && st <= 4 ? (
          <div className="card">
            {ui.cancelAsk ? (
              <div className="fixbox">
                <span>Cancel this repair visit? Henk and the repair company will be told.</span>
                <div className="btn-row">
                  <button type="button" className="btn plain" onClick={() => setUi({ cancelAsk: false })}>Keep it</button>
                  <button type="button" className="btn danger primary" onClick={() => { setUi({ cancelAsk: false }); update({ cancelled: true, stage: Math.min(st, 3) }); log("cancelled appointment"); }}>Yes, cancel</button>
                </div>
              </div>
            ) : (
              <div className="btn-row">
                <button type="button" className="btn plain" onClick={() => go("avail")}>Change times</button>
                <button type="button" className="btn danger" onClick={() => setUi({ cancelAsk: true })}>Cancel visit</button>
              </div>
            )}
          </div>
        ) : null}
        {st === 5 && d ? (
          <div className="card fixed-q">
            <span className="eyebrow">Case #{CASE_ID}</span>
            <h3>Is it working again?</h3>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => { update({ stage: 6, notFixed: false }); log("confirmed fixed", "", undefined); setTimeout(() => log("case snapshot", "tenant confirmed it's fixed", snapshot(ref.current)), 0); }}><Icon d={I.check} size={16} />Yes, it's fixed</button>
              <button type="button" className="btn plain" onClick={() => { update({ notFixed: true }); log("not fixed yet", "case reopened"); }}><Icon d={I.x} size={16} />No, not yet</button>
            </div>
            <p className="muted">Answering “No, not yet” reopens the case and tells Henk straight away.</p>
          </div>
        ) : null}
        <div className="card">
          <span className="eyebrow">Next steps</span>
          <ul className="checklist">
            {[[photos > 0, "Photo of the problem sent"], [kase.shared && !kase.cancelled, "Your times shared"], [st > 2, "Henk approves the repair"], [st > 5, "You confirm it's fixed"]].map(([ok, t]) => (
              <li key={t} className={ok ? "done" : ""}><span className="box">{ok ? <Icon d={I.check} size={14} /> : null}</span>{t}</li>
            ))}
          </ul>
        </div>
        {d && st > 2 ? (
          <div className="card">
            <div className="row-between">
              <div><b>Don't agree with who pays?</b><p className="muted">{kase.contest ? "Sent to Henk with your reason. He'll reply here." : "It goes back to Henk with your reason."}</p></div>
              {kase.contest || ui.contestOpen ? null : <button type="button" className="btn plain" onClick={() => { setUi({ contestOpen: true }); log("opened", "contest"); }}>Contest</button>}
            </div>
            {ui.contestOpen && !kase.contest ? (
              <form className="stack" style={{ display: "flex", flexDirection: "column", gap: 8 }} onSubmit={(e) => {
                e.preventDefault();
                const reason = e.currentTarget.elements.reason.value.trim();
                update({ contest: { at: Date.now(), reason } });
                setUi({ contestOpen: false });
                log("contested who pays", reason);
              }}>
                <label htmlFor="reason" className="sr">Your reason</label>
                <textarea id="reason" name="reason" className="field" rows={2} placeholder="Why don't you agree? (optional)" />
                <button type="submit" className="btn primary">Send to Henk</button>
              </form>
            ) : null}
          </div>
        ) : null}
        {ui.contactOpen ? (
          <div className="card">
            <span className="eyebrow">Your landlord · Henk Bakker</span>
            <p>Phone: <span className="num">[LANDLORD PHONE]</span></p>
            <p>Email: <span className="num">[LANDLORD EMAIL]</span></p>
          </div>
        ) : null}
      </div>
      <div className="footer">
        <div className="row">
          <button type="button" className="btn" onClick={() => go("chat")}>Open chat</button>
          <button type="button" className="btn primary" onClick={() => { if (!ui.contactOpen) log("opened", "contact Henk"); setUi({ contactOpen: !ui.contactOpen }); }}>Contact Henk</button>
        </div>
      </div>
    </section>
  );
}
