import { json, requireSession } from "./session.mjs";

// Wraps a handler: checks the session, turns thrown errors into clean JSON.
export const protect = (handler) => async (req, context) => {
  const denied = requireSession(req);
  if (denied) return denied;
  try {
    return await handler(req, context);
  } catch (err) {
    console.error(err);
    return json({ error: err.message || "Something went wrong", code: err.code || "error" }, err.status || 500);
  }
};

export const readCookie = (req, name) =>
  (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) || null;
