// All server calls go through here. The browser never sees a secret or a token.
// A demo build (VITE_DEMO=true) swaps in made-up data that never leaves the browser.
import { demoApi } from "./demo.js";

export const DEMO = import.meta.env.VITE_DEMO === "true";

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || res.statusText), { status: res.status, code: body.code });
  return body;
}

export const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } };

const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body) });

const realApi = {
  me: () => request("/api/auth/me"),
  // Signing in and connecting Gmail are the same trip to Google.
  signIn: () => { window.location.href = "/api/gmail/connect"; },
  logout: () => post("/api/auth/logout", {}),

  data: () => request("/api/data"),
  save: (kind, payload) => post("/api/save", { kind, ...payload }),
  thread: (id) => request(`/api/thread?id=${encodeURIComponent(id)}`),
  explain: (payload) => post("/api/explain", payload),
  scout: (payload) => post("/api/scout", payload),
  scoutDraft: (email, text) => post("/api/scout/draft", { email, text }),

  gmailStatus: () => request("/api/gmail/status"),
  gmailDisconnect: () => post("/api/gmail/status", { action: "disconnect" }),
  // Reconnect: asks Google for full permissions again (Calendar, drafts), then comes back.
  connectGmail: (from = "settings") => { window.location.href = `/api/gmail/connect?consent=1${from === "settings" ? "&return=settings" : ""}`; },

  connections: () => request("/api/connections"),
  connectGoogle: (clientId, clientSecret) => post("/api/connections", { service: "google", clientId, clientSecret }),
  connectKey: (service, key) => post("/api/connections", { service, action: "connect", key }),
  lyrics: (title, artist) => request(`/api/lyrics?${new URLSearchParams({ title, artist })}`),
  disconnectKey: (service) => post("/api/connections", { service, action: "disconnect" }),
  findEmail: (person) => post("/api/apollo/find", person),

  calendar: (from, to) => request(`/api/calendar?${new URLSearchParams({ from, to, tz: localZone() })}`),
  busy: (days = 7) => request(`/api/calendar?${new URLSearchParams({ busy: "1", days: String(days), tz: localZone() })}`),
  bookCall: (call) => post("/api/calendar", { ...call, tz: localZone() }),

  automation: () => request("/api/automation"),
  automationAction: (action, extra = {}) => post("/api/automation", { action, ...extra }),

  scheduled: () => request("/api/scheduled"),
  scheduledAction: (action, id) => post("/api/scheduled", { action, id }),

  writeReply: (threadId, times) => post("/api/reply-draft", { threadId, action: "write", times }),
  saveReplyDraft: (threadId, text) => post("/api/reply-draft", { threadId, action: "save", text }),

  hobbyData: (id) => request(`/api/hobby?id=${id}`),
  saveHobby: (id, data) => post(`/api/hobby?id=${id}`, { data }),
  watchlist: (list = "stocks") => request(`/api/watchlist${list === "crypto" ? "?list=crypto" : ""}`),
  watchAction: (action, extra = {}, list = "stocks") => post(`/api/watchlist${list === "crypto" ? "?list=crypto" : ""}`, { action, ...extra }),
  pitches: () => request("/api/pitches"),
  pitchAction: (action, extra = {}) => post("/api/pitches", { action, ...extra }),
  uploadDeck: async (id, file) => {
    const res = await fetch(`/api/pitch-deck?${new URLSearchParams({ id, name: file.name })}`, {
      method: "POST", credentials: "same-origin", headers: { "content-type": file.type || "application/octet-stream" }, body: file,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || (res.status === 413 ? "Decks can be up to 5 MB." : res.statusText));
    return body;
  },
  removeDeck: (id) => request(`/api/pitch-deck?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
  deckUrl: (id) => `/api/pitch-deck?id=${encodeURIComponent(id)}`,

  send: (payload) => post("/api/send", payload),
  syncReplies: () => request("/api/emails", { method: "POST" }),
  // Anything new in Gmail since the last check? Cheap; called every ~20s while the dashboard is open.
  live: () => request("/api/live"),

  importScan: (range, pageToken = "") =>
    request(`/api/import/scan?range=${encodeURIComponent(range)}&pageToken=${encodeURIComponent(pageToken)}`),
  importSave: (threadIds) => post("/api/import/save", { threadIds }),
  importClear: () => post("/api/import/save", { action: "clear" }),
};

export const api = DEMO ? demoApi : realApi;
