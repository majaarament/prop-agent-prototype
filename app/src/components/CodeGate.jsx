// Shown online when the server needs a study code (STUDY_CODE on Vercel) and this browser doesn't have it yet.
import { useState } from "react";
import { setCode } from "../http.js";

export default function CodeGate({ onDone }) {
  const [code, set] = useState("");
  const [tried, setTried] = useState(false);
  return (
    <div className="wrap">
      <div className="stage">
        <form className="phone gate" onSubmit={async (e) => { e.preventDefault(); setCode(code.trim()); setTried(true); await onDone(); }}>
          <div className="start">
            <span className="eyebrow">Prop Agent · Test session</span>
            <h2>Enter the study code</h2>
            <p>This prototype is only for people taking part in the study. The facilitator gives you the code.</p>
            <label htmlFor="studyCode" className="section-title">Study code</label>
            <input id="studyCode" className="field" autoComplete="off" autoCapitalize="off" spellCheck="false" value={code} onChange={(e) => set(e.target.value)} autoFocus />
            {tried ? <p className="note" role="alert" style={{ alignSelf: "stretch" }}>That code didn't work. Check it with the facilitator and try again.</p> : null}
            <button type="submit" className="btn primary wide" disabled={!code.trim()}>Continue</button>
          </div>
        </form>
      </div>
    </div>
  );
}
