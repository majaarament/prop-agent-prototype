// Study log. Every event is kept in memory (for the facilitator panel) and sent to the server,
// which appends it to app/logs/<participant>.jsonl. Participant ids are pseudonyms like P01.
import { useEffect, useState } from "react";

let events = [];
let t0 = Date.now();
const listeners = new Set();
const ctx = { pid: "P01", who: "tenant" };

export function setLogContext(c) { Object.assign(ctx, c); }
export function resetLog() { events = []; t0 = Date.now(); listeners.forEach((f) => f(events)); }

export function log(type, detail) {
  const e = {
    at: new Date().toISOString(),
    s: Math.round((Date.now() - t0) / 1000),
    participant: ctx.pid,
    screen: ctx.who,
    type,
    detail: detail == null ? "" : String(detail)
  };
  events = [...events, e];
  listeners.forEach((f) => f(events));
  fetch("/api/log", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ participant: ctx.pid, events: [e] }) }).catch(() => {});
}

export function useLog() {
  const [ev, setEv] = useState(events);
  useEffect(() => { listeners.add(setEv); return () => listeners.delete(setEv); }, []);
  return ev;
}

export const mmss = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
