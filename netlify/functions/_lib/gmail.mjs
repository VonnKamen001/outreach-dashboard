// Gmail API helpers: OAuth connect, token refresh, sending, and reply detection.
// Uses plain fetch against Google's REST endpoints, so there is no googleapis dependency.
import { getJSON, remove, setJSON } from "./store.mjs";
import { seal, unseal } from "./seal.mjs";
import { getKey, removeKey, saveKey } from "./keys.mjs";

export const SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",     // send as you
  "https://www.googleapis.com/auth/gmail.readonly", // see replies in your threads
];

const TOKEN_KEY = "gmail/token";
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailError extends Error {
  constructor(message, code = "gmail_error", status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/* ───────────── Google keys: from Netlify settings, or pasted in during setup ───────────── */

export async function googleCreds() {
  if (process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET) {
    return { id: process.env.GMAIL_CLIENT_ID, secret: process.env.GMAIL_CLIENT_SECRET, viaSettings: true };
  }
  const stored = await getKey("google");
  if (!stored) return null;
  try { const { id, secret } = JSON.parse(stored); return id && secret ? { id, secret } : null; } catch { return null; }
}
export const isConfigured = async () => Boolean(await googleCreds());

async function creds() {
  const c = await googleCreds();
  if (!c) throw new GmailError("Google sign-in isn't set up yet. Add your Google keys in Settings.", "not_configured", 409);
  return c;
}

// Checks a pasted Client ID + secret with Google before saving them.
// A made-up code gets "invalid_grant" for real keys and "invalid_client" for wrong ones.
export async function saveGoogleCreds(req, id, secret) {
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, code: "setup-check", grant_type: "authorization_code", redirect_uri: redirectUri(req) }),
  });
  const data = await res.json().catch(() => ({}));
  if (data.error === "invalid_client" || data.error === "unauthorized_client") {
    throw new GmailError("Google didn't accept that Client ID and secret. Copy both again from the client you created.", "bad_client", 400);
  }
  const before = await googleCreds();
  if (before && !before.viaSettings && before.id !== id) await disconnect(); // old Gmail access belongs to the old keys
  await saveKey("google", JSON.stringify({ id, secret }));
}
export async function removeGoogleCreds() {
  await disconnect();
  await removeKey("google");
}

export function redirectUri(req) {
  const base = process.env.PUBLIC_BASE_URL || new URL(req.url).origin;
  return `${base.replace(/\/$/, "")}/api/gmail/callback`;
}

export async function authUrl(req, state) {
  const { id } = await creds();
  const p = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // ask for a refresh token
    prompt: "consent",      // always return one, even on reconnect
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH}?${p}`;
}

async function tokenRequest(params) {
  const { id, secret } = await creds();
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: id,
      client_secret: secret,
      ...params,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const expired = data.error === "invalid_grant";
    throw new GmailError(
      expired ? "Gmail access was revoked or expired. Reconnect Gmail in Settings." : data.error_description || "Google token request failed",
      expired ? "reconnect_needed" : "token_error",
      expired ? 401 : 502,
    );
  }
  return data;
}

export async function exchangeCode(req, code) {
  const data = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(req) });
  if (!data.refresh_token) {
    throw new GmailError("Google didn't return a refresh token. Remove the app at myaccount.google.com/permissions and connect again.", "no_refresh_token", 400);
  }
  const profile = await gmailFetch("/profile", {}, data.access_token);
  await setJSON(TOKEN_KEY, {
    refresh: seal(data.refresh_token, (await creds()).secret),
    email: profile.emailAddress,
    scope: data.scope,
    connectedAt: new Date().toISOString(),
  });
  cached = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return profile.emailAddress;
}

export async function connection() {
  return getJSON(TOKEN_KEY, null);
}

export async function disconnect() {
  const saved = await connection();
  const c = await googleCreds();
  if (saved && c) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(unseal(saved.refresh, c.secret))}`, { method: "POST" });
    } catch {}
  }
  await remove(TOKEN_KEY);
  cached = null;
}

// Access tokens last an hour; keep one per warm function instance.
let cached = null;
async function accessToken() {
  if (cached && cached.exp > Date.now()) return cached.token;
  const saved = await connection();
  if (!saved) throw new GmailError("Gmail isn't connected yet. Connect it in Settings.", "not_connected", 409);
  const data = await tokenRequest({ refresh_token: unseal(saved.refresh, (await creds()).secret), grant_type: "refresh_token" });
  cached = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return cached.token;
}

export async function gmailFetch(path, options = {}, token) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { authorization: `Bearer ${token || (await accessToken())}`, "content-type": "application/json", ...options.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new GmailError(data.error?.message || `Gmail API error ${res.status}`, "api_error", res.status === 401 ? 401 : 502);
  return data;
}

/* ───────────── sending ───────────── */

const encodeWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);
const formatAddress = (name, email) => (name ? `${encodeWord(name.replace(/"/g, ""))} <${email}>` : email);
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function buildMime({ from, fromName, to, toName, subject, text, pixelUrl }) {
  const boundary = `od_${Math.random().toString(36).slice(2)}`;
  const html =
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5">` +
    escapeHtml(text).replace(/\n/g, "<br>") +
    `</div>` +
    (pixelUrl ? `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:block;border:0">` : "");
  const lines = [
    `From: ${formatAddress(fromName, from)}`,
    `To: ${formatAddress(toName, to)}`,
    `Subject: ${encodeWord(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(text).toString("base64"),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(html).toString("base64"),
    `--${boundary}--`,
  ];
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}

export async function sendEmail({ to, toName, subject, text, pixelUrl }) {
  const saved = await connection();
  if (!saved) throw new GmailError("Gmail isn't connected yet. Connect it in Settings.", "not_connected", 409);
  const raw = buildMime({
    from: saved.email,
    fromName: process.env.GMAIL_SENDER_NAME || (await getJSON("settings", {})).name || "",
    to, toName, subject, text, pixelUrl,
  });
  const sent = await gmailFetch("/messages/send", { method: "POST", body: JSON.stringify({ raw }) });
  return { messageId: sent.id, threadId: sent.threadId, from: saved.email };
}

/* ───────────── reading ───────────── */

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export const header = (m, name) =>
  (m.payload?.headers || []).find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

// One page of your Sent mail with the headers needed to judge it.
export async function listSentPage({ after, pageToken, max = 40 }) {
  const q = ["in:sent", "-in:chats", after ? `after:${after}` : ""].filter(Boolean).join(" ");
  const p = new URLSearchParams({ q, maxResults: String(max) });
  if (pageToken) p.set("pageToken", pageToken);
  const list = await gmailFetch(`/messages?${p}`);
  const ids = (list.messages || []).map((m) => m.id);
  const fields = ["To", "Cc", "Subject", "In-Reply-To"].map((h) => `metadataHeaders=${h}`).join("&");
  const messages = await mapLimit(ids, 10, (id) => gmailFetch(`/messages/${id}?format=metadata&${fields}`));
  return { messages, nextPageToken: list.nextPageToken || null, estimate: list.resultSizeEstimate || 0 };
}

const BOUNCE = /mailer-daemon|postmaster/i;

const fromHeader = (m) => header(m, "From");
const nameOf = (from) => (from.match(/^\s*"?([^"<]*?)"?\s*</)?.[1] || from.split("@")[0]).trim();
const decode = (s = "") =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function loadThread(threadId) {
  const fields = ["From", "To", "Subject"].map((h) => `metadataHeaders=${h}`).join("&");
  const t = await gmailFetch(`/threads/${threadId}?format=metadata&${fields}`);
  return (t.messages || []).slice().sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
}

// Your first message in a thread, the first reply after it, bounces, and who spoke last.
export async function threadSummary(threadId, myEmail) {
  const me = myEmail.toLowerCase();
  const msgs = await loadThread(threadId);
  const isMine = (m) => fromHeader(m).toLowerCase().includes(me);
  const firstMine = msgs.find(isMine);
  if (!firstMine) return null;
  const later = msgs.filter((m) => Number(m.internalDate) > Number(firstMine.internalDate) && !isMine(m));
  const reply = later.find((m) => !BOUNCE.test(fromHeader(m)));
  const human = msgs.filter((m) => !BOUNCE.test(fromHeader(m)));
  const last = human[human.length - 1] || firstMine;
  return {
    firstMine,
    startedByMe: msgs[0] === firstMine,
    replyAt: reply ? new Date(Number(reply.internalDate)).toISOString() : null,
    bounced: later.some((m) => BOUNCE.test(fromHeader(m))),
    messageCount: human.length,
    last: {
      fromMe: isMine(last),
      at: new Date(Number(last.internalDate)).toISOString(),
      snippet: decode(last.snippet || "").slice(0, 280),
    },
  };
}

// Every message in a thread, for the contact timeline.
export async function threadMessages(threadId, myEmail) {
  const me = myEmail.toLowerCase();
  const msgs = await loadThread(threadId);
  return msgs.map((m) => {
    const from = fromHeader(m);
    return {
      id: m.id,
      fromMe: from.toLowerCase().includes(me),
      bounce: BOUNCE.test(from),
      from: nameOf(from),
      subject: decode(header(m, "Subject")),
      at: new Date(Number(m.internalDate)).toISOString(),
      snippet: decode(m.snippet || ""),
    };
  });
}
