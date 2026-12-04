// Browser side of the AI: calls our own server (/api/ai), which adds the key and forwards to Claude.
import { SYSTEM, normalize, parseJSON, apiError, readStream, toApiMessages } from "./prompt.js";
import { scriptedTurn } from "./scripted.js";
import { api } from "../http.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function callServer({ msgs, images, model, effort, signal, onThought }) {
  let r;
  try {
    r = await api("/api/ai", {
      method: "POST",
      body: JSON.stringify({ system: SYSTEM, messages: toApiMessages(msgs, images), model, effort }),
      signal
    });
  } catch (e) {
    throw e && e.name === "AbortError" ? { code: "cancelled" } : { code: "network", detail: String((e && e.message) || e) };
  }
  if (!r.ok) { const b = await r.json().catch(() => null); throw apiError(r.status, b); }
  try {
    const { text, thinking } = await readStream(r.body, onThought);
    return { out: normalize(parseJSON(text)), thinking, source: "live" };
  } catch (e) {
    if (e && e.name === "AbortError") throw { code: "cancelled" };
    throw e && e.code ? e : { code: "network", detail: String((e && e.message) || e) };
  }
}

async function playScript(msgs, signal, onThought) {
  const sc = scriptedTurn(msgs);
  const parts = sc.thinking.split(/(\s+)/);
  let acc = "";
  for (let i = 0; i < parts.length; i++) {
    if (signal.aborted) throw { code: "cancelled" };
    acc += parts[i];
    if (i % 8 === 0) { if (onThought) onThought(acc); await wait(40); }
  }
  if (onThought) onThought(acc);
  await wait(250);
  if (signal.aborted) throw { code: "cancelled" };
  return { out: normalize(sc.reply), thinking: sc.thinking, source: "scripted" };
}

// mode: "live" uses Claude through the server, "scripted" plays the boiler script.
export async function askAgent({ mode, msgs, images, model, effort, signal, onThought }) {
  if (mode === "live") {
    try {
      return await callServer({ msgs, images, model, effort, signal, onThought });
    } catch (e) {
      if (e && e.code === "no_key") { const r = await playScript(msgs, signal, onThought); r.fellBack = "no key on the server"; return r; }
      throw e;
    }
  }
  return playScript(msgs, signal, onThought);
}

export const ERROR_COPY = {
  rate_limited: "Too many requests right now. Wait a minute, then send your message again.",
  image_rejected: "I couldn't read that photo. Try a different one (JPEG or PNG).",
  refused: "I can't help with that message. Try describing the repair problem.",
  prompt_too_large: "This conversation got too long. The facilitator can start a new session.",
  bad_key: "The AI isn't connected right now. The facilitator needs to check the API key.",
  overloaded: "The AI is busy right now. Wait a few seconds, then send your message again.",
  network: "I can't reach the AI. Check the internet connection, then send your message again.",
  invalid_json: "I got muddled writing my answer. Send your message again.",
  bad_code: "This test session needs a study code. The facilitator can enter it."
};

// Photos are scaled down in the browser: a full-size copy for the AI, a small thumbnail to share with Henk's screen.
export function prepImage(file) {
  const p = { file, url: URL.createObjectURL(file), b64: null, mime: "image/jpeg", thumb: null };
  p.ready = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const draw = (max, q) => {
          const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL("image/jpeg", q);
        };
        p.b64 = draw(1568, 0.85).split(",")[1];
        p.thumb = draw(320, 0.7);
      } catch (e) { /* keep going without it */ }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = p.url;
  });
  return p;
}
