// GET /api/gmail/status · POST /api/gmail/status {action:"disconnect"}
import { connection, disconnect, isConfigured, redirectUri } from "./_lib/gmail.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req, _ctx, user) => {
  if (req.method === "POST") {
    const { action } = await req.json().catch(() => ({}));
    if (action === "disconnect") await disconnect();
  }
  const configured = await isConfigured();
  const saved = configured ? await connection() : null;
  return json({
    configured,
    connected: Boolean(saved),
    email: saved?.email || null,
    connectedAt: saved?.connectedAt || null,
    redirectUri: redirectUri(req),
    owner: user.owner,
  });
});

export const config = { path: "/api/gmail/status" };
