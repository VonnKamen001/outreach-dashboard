import { json, loginDisabled, readSession } from "./_lib/session.mjs";

export default async (req) => {
  const s = readSession(req);
  return s ? json({ authenticated: true, loginDisabled: loginDisabled() }) : json({ authenticated: false }, 401);
};

export const config = { path: "/api/auth/me" };
