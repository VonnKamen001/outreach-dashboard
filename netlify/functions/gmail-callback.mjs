// GET /api/gmail/callback → Google returns here; we store the (encrypted) token.
// Trust comes from the one-time state cookie that /connect set for a signed-in session.
import { exchangeCode } from "./_lib/gmail.mjs";
import { readCookie } from "./_lib/http.mjs";
import { safeEqual } from "./_lib/session.mjs";

const back = (query, returnTo = "/settings") =>
  new Response(null, {
    status: 302,
    headers: {
      location: `${returnTo}?${query}`,
      "set-cookie": "od_oauth_state=; Path=/api/gmail; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
      "cache-control": "no-store",
    },
  });

export default async (req) => {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") || "";
  const [expected, where] = (readCookie(req, "od_oauth_state") || "").split(".");
  const to = where === "setup" ? "/" : "/settings";
  if (!expected || !safeEqual(state, expected)) return back("gmail=error&reason=state", to);
  if (url.searchParams.get("error")) return back(`gmail=error&reason=${encodeURIComponent(url.searchParams.get("error"))}`, to);

  try {
    const email = await exchangeCode(req, url.searchParams.get("code"));
    return back(`gmail=connected&email=${encodeURIComponent(email)}`, to);
  } catch (err) {
    console.error(err);
    return back(`gmail=error&reason=${encodeURIComponent(err.code || "exchange")}`, to);
  }
};

export const config = { path: "/api/gmail/callback" };
