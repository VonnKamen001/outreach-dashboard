// GET /api/gmail/connect → sends you to Google's consent screen.
import { randomBytes } from "node:crypto";
import { authUrl, isConfigured } from "./_lib/gmail.mjs";
import { json, requireSession } from "./_lib/session.mjs";

export default async (req) => {
  const denied = requireSession(req);
  if (denied) return denied;
  if (!isConfigured()) return json({ error: "Add GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in Netlify first." }, 500);

  const state = randomBytes(24).toString("base64url");
  const back = new URL(req.url).searchParams.get("return") === "setup" ? "setup" : "settings";
  return new Response(null, {
    status: 302,
    headers: {
      location: authUrl(req, state),
      // Lax so the cookie comes back on Google's redirect to /callback.
      "set-cookie": `od_oauth_state=${state}.${back}; Path=/api/gmail; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "cache-control": "no-store",
    },
  });
};

export const config = { path: "/api/gmail/connect" };
