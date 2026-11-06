// GET /api/emails → your sent-email log (newest first). POST → check Gmail for replies now.
import { listEmails, syncReplies } from "./_lib/emails.mjs";
import { detectCalls } from "./_lib/gcal.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  const sync = req.method === "POST" ? await syncReplies() : null;
  if (sync) sync.calls = await detectCalls().catch((e) => ({ error: e.message }));
  return json({ emails: await listEmails(), sync });
});

export const config = { path: "/api/emails" };
