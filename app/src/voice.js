// Spoken replies for the 3D talking person (Option 3), using the browser's own voices.
import { useEffect, useState } from "react";
import { startLips, stopLips } from "./talking.js";

const state = {
  on: true,
  supported: typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function",
  speaking: false
};
const listeners = new Set();
const emit = () => listeners.forEach((f) => f({ ...state }));
const setSpeaking = (b) => { state.speaking = b; emit(); };

export function useVoice() {
  const [v, setV] = useState({ ...state });
  useEffect(() => { listeners.add(setV); return () => listeners.delete(setV); }, []);
  return v;
}

function pickVoice() {
  try {
    const vs = window.speechSynthesis.getVoices() || [];
    return vs.find((v) => /en[-_]GB/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  } catch (e) { return null; }
}

export function stopVoice() {
  try { if (state.supported) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  stopLips();
  setSpeaking(false);
}

export function setSoundOn(on) {
  state.on = on;
  if (!on) stopVoice();
  emit();
}

export function speakText(text, { human } = {}) {
  const spoken = String(text || "").replace(/\[[A-Z ]+\]/g, "the number on your screen");
  if (!spoken) return;
  if (!state.supported || !state.on) { if (human) startLips(spoken); return; }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spoken);
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-GB";
    u.pitch = 1.0;
    u.rate = 1.0;
    u.onstart = () => { setSpeaking(true); if (human) startLips(spoken); };
    u.onend = () => { setSpeaking(false); if (human) stopLips(); };
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  } catch (e) { setSpeaking(false); if (human) startLips(spoken); }
}
