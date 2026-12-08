// GET /api/gmail/connect → sends you to Google. This is both "Sign in" and "Reconnect Gmail":
// whoever signs in on Google's page is who you are when you come back (see gmail-callback.mjs).
//   ?return=settings  come back to Settings instead of the dashboard
//   ?consent=1        ask Google for fresh permissions (reconnect, or after a missing refresh token)
import { randomBytes } from "node:crypto";
import { authUrl, isConfigured } from "./_lib/gmail.mjs";
import { json } from "./_lib/session.mjs";

export default async (req) => {
  if (!(await isConfigured())) return json({ error: "Sign-in isn't set up on this site yet." }, 409);

  const q = new URL(req.url).searchParams;
  const state = randomBytes(24).toString("base64url");
  const back = q.get("return") === "settings" ? "settings" : "home";
  const consent = q.get("consent") === "1";
  return new Response(null, {
    status: 302,
    headers: {
      location: await authUrl(req, state, { consent, hint: (q.get("hint") || "").slice(0, 120) }),
      // Lax so the cookie comes back on Google's redirect to /callback.
      "set-cookie": `od_oauth_state=${state}.${back}; Path=/api/gmail; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "cache-control": "no-store",
    },
  });
};

export const config = { path: "/api/gmail/connect" };
