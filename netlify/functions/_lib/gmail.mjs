// Gmail API helpers: OAuth connect, token refresh, sending, and reply detection.
// Uses plain fetch against Google's REST endpoints, so there is no googleapis dependency.
import { currentUser, getJSON, remove, setJSON } from "./store.mjs";
import { seal, unseal } from "./seal.mjs";
import { getKey, removeKey, saveKey } from "./keys.mjs";

export const SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",     // send as you
  "https://www.googleapis.com/auth/gmail.readonly", // see replies in your threads
  "https://www.googleapis.com/auth/gmail.compose",  // save reply drafts in your threads
  "https://www.googleapis.com/auth/calendar.events", // read your calendar, add calls you book
];
export const SCOPE = { calendar: SCOPES[3], drafts: SCOPES[2] };
// Older connections were made before Calendar and drafts existed; they need one reconnect.
export const hasScope = (saved, scope) => Boolean(saved?.scope?.split(" ").includes(scope));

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

export async function authUrl(req, state, { consent = true, hint = "" } = {}) {
  const { id } = await creds();
  const p = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // ask for a refresh token
    // "consent" makes Google send a new refresh token. Plain sign-ins skip it; Google still asks the first time.
    prompt: consent ? "consent" : "select_account",
    ...(hint ? { login_hint: hint } : {}),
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

// Step 1 of signing in: trade Google's code for tokens and find out whose account it is.
// Nothing is saved yet, because we don't know whose space to save it in until we have the email.
export async function exchangeCode(req, code) {
  const data = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(req) });
  const profile = await gmailFetch("/profile", {}, data.access_token);
  return { data, email: profile.emailAddress };
}

// Step 2, run as that user: keep the (encrypted) refresh token.
export async function saveConnection({ data, email }) {
  if (!data.refresh_token) {
    // Google only sends a refresh token on the first consent; an existing connection keeps its old one.
    const saved = await connection();
    if (saved?.email === email) return email;
    throw new GmailError("Google didn't return a refresh token. Remove the app at myaccount.google.com/permissions and sign in again.", "no_refresh_token", 400);
  }
  await setJSON(TOKEN_KEY, {
    refresh: seal(data.refresh_token, (await creds()).secret),
    email,
    scope: data.scope,
    connectedAt: new Date().toISOString(),
  });
  tokens.set(cacheKey(), { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 });
  return email;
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
  tokens.delete(cacheKey());
}

// Access tokens last an hour; keep one per user per warm function instance.
const tokens = new Map();
const cacheKey = () => { const u = currentUser(); if (!u) throw new Error("No signed-in user for Gmail"); return u.prefix || "owner"; };
async function accessToken() {
  const cached = tokens.get(cacheKey());
  if (cached && cached.exp > Date.now()) return cached.token;
  const saved = await connection();
  if (!saved) throw new GmailError("Gmail isn't connected yet. Connect it in Settings.", "not_connected", 409);
  const data = await tokenRequest({ refresh_token: unseal(saved.refresh, (await creds()).secret), grant_type: "refresh_token" });
  tokens.set(cacheKey(), { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 });
  return data.access_token;
}

export const gmailFetch = (path, options = {}, token) => googleFetch(`${API}${path}`, options, token);

// Any Google API (Gmail, Calendar) with your saved access.
export async function googleFetch(url, options = {}, token) {
  const res = await fetch(url, {
    ...options,
    headers: { authorization: `Bearer ${token || (await accessToken())}`, "content-type": "application/json", ...options.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 403 && /insufficient|scope/i.test(data.error?.message || "")) {
    throw new GmailError("Reconnect Google in Settings to allow Calendar and drafts.", "needs_scope", 403);
  }
  if (res.status === 403 && /has not been used|is disabled/i.test(data.error?.message || "")) {
    const which = /calendar/i.test(url) ? "Google Calendar API" : "Gmail API";
    throw new GmailError(`Turn on the ${which} in your Google Cloud project (APIs & Services → Library), then try again.`, "api_disabled", 403);
  }
  if (!res.ok) throw new GmailError(data.error?.message || `Google API error ${res.status}`, "api_error", res.status === 401 ? 401 : 502);
  return data;
}

/* ───────────── sending ───────────── */

// The name on outgoing mail: the one saved in Settings, or (for the owner only) the site's GMAIL_SENDER_NAME.
export async function senderName() {
  const own = (await getJSON("settings", {})).name || "";
  return own || (currentUser()?.owner ? process.env.GMAIL_SENDER_NAME || "" : "");
}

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
    fromName: await senderName(),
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

/* ───────────── reply drafts ───────────── */

const b64 = (s = "") => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
function plainText(part) {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) return b64(part.body.data);
  for (const p of part.parts || []) { const t = plainText(p); if (t) return t; }
  if (part.mimeType === "text/html" && part.body?.data) return b64(part.body.data).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
  return "";
}
// Drop the quoted history ("On Tue, ... wrote:") so only the new message is kept.
const trimQuoted = (t) => t.split(/\n(?:On .{5,200}wrote:|-{2,} ?Original Message|From: .+\nSent: )/)[0].replace(/\n>.*$/gm, "").trim();

// The latest message from the other person in a thread, with what's needed to reply in-thread.
export async function lastIncoming(threadId, myEmail) {
  const me = myEmail.toLowerCase();
  const t = await gmailFetch(`/threads/${threadId}?format=full`);
  const msgs = (t.messages || []).slice().sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
  const theirs = msgs.filter((m) => !header(m, "From").toLowerCase().includes(me) && !BOUNCE.test(header(m, "From")));
  const last = theirs[theirs.length - 1] || msgs[msgs.length - 1];
  if (!last) return null;
  const from = header(last, "From");
  return {
    from, fromName: nameOf(from), fromEmail: (from.match(/<([^>]+)>/)?.[1] || from).trim(),
    subject: header(last, "Subject") || header(msgs[0], "Subject"),
    messageId: header(last, "Message-ID") || header(last, "Message-Id"),
    references: header(last, "References"),
    text: trimQuoted(plainText(last.payload)).slice(0, 5000),
    mine: msgs.filter((m) => header(m, "From").toLowerCase().includes(me)).map((m) => trimQuoted(plainText(m.payload)).slice(0, 2000)).slice(-2),
  };
}

// A whole conversation as plain text, oldest first, for Scout to read before it writes.
export async function threadText(threadId, myEmail, max = 3500) {
  const me = myEmail.toLowerCase();
  const t = await gmailFetch(`/threads/${threadId}?format=full`);
  const msgs = (t.messages || []).slice().sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
  const parts = msgs.filter((m) => !BOUNCE.test(header(m, "From"))).map((m) => {
    const mine = header(m, "From").toLowerCase().includes(me);
    const day = new Date(Number(m.internalDate)).toISOString().slice(0, 10);
    return `${mine ? "YOU" : nameOf(header(m, "From"))} (${day}):\n${trimQuoted(plainText(m.payload)).slice(0, 1400)}`;
  });
  // Keep the newest messages when the conversation is long.
  let out = "";
  for (const part of parts.reverse()) { if (out.length + part.length > max) break; out = `${part}\n\n${out}`; }
  return { subject: header(msgs[0], "Subject"), text: out.trim() || parts[0]?.slice(0, max) || "" };
}

// What a new message needs to land at the end of a conversation.
export async function threadTail(threadId) {
  const fields = ["Subject", "Message-ID", "References"].map((h) => `metadataHeaders=${h}`).join("&");
  const t = await gmailFetch(`/threads/${threadId}?format=metadata&${fields}`);
  const msgs = (t.messages || []).slice().sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
  const last = msgs[msgs.length - 1];
  if (!last) return null;
  return { subject: header(msgs[0], "Subject") || header(last, "Subject"), messageId: header(last, "Message-ID") || header(last, "Message-Id"), references: header(last, "References") };
}

export async function createDraft({ threadId, to, subject, text, inReplyTo, references }) {
  const saved = await connection();
  if (!saved) throw new GmailError("Gmail isn't connected yet. Connect it in Settings.", "not_connected", 409);
  if (!hasScope(saved, SCOPE.drafts)) throw new GmailError("Reconnect Google in Settings to allow reply drafts.", "needs_scope", 403);
  const subj = /^re:/i.test(subject) ? subject : `Re: ${subject}`;
  const lines = [
    `From: ${formatAddress(await senderName(), saved.email)}`,
    `To: ${to}`,
    `Subject: ${encodeWord(subj)}`,
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${[references, inReplyTo].filter(Boolean).join(" ")}`] : []),
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(text).toString("base64"),
  ];
  const raw = Buffer.from(lines.join("\r\n")).toString("base64url");
  const d = await gmailFetch("/drafts", { method: "POST", body: JSON.stringify({ message: { raw, threadId } }) });
  return { draftId: d.id, messageId: d.message?.id };
}
