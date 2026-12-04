// Settings that can come from the address, so the facilitator can hand each participant one link, e.g.
//   https://your-app.vercel.app/?code=litlit&p=P03&v=text&xai=simple
//   code = study code, p = participant, v = person | text | human (skips the version screen), xai = off | simple | full
//   app = force the full-screen app on a laptop, controls = force the test controls on a phone
import { useEffect, useState } from "react";

const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
export const PARAMS = {
  participant: (q.get("p") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16),
  variant: ["person", "text", "human"].includes(q.get("v")) ? q.get("v") : "",
  xai: ["off", "simple", "full"].includes(q.get("xai")) ? q.get("xai") : "",
  forceApp: q.has("app"),
  forceControls: q.has("controls")
};

// A phone (or ?app) shows only the app, full screen, without the test controls.
export function useAppMode() {
  const query = "(max-width: 640px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setNarrow(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  if (PARAMS.forceControls) return false;
  return PARAMS.forceApp || narrow;
}

// Each phone gets its own pseudonym unless the link gives one (?p=P03).
export function phoneParticipant() {
  if (PARAMS.participant) return PARAMS.participant;
  try {
    let id = localStorage.getItem("propagent.phoneId");
    if (!id) { id = "T" + Math.random().toString(36).slice(2, 6).toUpperCase(); localStorage.setItem("propagent.phoneId", id); }
    return id;
  } catch (e) { return "T" + Math.random().toString(36).slice(2, 6).toUpperCase(); }
}
