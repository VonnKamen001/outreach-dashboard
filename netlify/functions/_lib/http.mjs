import { json, readSession } from "./session.mjs";
import { runAs } from "./store.mjs";

// Wraps a handler: checks the session, runs it as that user, turns thrown errors into clean JSON.
// Pass { owner: true } for things only the owner may do (like changing the site's Google app keys).
export const protect = (handler, { owner = false } = {}) => async (req, context) => {
  const user = await readSession(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (owner && !user.owner) return json({ error: "Only the site owner can change this." }, 403);
  return runAs(user, async () => {
    try {
      return await handler(req, context, user);
    } catch (err) {
      console.error(err);
      return json({ error: err.message || "Something went wrong", code: err.code || "error" }, err.status || 500);
    }
  });
};

export const readCookie = (req, name) =>
  (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) || null;
