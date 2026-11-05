// GET /api/thread?id=… → every message in one Gmail conversation (for the contact timeline).
import { connection, threadMessages } from "./_lib/gmail.mjs";
import { listEmails } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  const saved = await connection();
  if (!saved) return json({ error: "Connect Gmail to see conversations.", code: "not_connected" }, 409);
  // Only threads the dashboard already tracks, so this can't be used to read arbitrary mail.
  const known = (await listEmails()).some((e) => e.threadId === id);
  if (!known) return json({ error: "Unknown conversation." }, 404);
  return json({ messages: await threadMessages(id, saved.email) });
});

export const config = { path: "/api/thread" };
