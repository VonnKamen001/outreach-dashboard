// Single-user session: an HMAC-signed, HttpOnly cookie.
// Every protected function calls requireSession(req) first.
import { createHmac, timingSafeEqual } from "node:crypto";
import { PRIVATE_SITE } from "./config.mjs";

const COOKIE = "od_session";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET missing or too short");
  return s;
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const sign = (payload) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba); // keep timing roughly constant
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export function createSessionCookie() {
  const days = Number(process.env.SESSION_DAYS || 7);
  const exp = Date.now() + days * 864e5;
  const payload = b64url(JSON.stringify({ sub: "owner", exp }));
  const token = `${payload}.${sign(payload)}`;
  return [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    `Max-Age=${Math.floor((exp - Date.now()) / 1000)}`,
  ].join("; ");
}

export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

// App password is skipped when the site is Private on Netlify (see config.mjs)
// or when DISABLE_APP_LOGIN is exactly "true". Anything else keeps it required.
export const loginDisabled = () => PRIVATE_SITE === true || process.env.DISABLE_APP_LOGIN === "true";

export function readSession(req) {
  if (loginDisabled()) return { sub: "owner", exp: Infinity };
  const raw = req.headers.get("cookie") || "";
  const match = raw.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!match) return null;
  const [payload, sig] = match.slice(COOKIE.length + 1).split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

// Returns a 401 Response when not logged in, otherwise null.
export function requireSession(req) {
  return readSession(req) ? null : json({ error: "unauthorized" }, 401);
}
