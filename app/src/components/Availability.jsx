// S3 Availability: tick the times that work; Henk approves, then the repair company is booked.
import { DAYS, PARTS, fmtDay, shortDay, slotLabel, slotOrder } from "../data.js";
import { log } from "../log.js";
import { Icon, I } from "./ui.jsx";
import { useT } from "./Tenant.jsx";

export default function Availability() {
  const { ui, setUi, kase, update, go } = useT();
  const slots = kase.slots || [];
  const n = slots.length;
  const toggle = (id) => {
    const on = slots.includes(id);
    update({ slots: on ? slots.filter((x) => x !== id) : [...slots, id] });
    log(on ? "removed time" : "added time", slotLabel(id));
  };
  const share = () => {
    if (!n) return;
    const sorted = [...slots].sort((a, b) => (slotOrder(a) < slotOrder(b) ? -1 : 1));
    update({ slots: sorted, shared: true, sharedAt: Date.now(), cancelled: false });
    setUi({ cancelAsk: false });
    log("shared times", sorted.map(slotLabel).join("; ") + (kase.letIn ? " · may let themselves in" : "") + (kase.notes ? " · notes: \"" + kase.notes.slice(0, 60) + "\"" : "") + " · contact: " + kase.contact);
    go("status");
  };
  return (
    <section className="view" aria-label="Availability" hidden={ui.view !== "avail"}>
      <div className="scroll">
        <span className="info-tag"><Icon d={I.clock} size={12} />{kase.stage > 2 ? "Henk approved · I'll book the first free time" : "With Henk for approval · usually within a day"}</span>
        <div className="bubble agent"><p>{kase.stage > 2 ? "Henk approved the repair. Tick every time that works for you, and I'll book the first free one with his usual repair company." : "While Henk reviews it, tick every time that works for you. Once he approves, I'll book the first free slot with his usual repair company."}</p></div>
        <div className="card">
          <h3 className="card-q">When can someone come?</h3>
          <div className="tgrid" role="group" aria-label="Times that work for you">
            <span />
            {DAYS.map((d) => <span key={d.key} className="dh">{shortDay(d.date)}</span>)}
            {PARTS.map(([key, label, range]) => [
              <span key={key} className="rh"><b>{label}</b><small>{range}</small></span>,
              ...DAYS.map((d) => {
                const id = d.key + "|" + key, on = slots.includes(id);
                return (
                  <button key={id} type="button" className="tcell" aria-pressed={on} aria-label={fmtDay(d.date) + ", " + label + " " + range} onClick={() => toggle(id)}>
                    <Icon d={on ? I.check : I.plus} size={16} />
                  </button>
                );
              })
            ])}
          </div>
          <label className="check">
            <input type="checkbox" checked={!!kase.letIn} onChange={(e) => { update({ letIn: e.target.checked }); log("let themselves in", e.target.checked ? "yes" : "no"); }} />
            <span>They can let themselves in if I'm out<small>Henk keeps a spare key</small></span>
          </label>
          <button type="button" className="btn primary wide" disabled={!n} onClick={share}>
            <Icon d={I.cal} size={16} />{n ? "Share " + n + " time" + (n === 1 ? "" : "s") : "Tick at least one time"}
          </button>
          <button type="button" className="link-btn center" onClick={() => { setUi({ noneWork: true }); log("none of these times work"); setTimeout(() => document.getElementById("notes").focus(), 0); }}>None of these work for me</button>
          {ui.noneWork ? <p className="muted">No problem. Write in the notes below when you're usually home, and I'll ask the repair company for other times.</p> : null}
        </div>
        <div className="card">
          <label htmlFor="notes" className="section-title">Notes for the repair company</label>
          <textarea id="notes" className="field" rows={3} placeholder="e.g. pets at home, broken buzzer, which floor" value={kase.notes || ""} onChange={(e) => update({ notes: e.target.value })} />
          <span className="section-title">How should we reach you?</span>
          {[["phone", "Phone", "tel", "+31 6 …"], ["email", "Email", "email", "you@example.com"]].map(([val, label, type, ph]) => (
            <div className="contact-row" key={val}>
              <input type="radio" id={"via-" + val} name="contact" checked={kase.contact === val} onChange={() => update({ contact: val })} />
              <label htmlFor={"via-" + val}>{label}</label>
              <input type={type} className="field" aria-label={label} placeholder={ph} />
            </div>
          ))}
          <p className="muted">For the test, don't type your real number or email.</p>
        </div>
      </div>
    </section>
  );
}
