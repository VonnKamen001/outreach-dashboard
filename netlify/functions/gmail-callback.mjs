// GET /api/gmail/callback → Google returns here. Whoever signed in on Google's page is signed in here:
// we save their Gmail access in their own space and give them a session cookie.
// Trust comes from the one-time state cookie that /connect set.
import { exchangeCode, saveConnection } from "./_lib/gmail.mjs";
import { readCookie } from "./_lib/http.mjs";
import { createSessionCookie, safeEqual } from "./_lib/session.mjs";
import { rememberUser, runAs, userFor } from "./_lib/store.mjs";

const CLEAR_STATE = "od_oauth_state=; Path=/api/gmail; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
const go = (location, cookies = []) => {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const c of [CLEAR_STATE, ...cookies]) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
};

export default async (req) => {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") || "";
  const [expected, where] = (readCookie(req, "od_oauth_state") || "").split(".");
  const to = where === "settings" ? "/settings" : "/dashboard";
  const fail = (reason) => go(`${where === "settings" ? "/settings" : "/login"}?gmail=error&reason=${encodeURIComponent(reason)}`);
  if (!expected || !safeEqual(state, expected)) return fail("state");
  if (url.searchParams.get("error")) return fail(url.searchParams.get("error"));

  try {
    const got = await exchangeCode(req, url.searchParams.get("code"));
    const user = userFor(got.email);
    const email = await runAs(user, () => saveConnection(got));
    await rememberUser(user);
    return go(`${to}?gmail=connected&email=${encodeURIComponent(email)}`, [await createSessionCookie(email)]);
  } catch (err) {
    console.error(err);
    // No refresh token and nothing saved yet: go back to Google once more, this time asking for full consent.
    if (err.code === "no_refresh_token") return go(`/api/gmail/connect?consent=1${where === "settings" ? "&return=settings" : ""}`);
    return fail(err.code || "exchange");
  }
};

export const config = { path: "/api/gmail/callback" };
