import { VARIANTS, THINK_NOTE } from "../data.js";
import { log } from "../log.js";

export const I = {
  drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .5 2 1.5 3 2.5 3 0-3-1-5 0-8z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  cam: ["M4 8h3l2-3h6l2 3h3v11H4z", "M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"],
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
  person: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 21a8 8 0 0 1 16 0"],
  account: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M6.5 18.5a6.5 6.5 0 0 1 11 0"],
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  plus: "M12 6v12M6 12h12",
  check: "M5 12l5 5 9-10",
  x: "M6 6l12 12M18 6L6 18",
  flag: ["M5 21V4", "M5 4h11l-2 4 2 4H5"],
  cal: ["M4 6h16v15H4z", "M4 10h16M8 3v4M16 3v4"],
  bot: ["M5 9h14v10H5z", "M12 5v4", "M9 14h.01M15 14h.01", "M2 13v2M22 13v2"],
  warn: ["M12 3L2 20h20L12 3z", "M12 10v4", "M12 17h.01"],
  send: "M4 12l16-8-6 16-2.5-6.5z",
  back: "M15 18l-6-6 6-6",
  chev: "M9 6l6 6-6 6",
  spark: "M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z",
  home: ["M3 11l9-7 9 7", "M5 10v10h14V10"]
};
export const STARTER_ICONS = { "Water leak": I.drop, "No heating": I.flame, "Electricity": I.bolt, "Something else": I.dots };

export function Icon({ d, size = 18, fill = false, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke={fill ? "none" : "currentColor"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {[].concat(d).map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}
export const Chev = () => <Icon d={I.chev} size={20} className="chev" />;

export function AgentBubble({ variant, className = "", children }) {
  const v = VARIANTS[variant];
  if (!v || !v.face) {
    return <div className="plain-wrap"><span className="plain-label">Prop Agent · AI</span><div className={"bubble agent plain " + className}>{children}</div></div>;
  }
  return <div className="agent-row"><span className="av-sm" aria-hidden="true">{v.face}</span><div className={"bubble agent " + className}>{children}</div></div>;
}

export function PhoneHeader({ title, sub, avatar, onBack, right }) {
  return (
    <div className="ph-head">
      {onBack ? <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}><Icon d={I.back} size={22} /></button> : null}
      <div className="avatar tile" aria-hidden="true">{avatar}</div>
      <div className="ph-title"><span className="t">{title}</span><span className="s">{sub}</span></div>
      {right}
    </div>
  );
}

export function AiStrip({ home, onPerson, label = "Talk to a person" }) {
  return (
    <div className="ai-strip">
      <span className="who">{home ? <Icon d={I.bot} size={15} /> : <Icon d={I.spark} size={14} fill />}{home ? "Run by an AI assistant" : "You're talking to an AI"}</span>
      {onPerson ? <button type="button" className="chip-btn" onClick={onPerson}><Icon d={I.person} size={14} />{label}</button> : null}
    </div>
  );
}

// "Why I said this" under an agent message. Logs the first time it's opened.
export function Why({ msg, xai, opened, setOpened }) {
  if (xai === "off") return null;
  const showThink = xai === "full" && msg.thinking;
  if (!msg.why && !showThink) return null;
  const k = msg.id;
  return (
    <details className="why" open={!!opened[k]} onToggle={(e) => {
      const o = e.currentTarget.open;
      if (o && !opened[k]) log("opened", "why this message");
      if (o !== !!opened[k]) setOpened((x) => ({ ...x, [k]: o }));
    }}>
      <summary>Why I said this</summary>
      <div className="why-body">
        {msg.why ? <p>{msg.why}</p> : null}
        {showThink ? (
          <details className="why inner" open={!!opened[k + ":t"]} onToggle={(e) => {
            const o = e.currentTarget.open;
            if (o && !opened[k + ":t"]) log("opened", "AI thought process (chat)");
            if (o !== !!opened[k + ":t"]) setOpened((x) => ({ ...x, [k + ":t"]: o }));
          }}>
            <summary>Show the AI's thought process</summary>
            <p className="thought">{msg.thinking}</p>
            <span className="think-note">{THINK_NOTE}</span>
          </details>
        ) : null}
      </div>
    </details>
  );
}

export const CheckMark = () => <Icon d={I.check} size={14} strokeWidth="3" />;
