// All server calls go through here. The browser never sees a secret or a token.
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

const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  me: () => request("/api/auth/me"),
  login: (password) => post("/api/auth/login", { password }),
  logout: () => post("/api/auth/logout", {}),

  data: () => request("/api/data"),
  save: (kind, payload) => post("/api/save", { kind, ...payload }),
  thread: (id) => request(`/api/thread?id=${encodeURIComponent(id)}`),
  explain: (payload) => post("/api/explain", payload),

  gmailStatus: () => request("/api/gmail/status"),
  gmailDisconnect: () => post("/api/gmail/status", { action: "disconnect" }),
  connectGmail: (from = "settings") => { window.location.href = `/api/gmail/connect${from === "setup" ? "?return=setup" : ""}`; },

  connections: () => request("/api/connections"),
  connectGoogle: (clientId, clientSecret) => post("/api/connections", { service: "google", clientId, clientSecret }),
  connectKey: (service, key) => post("/api/connections", { service, action: "connect", key }),
  disconnectKey: (service) => post("/api/connections", { service, action: "disconnect" }),
  findEmail: (person) => post("/api/apollo/find", person),

  send: (payload) => post("/api/send", payload),
  syncReplies: () => request("/api/emails", { method: "POST" }),

  importScan: (range, pageToken = "") =>
    request(`/api/import/scan?range=${encodeURIComponent(range)}&pageToken=${encodeURIComponent(pageToken)}`),
  importSave: (threadIds) => post("/api/import/save", { threadIds }),
  importClear: () => post("/api/import/save", { action: "clear" }),
};
