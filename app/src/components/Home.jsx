// Start (choose a version, for the facilitator) and S0 Home.
import { VARIANTS, PAST_ISSUES, fmtDay } from "../data.js";
import { log } from "../log.js";
import { Icon, I, Chev } from "./ui.jsx";
import { useT } from "./Tenant.jsx";

export function Start() {
  const { ui, choose } = useT();
  return (
    <section className="view" aria-label="Choose a version" hidden={ui.view !== "start"}>
      <div className="start">
        <span className="eyebrow">Prop Agent · Maintenance</span>
        <h2>Something broken in your apartment?</h2>
        <p>Choose an option to start. Each one helps you the same way.</p>
        <div className="options">
          {Object.entries(VARIANTS).map(([key, v]) => (
            <button key={key} type="button" className="option" onClick={() => choose(key)}>
              {v.face ? <span className="face" aria-hidden="true">{v.face}</span> : <span className="face textonly" aria-hidden="true">Aa</span>}
              <span className="opt-txt"><small>Option {v.n}</small><b>{v.title}</b><span>{v.desc}</span></span>
              <Chev />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Home() {
  const { ui, setUi, kase, startReport, go } = useT();
  const d = kase.diag;
  const issues = [];
  if (kase.reportedAt) {
    const fixed = kase.stage >= 6;
    issues.push({
      id: "current",
      t: d ? d.problem : "Your new report",
      sub: "Reported " + fmtDay(kase.reportedAt) + (fixed ? " · fixed" : kase.stage > 2 ? " · Henk approved" : " · with Henk"),
      pill: fixed ? ["Fixed", "done"] : ["In progress", "info"]
    });
  }
  issues.push(...PAST_ISSUES);
  const openN = issues.filter((i) => i.pill[0] !== "Fixed").length;
  return (
    <section className="view" aria-label="Home" hidden={ui.view !== "home"}>
      <div className="scroll">
        <div className="hello"><h2>Hi Sam</h2><p>Something broken in your flat? Let's get it sorted.</p></div>
        <button type="button" className="report-btn" onClick={startReport}>
          <span className="plus"><Icon d={I.plus} size={26} /></span>
          <span className="txt"><b>{kase.reportedAt && kase.stage < 6 ? "Continue your report" : "Report a problem"}</b><span>About 2 minutes. A photo helps.</span></span>
          <Chev />
        </button>
        <div className="sos-row">
          <Icon d={I.warn} size={20} />
          <span>Water pouring in, a gas smell or sparks?{ui.homeSos ? <b className="num" style={{ display: "block", fontSize: 16, marginTop: 2 }}>[EMERGENCY NUMBER]</b> : null}</span>
          <button type="button" className="btn" onClick={() => { if (!ui.homeSos) log("opened", "emergency line (home)"); setUi({ homeSos: !ui.homeSos }); }}>
            <Icon d={I.phone} size={16} />{ui.homeSos ? "Hide" : "Call now"}
          </button>
        </div>
        <div className="card">
          <span className="eyebrow">How this works</span>
          <ol className="how">
            {[
              ["You describe it, I suggest what's wrong", "I'm an AI, so I show my reasoning for you to check."],
              ["Henk decides who pays", "You see why, and you can contest it."],
              ["I book the repair and keep you posted", "Every step shows up here, with times."]
            ].map(([t, dd], i) => (
              <li key={i}><span className="n">{i + 1}</span><div><b>{t}</b><span className="d">{dd}</span></div></li>
            ))}
          </ol>
        </div>
        <div className="card" style={{ gap: 4 }}>
          <div className="row-between"><span className="eyebrow">Your issues</span><span className="muted" style={{ fontSize: 12 }}>{openN} open issue{openN === 1 ? "" : "s"}</span></div>
          {issues.map((it) => (
            <button key={it.id} type="button" className="issue" onClick={() => {
              log("opened issue", it.t);
              if (it.id === "current") go("status");
              else setUi({ issueOpen: ui.issueOpen === it.id ? null : it.id });
            }}>
              <span className="it">
                <b>{it.t}</b><span>{it.sub}</span>
                {ui.issueOpen === it.id ? <span>{it.pill[0] === "Fixed" ? "Closed. Nothing more to do." : "Waiting for Henk to close this case."}</span> : null}
              </span>
              <span className={"pill " + it.pill[1]}>{it.pill[0]}</span>
              <Chev />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
