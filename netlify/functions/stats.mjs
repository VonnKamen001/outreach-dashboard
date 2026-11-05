// GET /api/stats → small real summary (kept for compatibility; pages use /api/data).
import { listEmails } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async () => {
  const emails = await listEmails();
  return json({
    sent: emails.length,
    replied: emails.filter((e) => e.repliedAt).length,
    bounced: emails.filter((e) => e.bounced).length,
  });
});

export const config = { path: "/api/stats" };
