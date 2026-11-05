import { clearSessionCookie, json } from "./_lib/session.mjs";

export default async () => json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });

export const config = { path: "/api/auth/logout" };
