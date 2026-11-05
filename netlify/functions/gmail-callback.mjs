// GET /api/gmail/callback → Google returns here; we store the (encrypted) token.
// Trust comes from the one-time state cookie that /connect set for a signed-in session.
import { exchangeCode } from "./_lib/gmail.mjs";
import { readCookie } from "./_lib/http.mjs";
import { safeEqual } from "./_lib/session.mjs";

const back = (query) =>
  new Response(null, {
    status: 302,
    headers: {
      location: `/settings?${query}`,
      "set-cookie": "od_oauth_state=; Path=/api/gmail; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
      "cache-control": "no-store",
    },
  });

export default async (req) => {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") || "";
  const expected = readCookie(req, "od_oauth_state");
  if (!expected || !safeEqual(state, expected)) return back("gmail=error&reason=state");
  if (url.searchParams.get("error")) return back(`gmail=error&reason=${encodeURIComponent(url.searchParams.get("error"))}`);

  try {
    const email = await exchangeCode(req, url.searchParams.get("code"));
    return back(`gmail=connected&email=${encodeURIComponent(email)}`);
  } catch (err) {
    console.error(err);
    return back(`gmail=error&reason=${encodeURIComponent(err.code || "exchange")}`);
  }
};

export const config = { path: "/api/gmail/callback" };
