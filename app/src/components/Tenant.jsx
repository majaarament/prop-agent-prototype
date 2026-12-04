// The tenant's phone (S0–S4) plus the facilitator panel. Holds the chat logic.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { VARIANTS, GREETING, ADDRESS, uid } from "../data.js";
import { log, setLogContext, resetLog, snapshot } from "../log.js";
import { PARAMS, useAppMode, phoneParticipant } from "../params.js";
import { useSettings } from "../shared.js";
import { askAgent, ERROR_COPY } from "../ai/client.js";
import { checkUrgency } from "../ai/urgency.js";
import { speakText, stopVoice, useVoice } from "../voice.js";
import { PhoneHeader, AiStrip, Icon, I } from "./ui.jsx";
import { Start, Home } from "./Home.jsx";
import Chat from "./Chat.jsx";
import Diagnosis from "./Diagnosis.jsx";
import Availability from "./Availability.jsx";
import Status from "./Status.jsx";
import Panel from "./Panel.jsx";

export const VIEWS = { start: "Start", home: "S0 · Home", chat: "S1 · Chat", diag: "S2 · Diagnosis", avail: "S3 · Availability", status: "S4 · Status" };
const BACK = { home: "start", chat: "home", diag: "chat", avail: "diag", status: "home" };

const TCtx = createContext(null);
export const useT = () => useContext(TCtx);

const freshUi = () => ({
  view: "start", variant: null, greeted: false, rating: null,
  sosOpen: false, homeSos: false, tipOpen: false, emergencyOpen: false, disagree: false,
  explainOpen: null, diagThinkOpen: false, issueOpen: null, cancelAsk: false, noneWork: false, contactOpen: false
});

export default function Tenant({ shared, server }) {
  const { kase, ref, update, reset } = shared;
  const [settings, setSettings] = useSettings();
  const [ui, setUiState] = useState(freshUi);
  const uiRef = useRef(ui); uiRef.current = ui;
  const setUi = useCallback((p) => setUiState((u) => ({ ...u, ...(typeof p === "function" ? p(u) : p) })), []);
  const [opened, setOpened] = useState({});
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [live, setLive] = useState("");
  const [caption, setCaption] = useState("");
  const [spokenId, setSpokenId] = useState(null);
  const images = useRef(new Map());
  const ctl = useRef(null);
  const phoneRef = useRef(null);
  const voice = useVoice();

  const appMode = useAppMode();
  // Settings from the participant's link (?p=, ?xai=). A phone without ?p= gets its own pseudonym.
  useEffect(() => {
    const patch = {};
    if (PARAMS.xai) patch.xai = PARAMS.xai;
    if (PARAMS.participant) patch.participant = PARAMS.participant;
    else if (appMode && !/^T[A-Z0-9]{4}$/.test(settings.participant)) patch.participant = phoneParticipant();
    if (Object.keys(patch).length) setSettings(patch);
  }, [appMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const pid = appMode ? settings.participant : kase.participant || settings.participant;
  useEffect(() => { setLogContext({ pid, who: "tenant" }); }, [pid]);
  // When a participant leaves the app, save what the case looked like.
  useEffect(() => {
    if (!appMode) return;
    const f = () => { if (document.visibilityState === "hidden" && ref.current.reportedAt) log("case snapshot", "left the app", snapshot(ref.current)); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [appMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback((view, silent) => {
    const u = uiRef.current;
    if (view !== "start" && !u.variant) view = "start";
    if (view !== "chat") stopVoice();
    setUi({ view });
    if (!silent) log("screen", VIEWS[view]);
  }, [setUi]);

  // The text is always in the chat; speaking only adds the voice. msgId marks which chat message is being read.
  const speak = useCallback((text, msgId) => {
    const v = uiRef.current.variant;
    if (v !== "human") return;
    setCaption(text);
    setSpokenId(msgId || null);
    speakText(text, { human: true });
  }, []);

  const choose = async (key) => {
    // On a phone, a new participant starts with a fresh case (there is no "New session" button there).
    if (appMode && ref.current.participant !== settings.participant) {
      resetLog();
      await reset(settings.participant);
    }
    setUi({ variant: key });
    uiRef.current = { ...uiRef.current, variant: key };
    log("chose version", VARIANTS[key].name);
    go("home");
  };

  const startReport = () => {
    log("tapped", "Report a problem");
    go("chat");
    if (!uiRef.current.greeted && ref.current.msgs.length === 1) {
      setUi({ greeted: true });
      setTimeout(() => speak(GREETING, "m0"), 50);
    }
  };

  const talkToPerson = (where) => {
    log("asked for a person", where);
    if (!ref.current.personRequestedAt) {
      update({ personRequestedAt: Date.now() }, { msgs: [{ id: uid(), role: "agent", text: "I've let Henk know you'd like to talk to him. He usually replies within [RESPONSE TIME]. You can keep chatting with me in the meantime.", why: "You asked for a person. I run the repairs, but Henk owns the building and makes the decisions, so he can always step in." }] });
    }
    go("chat");
  };

  const send = async (textArg) => {
    if (busyRef.current) return;
    const text = String(textArg != null ? textArg : draft).trim();
    const files = pending;
    if (!text && !files.length) return;
    busyRef.current = true; setBusy(true); setLive("");
    setDraft(""); setPending([]);
    await Promise.all(files.map((f) => f.ready));
    const id = uid();
    images.current.set(id, files.filter((f) => f.b64).map((f) => ({ b64: f.b64, mime: f.mime })));
    const k = ref.current;
    const u = checkUrgency(text);
    const add = [{ id, role: "user", text, photos: files.map((f) => f.thumb).filter(Boolean), at: Date.now() }];
    if (u.urgent) add.push({ id: uid(), role: "safety", labels: u.labels, text: "This could be dangerous: it sounds like " + u.labels.join(" and ") + ". If it's safe, turn off the water, gas or power, then call the emergency repair line now. I'll keep helping you here." });
    update({ reportedAt: k.reportedAt || Date.now(), stage: Math.max(k.stage, 1), urgent: k.urgent || u.urgent }, { msgs: add });
    log("tenant message", (text ? "\"" + text.slice(0, 80) + "\"" : "") + (files.length ? (text ? " + " : "") + files.length + " photo(s)" : ""));
    if (u.urgent) log("safety check", "fired before the AI: " + u.ids.join(", "));

    const c = new AbortController(); ctl.current = c;
    let res;
    try {
      res = await askAgent({
        mode: server.ai && settings.ai === "live" ? "live" : "scripted",
        msgs: ref.current.msgs, images: images.current, model: settings.model, effort: settings.effort,
        signal: c.signal, onThought: setLive
      });
    } catch (err) {
      busyRef.current = false; setBusy(false); setLive(""); ctl.current = null;
      const code = err && err.code;
      if (code === "cancelled") log("agent stopped", "by participant");
      else {
        if (code === "image_rejected") images.current.delete(id);
        update({}, { msgs: [{ id: uid(), role: "note", text: ERROR_COPY[code] || "Something went wrong on my side. Send your message again." }] });
        log("error", (code || "unknown") + (err && err.detail ? " · " + String(err.detail).slice(0, 160) : ""));
      }
      return;
    }
    const { out, thinking } = res;
    if (res.fellBack) log("AI", "scripted answer: " + res.fellBack);
    const urgent = out.urgent || u.urgent; // the AI can add urgency, never remove it
    const qn = out.stage === "ask" ? ref.current.msgs.filter((m) => m.role === "agent" && m.raw && m.id !== "m0" && !m.diag).length + 1 : 0;
    const amsg = { id: uid(), role: "agent", text: out.message, raw: JSON.stringify(out), why: out.whyThis, thinking, replies: out.quickReplies, diag: out.stage === "diagnosis", urgent: out.urgent && !u.urgent, qn: qn >= 2 && qn <= 3 ? qn : 0, source: res.source };
    const patch = { urgent: ref.current.urgent || urgent };
    if (out.stage === "diagnosis") {
      const d = out.diagnosis;
      patch.diag = { ...d, urgent, message: out.message, thinking, at: Date.now(), source: res.source };
      patch.stage = Math.max(ref.current.stage, 2);
      patch.sentToHenkAt = ref.current.sentToHenkAt || Date.now();
      setUi({ tipOpen: false, disagree: false, explainOpen: null, rating: null });
      log("diagnosis", d.problem + " · " + d.confidence + "% · pays: " + d.responsibility + (d.ruleId ? " (rule " + d.ruleId + ")" : "") + (urgent ? " · URGENT" : "") + " · " + res.source);
      if (d.ruleCheck !== "ok") log("rule check", d.ruleCheck + ", so \"Unsure, Henk decides\"");
    } else {
      log("agent asked", out.message.slice(0, 90) + (out.urgent ? " · URGENT" : ""));
    }
    if (thinking) log("AI thinking", thinking.replace(/\s+/g, " ").slice(0, 200) + (thinking.length > 200 ? "…" : ""));
    update(patch, { msgs: [amsg] });
    if (out.stage === "diagnosis") log("case snapshot", "after diagnosis", snapshot(ref.current));
    busyRef.current = false; setBusy(false); setLive(""); ctl.current = null;
    speak((out.message + (urgent ? " This could be urgent. If it's safe, turn off the water or power, then call the emergency repair line on your screen." : "")), amsg.id);
  };

  const newSession = async () => {
    if (ctl.current) ctl.current.abort();
    stopVoice();
    images.current = new Map();
    for (const p of pending) URL.revokeObjectURL(p.url);
    setPending([]); setDraft(""); setOpened({}); setCaption(""); setSpokenId(null);
    setUiState(freshUi());
    if (ref.current.reportedAt) log("case snapshot", "end of session", snapshot(ref.current));
    resetLog();
    await reset(settings.participant);
    log("new session", "participant " + settings.participant);
  };

  const v = VARIANTS[ui.variant];
  const view = ui.view;
  const ctx = {
    kase, update, ref, ui, setUi, settings, setSettings, server, go, send, choose, startReport, talkToPerson, speak,
    opened, setOpened, draft, setDraft, pending, setPending, busy, live, abort: () => ctl.current && ctl.current.abort(),
    caption, spokenId, voice, phoneRef, newSession, images, appMode
  };

  // Auto-start a version from the link (?v=person|text|human).
  useEffect(() => {
    if (server.checked && PARAMS.variant && uiRef.current.view === "start") choose(PARAMS.variant);
  }, [server.checked]); // eslint-disable-line react-hooks/exhaustive-deps

  const phone = (
    <div className={"phone" + (appMode ? " fullscreen" : "")} id="phone" ref={phoneRef}>
      <PhoneHeader
        title={view === "start" ? "Prop Agent" : "Maintenance"}
        sub={view === "start" ? "Report a repair" : ADDRESS}
        avatar={view !== "start" && v && v.face ? v.face : <Icon d={I.wrench} size={20} />}
        onBack={view === "start" || (appMode && view === "home") ? null : () => go(BACK[view] || "home")}
        right={view === "home"
          ? <button type="button" className="icon-btn" aria-label="Your account" style={{ marginLeft: "auto" }} onClick={() => log("tapped", "account")}><Icon d={I.account} size={22} /></button>
          : view !== "start" && view !== "status"
            ? <button type="button" className="icon-btn" id="historyBtn" aria-label="Repair status" onClick={() => go("status")}><Icon d={I.history} size={20} /></button>
            : null}
      />
      {view !== "start" ? <AiStrip home={view === "home"} onPerson={() => talkToPerson(VIEWS[view])} /> : null}
      <Start />
      <Home />
      <Chat />
      <Diagnosis />
      <Availability />
      <Status />
    </div>
  );
  if (appMode) return <TCtx.Provider value={ctx}>{phone}</TCtx.Provider>;

  return (
    <TCtx.Provider value={ctx}>
      <div className="wrap">
        <header className="top">
          <h1>Prop Agent</h1>
          <p>Test prototype of an AI maintenance assistant for a property company with no staff. The tenant's phone is on the left; Henk (the landlord) opens <a href="#/landlord" target="_blank" rel="noopener">his own screen</a>. The test controls set up the AI, the explanations and the study log.</p>
        </header>
        <div className="stage">
          {phone}
          <Panel />
        </div>
      </div>
    </TCtx.Provider>
  );
}
