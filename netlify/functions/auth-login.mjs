import { createSessionCookie, json, safeEqual } from "./_lib/session.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const expected = process.env.APP_PASSWORD;
  if (!expected) return json({ error: "APP_PASSWORD is not set" }, 500);

  let password = "";
  try {
    ({ password = "" } = await req.json());
  } catch {}

  // Small fixed delay makes online guessing slow.
  await new Promise((r) => setTimeout(r, 600));

  if (!safeEqual(password, expected)) return json({ error: "Wrong password" }, 401);

  return json({ ok: true }, 200, { "set-cookie": createSessionCookie() });
};

export const config = { path: "/api/auth/login" };
