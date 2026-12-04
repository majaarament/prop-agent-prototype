// S1 Chat: messages, quick answers, the live "thinking" bubble, photos and (Option 4) the 3D video call.
import { useEffect, useRef, useState } from "react";
import { STARTERS, fmtTime } from "../data.js";
import { log } from "../log.js";
import { prepImage } from "../ai/client.js";
import { setSoundOn, speakText } from "../voice.js";
import { loadHuman, onHeadState, headState as initialHead } from "../talking.js";
import { AgentBubble, Icon, I, Why, STARTER_ICONS } from "./ui.jsx";
import { useT } from "./Tenant.jsx";
import Composer from "./Composer.jsx";

const tail = (t) => (t.length > 700 ? "…" + t.slice(-700) : t);

function VideoCall() {
  const { ui, busy, voice, caption } = useT();
  const stage = useRef(null);
  const [head, setHead] = useState(initialHead);
  const [pct, setPct] = useState(0);
  useEffect(() => onHeadState(setHead), []);
  useEffect(() => {
    if (ui.variant === "human" && ui.view === "chat" && stage.current && initialHead === "idle") loadHuman(stage.current, setPct).then((ok) => log("3D face", ok ? "loaded" : "failed"));
  }, [ui.variant, ui.view]);
  if (ui.variant !== "human") return null;
  return (
    <div className="call">
      <div className="call-top">
        <span className="eyebrow">Video call · AI</span>
        <button type="button" className="pill-btn" aria-pressed={voice.supported && voice.on} disabled={!voice.supported}
          onClick={() => { setSoundOn(!voice.on); log("sound", !voice.on ? "on" : "off"); }}>
          {!voice.supported ? "No sound on this device" : voice.on ? "Sound on" : "Sound off"}
        </button>
      </div>
      {head === "failed" ? <div className="cat-big" aria-hidden="true">🧑</div> : null}
      <div className="stage-wrap" hidden={head === "failed"}>
        <div id="humanStage" ref={stage} role="img" aria-label="Animated 3D person who speaks the assistant's replies" />
        {head === "loading" || head === "idle" ? <div className="stage-msg">Loading the face… {pct ? pct + "%" : ""}</div> : null}
      </div>
      <div className="call-status" role="status">{head === "loading" ? "Connecting…" : busy ? "Thinking…" : voice.speaking ? "Speaking…" : "Your turn. Type your answer below."}</div>
      {voice.supported && voice.on && caption && !voice.speaking
        ? <button type="button" className="link-btn" onClick={() => { log("replayed", "last line"); speakText(caption, { human: true }); }}>Say it again</button> : null}
    </div>
  );
}

function Message({ m }) {
  const { ui, settings, go, opened, setOpened, spokenId, voice } = useT();
  const reading = voice.speaking && spokenId === m.id;
  if (m.role === "note") return <div className="note" role="status">{m.text}</div>;
  if (m.role === "user") {
    return (
      <div className="bubble user">
        {m.photos && m.photos.length ? <div className="thumbs">{m.photos.map((u, i) => <img key={i} src={u} alt="Photo you sent" />)}</div> : null}
        {m.text ? <p>{m.text}</p> : null}
      </div>
    );
  }
  if (m.role === "henk") {
    return <div className="henk-wrap"><span className="plain-label">Henk Bakker · your landlord (a person)</span><div className="bubble agent henk"><p>{m.text}</p></div></div>;
  }
  if (m.role === "safety") {
    return (
      <>
        <span className="info-tag warn"><Icon d={I.flag} size={12} />Safety check · Henk sees it today</span>
        <AgentBubble variant={ui.variant}>
          <div className="urgent"><strong>Urgent. </strong>{m.text} <span className="num">[EMERGENCY NUMBER]</span></div>
        </AgentBubble>
      </>
    );
  }
  return (
    <>
      {m.urgent ? <span className="info-tag warn"><Icon d={I.flag} size={12} />Priority repair · Henk sees it today</span> : null}
      <AgentBubble variant={ui.variant} className={reading ? "reading" : ""}>
        {reading ? <span className="reading-tag" aria-hidden="true">Reading aloud…</span> : null}
        {m.qn ? <span className="eyebrow" style={{ fontSize: 10 }}>Question {m.qn} of 3, at most</span> : null}
        <p>{m.text}</p>
        {m.urgent ? <div className="urgent"><strong>Urgent. </strong>If it's safe, turn off the water or power, then call the emergency repair line: <span className="num">[EMERGENCY NUMBER]</span></div> : null}
        {m.diag ? <button type="button" className="btn primary sm" onClick={() => go("diag")}>See my diagnosis</button> : null}
        <Why msg={m} xai={settings.xai} opened={opened} setOpened={setOpened} />
      </AgentBubble>
    </>
  );
}

export default function Chat() {
  const { ui, setUi, kase, settings, send, busy, live, abort, draft, setDraft, pending, setPending, server } = useT();
  const list = useRef(null);
  const file = useRef(null);
  const msgs = kase.msgs || [];
  const last = msgs[msgs.length - 1];
  const fresh = !msgs.some((m) => m.role === "user");

  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [msgs.length, busy, live, ui.view]);

  const addPhotos = (files) => {
    const next = [...pending];
    for (const f of Array.from(files || [])) {
      if (!f.type.startsWith("image/") || next.length >= 4) continue;
      next.push(prepImage(f));
    }
    setPending(next);
  };
  const quick = (t, what) => { if (busy) return; log("tapped", (what || "answer") + ": " + t); send(t); };
  const full = settings.xai === "full";

  return (
    <section className="view" aria-label="Chat" hidden={ui.view !== "chat"}>
      <VideoCall />
      <div className="chat" ref={list} aria-live="polite">
        <div className="stamp">Today {fmtTime(kase.startedAt || Date.now())}</div>
        {msgs.map((m) => <Message key={m.id} m={m} />)}
        {fresh && !busy ? (
          <div className="starter">
            <div className="chips2">
              {STARTERS.map((t) => <button key={t} type="button" className="chip2" onClick={() => quick(t, "problem type")}><Icon d={STARTER_ICONS[t]} size={18} />{t}</button>)}
            </div>
            <button type="button" className="photo-btn" onClick={() => file.current.click()}><Icon d={I.cam} size={18} />Take or add a photo</button>
            <div className="sos">
              <p><b>Water pouring in, a gas smell or sparks?</b> Don't wait for the chat.</p>
              <button type="button" className="btn" onClick={() => { if (!ui.sosOpen) log("opened", "emergency line (chat)"); setUi({ sosOpen: !ui.sosOpen }); }}><Icon d={I.phone} size={16} />Call the emergency line</button>
              {ui.sosOpen ? <p className="num big">[EMERGENCY NUMBER]</p> : null}
            </div>
          </div>
        ) : null}
        {!busy && last && last.role === "agent" && last.replies && last.replies.length ? (
          <div className="replies">{last.replies.map((r) => <button key={r} type="button" className="reply" onClick={() => quick(r)}>{r}</button>)}</div>
        ) : null}
        {busy ? (
          <AgentBubble variant={ui.variant} className="typing">
            <div className="typing-row">
              <span className="dots" aria-hidden="true"><i /><i /><i /></span>
              <span>{full ? "Thinking… here's what I'm considering:" : "Thinking…"}</span>
              <button type="button" className="link-btn" onClick={abort}>Stop</button>
            </div>
            {full && live ? <p className="thinking-live">{tail(live)}</p> : null}
          </AgentBubble>
        ) : null}
      </div>
      {pending.length ? (
        <div className="tray">
          <div className="tray-thumbs">
            {pending.map((p, i) => (
              <div className="tray-item" key={p.url}>
                <img src={p.url} alt="Photo ready to send" />
                <button type="button" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.url); setPending(pending.filter((_, j) => j !== i)); }}>×</button>
              </div>
            ))}
          </div>
          <div className="tray-note">{pending.length} photo{pending.length === 1 ? "" : "s"} ready to send{server.ai || settings.ai !== "live" ? "" : ". (Scripted answers: the AI won't look at them.)"}</div>
        </div>
      ) : null}
      <Composer id="msg" where="chat" value={draft} setValue={setDraft} onSend={() => send()} placeholder="Describe what's wrong…" disabled={busy}
        leading={<>
          <button type="button" className="cam-btn" aria-label="Take or add a photo" disabled={busy} onClick={() => file.current.click()}><Icon d={I.cam} size={20} /></button>
          <input type="file" ref={file} accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
        </>} />
    </section>
  );
}
