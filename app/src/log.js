// Study log. Every event is:
//  - kept in memory (for the test controls),
//  - saved in this browser (localStorage "propagent.results", one JSON list per participant), and
//  - sent to the server: app/logs/<participant>.jsonl locally, Upstash Redis on Vercel.
// The test controls can download everything as one JSON file ("Download all results").
import { useEffect, useState } from "react";
import { api } from "./http.js";

let events = [];
let t0 = Date.now();
const listeners = new Set();
const ctx = { pid: "P01", who: "tenant" };

export function setLogContext(c) { Object.assign(ctx, c); }
export function resetLog() { events = []; t0 = Date.now(); listeners.forEach((f) => f(events)); }

function keepInBrowser(e) {
  try {
    const all = JSON.parse(localStorage.getItem("propagent.results") || "{}");
    const list = all[e.participant] || [];
    list.push(e);
    all[e.participant] = list.slice(-2000);
    localStorage.setItem("propagent.results", JSON.stringify(all));
  } catch (err) { /* storage full or blocked: the server copy still exists */ }
}
export function browserResults() {
  try { return JSON.parse(localStorage.getItem("propagent.results") || "{}"); } catch (e) { return {}; }
}

// data: optional structured details (e.g. a snapshot of the case) saved with the event.
export function log(type, detail, data) {
  const e = {
    at: new Date().toISOString(),
    s: Math.round((Date.now() - t0) / 1000),
    participant: ctx.pid,
    screen: ctx.who,
    type,
    detail: detail == null ? "" : String(detail)
  };
  if (data !== undefined) e.data = data;
  events = [...events, e];
  listeners.forEach((f) => f(events));
  keepInBrowser(e);
  api("/api/log", { method: "POST", keepalive: true, body: JSON.stringify({ participant: ctx.pid, events: [e] }) }).catch(() => {});
}

// What the case looks like right now, without the photos themselves (just how many).
export function snapshot(kase) {
  return {
    ...kase,
    msgs: (kase.msgs || []).map((m) => ({ role: m.role, text: m.text, photos: (m.photos || []).length, at: m.at, why: m.why, source: m.source, qn: m.qn || undefined }))
  };
}

export function useLog() {
  const [ev, setEv] = useState(events);
  useEffect(() => { listeners.add(setEv); return () => listeners.delete(setEv); }, []);
  return ev;
}

export const mmss = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
