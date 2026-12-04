// The shared test case. Tenant, landlord (Henk) and facilitator screens all read and write it through the
// dev server, so Henk can approve on another phone and the tenant's timeline updates by itself.
// Without the server (e.g. opening a static build) it still works, but only on one screen.
import { useCallback, useEffect, useRef, useState } from "react";
import { newCase } from "./data.js";
import { api } from "./http.js";

// online: our server answers. ai: a key is set. shared: the case can sync between screens. needsCode: a study code is required.
export function useServer() {
  const [s, setS] = useState({ checked: false, online: false, ai: false, shared: false, needsCode: false, codeOk: true });
  const check = async () => {
    try {
      const b = await (await fetch("/api/health")).json();
      let codeOk = true;
      if (b.needsCode) codeOk = (await api("/api/log", { method: "POST", body: JSON.stringify({ participant: "check", events: [] }) })).status !== 401;
      setS({ checked: true, online: true, ai: Boolean(b.ai), shared: Boolean(b.shared), needsCode: Boolean(b.needsCode), codeOk, host: b.host || "local" });
    } catch (e) {
      setS({ checked: true, online: false, ai: false, shared: false, needsCode: false, codeOk: true });
    }
  };
  useEffect(() => { check(); }, []);
  return { ...s, recheck: check };
}

export function useSharedCase(online) {
  const [kase, setKase] = useState(() => newCase());
  const ref = useRef(kase);
  const ver = useRef(-1);
  const inflight = useRef(0);

  const take = (s) => {
    if (s.v <= ver.current) return;
    ver.current = s.v;
    if (inflight.current) return; // our own newer change is on its way; the next poll catches up
    ref.current = s.kase || ref.current;
    setKase(ref.current);
  };

  useEffect(() => {
    if (!online) return;
    let stop = false;
    const tick = async () => {
      if (inflight.current) return;
      try {
        const s = await (await api("/api/case")).json();
        if (stop) return;
        if (!s.kase) { post({ patch: ref.current }); return; } // fresh server: publish our case
        take(s);
      } catch (e) { /* server restarting */ }
    };
    tick();
    const t = setInterval(tick, 1500);
    return () => { stop = true; clearInterval(t); };
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = async (body) => {
    if (!online) return;
    inflight.current++;
    try {
      const s = await (await api("/api/case", { method: "POST", body: JSON.stringify(body) })).json();
      inflight.current--;
      take(s);
    } catch (e) { inflight.current--; }
  };

  // update(patch, append): patch = fields to set (or a function of the current case), append = { list: [items] }
  const update = useCallback((patch, append) => {
    const p = typeof patch === "function" ? patch(ref.current) : patch || {};
    const next = { ...ref.current, ...p };
    for (const [k, list] of Object.entries(append || {})) next[k] = [...(next[k] || []), ...list];
    ref.current = next;
    setKase(next);
    post({ patch: p, append });
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(async (participant) => {
    const fresh = newCase(participant);
    ref.current = fresh;
    setKase(fresh);
    if (online) { await post({ reset: true }); await post({ patch: fresh }); }
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  return { kase, ref, update, reset };
}

// Facilitator settings, remembered in this browser.
export function useSettings() {
  const read = () => {
    try { return JSON.parse(localStorage.getItem("propagent.settings") || "{}"); } catch (e) { return {}; }
  };
  const [s, setS] = useState(() => ({ ai: "live", model: "claude-sonnet-5-5", effort: "medium", xai: "full", participant: "P01", ...read() }));
  const set = useCallback((patch) => setS((old) => {
    const next = { ...old, ...patch };
    try { localStorage.setItem("propagent.settings", JSON.stringify(next)); } catch (e) { /* storage blocked */ }
    return next;
  }), []);
  return [s, set];
}
