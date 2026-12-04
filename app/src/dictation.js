// Dictation (speech to text) with the browser's own speech recognition.
// Works in Chrome, Edge and Safari; the microphone button is hidden where it isn't supported (e.g. Firefox).
// Note for the ethics form: Chrome and Edge send the audio to Google/Microsoft to turn it into text.
import { useEffect, useRef, useState } from "react";
import { log } from "./log.js";
import { stopVoice } from "./voice.js";

const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const DICTATION_ERRORS = {
  "not-allowed": "The microphone is blocked. Allow it in your browser's address bar, or type instead.",
  "service-not-allowed": "Dictation isn't allowed in this browser. You can type instead.",
  "no-speech": "I didn't hear anything. Tap the microphone and try again.",
  "audio-capture": "No microphone found. You can type instead.",
  network: "Dictation needs an internet connection. You can type instead.",
  "start-failed": "Dictation couldn't start. You can type instead."
};

// onFinal(text): a finished phrase to add to the box. onInterim(text): what is being heard right now.
export function useDictation({ onFinal, onInterim, where, lang = "en-GB" }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const rec = useRef(null);
  const cbs = useRef({});
  cbs.current = { onFinal, onInterim };

  useEffect(() => () => { try { if (rec.current) rec.current.abort(); } catch (e) { /* ignore */ } }, []);

  const start = () => {
    if (!SR || rec.current) return;
    stopVoice(); // don't let the assistant's voice be picked up
    const r = new SR();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) { const t = res[0].transcript.trim(); if (t) cbs.current.onFinal(t); }
        else interim += res[0].transcript;
      }
      cbs.current.onInterim(interim.trim());
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      setError(e.error || "start-failed");
      log("dictation error", (where || "") + " · " + e.error);
    };
    r.onend = () => { cbs.current.onInterim(""); setListening(false); rec.current = null; };
    try {
      r.start();
      rec.current = r;
      setListening(true);
      setError("");
      log("dictation started", where);
    } catch (err) {
      setError("start-failed");
    }
  };
  const stop = () => {
    if (!rec.current) return;
    try { rec.current.stop(); } catch (e) { /* ignore */ }
    log("dictation stopped", where);
  };

  return { supported: Boolean(SR), listening, error, start, stop, toggle: () => (rec.current ? stop() : start()), clearError: () => setError("") };
}
