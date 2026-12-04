// Helpers for the Vercel functions in this folder (files starting with _ are not routes).
import { readEnv, codeOk, makeStore } from "../server/core.js";

export const cfg = () => readEnv(process.env);
export const store = () => makeStore(cfg());
export const json = (obj, status = 200) => Response.json(obj, { status, headers: { "cache-control": "no-store" } });
export function denied(request) {
  return codeOk(cfg(), request.headers.get("x-study-code")) ? null : json({ error: { type: "bad_code", message: "Wrong or missing study code." } }, 401);
}
export const fail = (e) => json({ error: { type: "server_error", message: String((e && e.message) || e) } }, 500);
