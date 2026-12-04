// The typing box used in the chat and on the diagnosis screen: photo (optional), text, microphone, send.
// Dictated words go into the box first, so the tenant can check and edit them before sending.
import { useState } from "react";
import { useDictation, DICTATION_ERRORS } from "../dictation.js";
import { Icon, I } from "./ui.jsx";

const MIC = ["M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z", "M5 11a7 7 0 0 0 14 0", "M12 18v3"];
const STOP = "M7 7h10v10H7z";

export default function Composer({ id, value, setValue, onSend, placeholder, disabled, leading, where }) {
  const [interim, setInterim] = useState("");
  const dict = useDictation({
    where,
    onFinal: (t) => setValue((v) => (v ? v.replace(/\s+$/, "") + " " : "") + t),
    onInterim: setInterim
  });
  const shown = dict.listening && interim ? (value ? value.replace(/\s+$/, "") + " " : "") + interim : value;

  return (
    <div className="composer-wrap">
      {dict.listening ? (
        <p className="dict-status" role="status"><span className="rec-dot" aria-hidden="true" /><span>Listening… Tap the microphone when you're done. You can edit the text before sending.</span></p>
      ) : dict.error ? (
        <p className="dict-status err" role="alert">
          <span>{DICTATION_ERRORS[dict.error] || "Dictation stopped. You can type instead."}</span>
          <button type="button" className="link-btn sm" onClick={dict.clearError}>OK</button>
        </p>
      ) : null}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); if (dict.listening) dict.stop(); onSend(); }}>
        {leading}
        <label htmlFor={id} className="sr">{placeholder}</label>
        <input type="text" id={id} autoComplete="off" placeholder={dict.listening ? "Listening… speak now" : placeholder}
          value={shown} readOnly={dict.listening} onChange={(e) => setValue(e.target.value)} />
        {dict.supported ? (
          <button type="button" className={"mic-btn" + (dict.listening ? " on" : "")} disabled={disabled}
            aria-pressed={dict.listening} aria-label={dict.listening ? "Stop dictating" : "Dictate instead of typing"}
            title={dict.listening ? "Stop dictating" : "Dictate instead of typing"} onClick={dict.toggle}>
            <Icon d={dict.listening ? STOP : MIC} size={20} fill={dict.listening} />
          </button>
        ) : null}
        <button type="submit" className="send-btn" aria-label="Send" disabled={disabled}><Icon d={I.send} size={20} /></button>
      </form>
    </div>
  );
}
