// GET  /api/connections → what's connected (Gmail, Apollo, AI).
// POST /api/connections {service:"apollo"|"anthropic"|"brave"|"musixmatch", action:"connect", key} → checks the key, then saves it encrypted.
// POST /api/connections {service, action:"disconnect"}
import { SCOPE, connection, googleCreds, hasScope, redirectUri, removeGoogleCreds, saveGoogleCreds } from "./_lib/gmail.mjs";
import { keyInfo, removeKey, saveKey, siteAIKeyFor } from "./_lib/keys.mjs";
import { currentUser } from "./_lib/store.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

async function checkApollo(key) {
  const res = await fetch("https://api.apollo.io/api/v1/auth/health", { headers: { "x-api-key": key, "cache-control": "no-cache" } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403 || data.is_logged_in === false) return "Apollo didn't accept that key. Copy it again from Apollo → Settings → Integrations → API Keys.";
  if (!res.ok) return `Apollo couldn't be reached (error ${res.status}). Try again in a minute.`;
  return null;
}

async function checkAnthropic(key) {
  const res = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
  if (res.status === 401 || res.status === 403) return "That key wasn't accepted. Create a new one at platform.claude.com → API keys and paste the whole thing (it starts with sk-ant-).";
  if (!res.ok) return `Anthropic couldn't be reached (error ${res.status}). Try again in a minute.`;
  return null;
}

async function checkBrave(key) {
  const res = await fetch("https://api.search.brave.com/res/v1/web/search?q=investment%20banking&count=1", { headers: { accept: "application/json", "X-Subscription-Token": key } });
  if (res.status === 401 || res.status === 403 || res.status === 422) return "Brave didn't accept that key. Copy it from api-dashboard.search.brave.com → API keys.";
  if (res.status === 429) return null; // valid key, just rate limited
  if (!res.ok) return `Brave couldn't be reached (error ${res.status}). Try again in a minute.`;
  return null;
}

// Musixmatch answers every call with HTTP 200 and puts the real status inside the reply.
async function checkMusixmatch(key) {
  const res = await fetch(`https://api.musixmatch.com/ws/1.1/chart.artists.get?page=1&page_size=1&country=us&format=json&apikey=${encodeURIComponent(key)}`).catch(() => null);
  if (!res) return "Musixmatch couldn't be reached. Try again in a minute.";
  const code = (await res.json().catch(() => ({})))?.message?.header?.status_code;
  if (code === 401) return "Musixmatch didn't accept that key. Copy it from your account at developer.musixmatch.com.";
  if (code === 402) return null; // valid key, today's limit used up
  if (code !== 200) return `Musixmatch had a problem (code ${code ?? res.status}). Try again in a minute.`;
  return null;
}

const CHECKS = { apollo: checkApollo, anthropic: checkAnthropic, brave: checkBrave, musixmatch: checkMusixmatch };

async function status(req) {
  const google = await googleCreds();
  const saved = google ? await connection() : null;
  const [apollo, anthropic, brave, musixmatch] = await Promise.all([keyInfo("apollo"), keyInfo("anthropic"), keyInfo("brave"), keyInfo("musixmatch")]);
  return {
    gmail: {
      configured: Boolean(google), viaSettings: Boolean(google?.viaSettings),
      clientIdEnd: google ? google.id.split(".")[0].slice(-6) : null,
      connected: Boolean(saved), email: saved?.email || null, redirectUri: redirectUri(req),
      calendar: hasScope(saved, SCOPE.calendar), drafts: hasScope(saved, SCOPE.drafts),
    },
    apollo, brave, musixmatch,
    // Your own key, if you pasted one, is the one in use; otherwise the site's built-in key, if it has one.
    anthropic: anthropic.connected ? { ...anthropic, hasFallback: Boolean(siteAIKeyFor()) } : siteAIKeyFor() ? { connected: true, viaSettings: true } : anthropic,
    // Only the owner sets the site's Google app keys; everyone else just signs in with Google.
    owner: Boolean(currentUser()?.owner),
  };
}

export default protect(async (req) => {
  if (req.method === "POST") {
    const { service, action, key = "", clientId = "", clientSecret = "" } = await req.json().catch(() => ({}));
    if (service === "google") {
      if (!currentUser()?.owner) return json({ error: "Only the site owner can change the Google app keys." }, 403);
      if (action === "disconnect") await removeGoogleCreds();
      else {
        const id = String(clientId).trim(), secret = String(clientSecret).trim();
        if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return json({ error: "The Client ID should end in .apps.googleusercontent.com" }, 400);
        if (secret.length < 10 || /\s/.test(secret)) return json({ error: "Paste the whole Client secret (it usually starts with GOCSPX-)." }, 400);
        try { await saveGoogleCreds(req, id, secret); } catch (e) { return json({ error: e.message }, e.status || 400); }
      }
      return json(await status(req));
    }
    if (!CHECKS[service]) return json({ error: "That service can't be connected with a key." }, 400);
    if (action === "disconnect") {
      await removeKey(service);
    } else {
      const clean = String(key).trim();
      if (clean.length < 12 || clean.length > 300 || /\s/.test(clean)) return json({ error: "That doesn't look like an API key. Paste the whole key." }, 400);
      const problem = await CHECKS[service](clean);
      if (problem) return json({ error: problem }, 400);
      await saveKey(service, clean);
    }
  }
  return json(await status(req));
});

export const config = { path: "/api/connections" };
