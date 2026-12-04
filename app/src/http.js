// All calls to our own server go through here, so the study code is sent with each one.
// The code comes from the address (?code=...) once, then is remembered in this browser.
const KEY = "propagent.code";

export function getCode() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("code");
    if (fromUrl) { localStorage.setItem(KEY, fromUrl); return fromUrl; }
    return localStorage.getItem(KEY) || "";
  } catch (e) { return ""; }
}
export function setCode(c) {
  try { localStorage.setItem(KEY, c); } catch (e) { /* ignore */ }
}

export function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}), "x-study-code": getCode() };
  if (opts.body && !headers["content-type"]) headers["content-type"] = "application/json";
  return fetch(path, { ...opts, headers });
}
