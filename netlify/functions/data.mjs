// GET /api/data → everything the pages need: your email log, contact edits, sync info.
import { getMeta, getOverrides, listEmails } from "./_lib/emails.mjs";
import { connection, isConfigured } from "./_lib/gmail.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async () => {
  const [emails, overrides, meta, gmail] = await Promise.all([
    listEmails(), getOverrides(), getMeta(), isConfigured() ? connection() : null,
  ]);
  return json({
    emails,
    overrides,
    meta,
    gmail: { connected: Boolean(gmail), email: gmail?.email || null },
  });
});

export const config = { path: "/api/data" };
