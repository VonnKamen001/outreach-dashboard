// Sessions: an HMAC-signed, HttpOnly cookie naming the Google account that signed in.
// Signing in happens through Google (see gmail-callback.mjs); there are no passwords.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { userFor } from "./store.mjs";

const COOKIE = "od_session";

// SESSION_SECRET from Netlify's settings if it's there; otherwise a random one made once and kept in Blobs.
let secretCache = null;
async function secret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) return process.env.SESSION_SECRET;
  if (secretCache) return secretCache;
  const s = getStore({ name: "outreach", consistency: "strong" });
  let k = await s.get("site/session-secret");
  if (!k) { k = randomBytes(48).toString("base64url"); await s.set("site/session-secret", k); }
  return (secretCache = k);
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const sign = async (payload) => createHmac("sha256", await secret()).update(payload).digest("base64url");

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba); // keep timing roughly constant
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export async function createSessionCookie(email) {
  const days = Number(process.env.SESSION_DAYS || 30);
  const exp = Date.now() + days * 864e5;
  const payload = b64url(JSON.stringify({ email: userFor(email).email, exp }));
  const token = `${payload}.${await sign(payload)}`;
  // Lax (not Strict) so the cookie set on Google's redirect back is kept for the next page load.
  return [`${COOKIE}=${token}`, "Path=/", "HttpOnly", "Secure", "SameSite=Lax", `Max-Age=${Math.floor((exp - Date.now()) / 1000)}`].join("; ");
}

export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// The signed-in user ({email, owner, prefix}), or null.
export async function readSession(req) {
  const raw = req.headers.get("cookie") || "";
  const match = raw.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!match) return null;
  const [payload, sig] = match.slice(COOKIE.length + 1).split(".");
  if (!payload || !sig || !safeEqual(sig, await sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.exp > Date.now() && data.email ? userFor(data.email) : null;
  } catch {
    return null;
  }
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
