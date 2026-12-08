// GET /api/auth/me → who is signed in.
import { json, readSession } from "./_lib/session.mjs";

export default async (req) => {
  const u = await readSession(req);
  return u ? json({ authenticated: true, email: u.email, owner: u.owner }) : json({ authenticated: false }, 401);
};

export const config = { path: "/api/auth/me" };
