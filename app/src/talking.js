// 3D talking head for Option 4: TalkingHead by Mika Suominen (MIT), loaded from a CDN through the
// import map in index.html, with the MPFB/MakeHuman model in public/avatar-mpfb.glb.
let head = null;
let promise = null;
export let headState = "idle"; // idle | loading | ready | failed
const listeners = new Set();
const emit = () => listeners.forEach((f) => f(headState));
export const onHeadState = (f) => { listeners.add(f); return () => listeners.delete(f); };

export function loadHuman(el, onProgress) {
  if (promise) return promise;
  headState = "loading"; emit();
  promise = (async () => {
    try {
      const name = "talkinghead"; // resolved by the import map, not by Vite
      const mod = await import(/* @vite-ignore */ name);
      head = new mod.TalkingHead(el, {
        lipsyncModules: ["en"], lipsyncLang: "en", cameraView: "head",
        cameraRotateEnable: false, avatarMood: "neutral", modelFPS: 30
      });
      await head.showAvatar({ url: "/avatar-mpfb.glb", body: "F", avatarMood: "neutral", lipsyncLang: "en" }, (ev) => {
        if (ev && ev.lengthComputable && onProgress) onProgress(Math.round((ev.loaded / ev.total) * 100));
      });
      headState = "ready";
    } catch (e) {
      console.warn("3D face failed", e);
      head = null; headState = "failed";
    }
    emit();
    return headState === "ready";
  })();
  return promise;
}

export function startLips(spoken) {
  if (!head || headState !== "ready") return;
  try {
    if (head.audioCtx && head.audioCtx.state === "suspended") head.audioCtx.resume();
    head.stopSpeaking();
    const words = spoken.split(/\s+/).filter(Boolean);
    const wtimes = [], wdur = [];
    let t = 80;
    for (const w of words) {
      const n = w.replace(/[^A-Za-z0-9]/g, "").length;
      const d = Math.max(160, n * 66);
      wtimes.push(t); wdur.push(d);
      t += d + (/[.!?]$/.test(w) ? 320 : /[,;:]$/.test(w) ? 170 : 45);
    }
    const sr = head.audioCtx.sampleRate;
    const buf = head.audioCtx.createBuffer(1, Math.max(1, Math.ceil((sr * (t + 200)) / 1000)), sr);
    head.speakAudio({ audio: buf, words, wtimes, wdurations: wdur });
  } catch (e) { /* lips are optional */ }
}

export function stopLips() {
  try { if (head) head.stopSpeaking(); } catch (e) { /* ignore */ }
}
