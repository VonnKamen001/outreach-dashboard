// POST /api/scout/draft { email, text } → saves Scout's email as a draft at the end of your Gmail
// conversation with that person. It is a draft only: you open Gmail and send it yourself.
import { connection, createDraft, threadTail } from "./_lib/gmail.mjs";
import { listEmails } from "./_lib/emails.mjs";
import { str } from "./_lib/clean.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const saved = await connection();
  if (!saved) return json({ error: "Connect Gmail in Settings first.", code: "not_connected" }, 409);
  const body = await req.json().catch(() => ({}));
  const to = str(body.email, 200).toLowerCase();
  const text = str(body.text, 8000);
  if (!text) return json({ error: "The email is empty." }, 400);
  // Only people the dashboard already tracks, in the conversation it already tracks.
  const mine = (await listEmails()).filter((e) => e.to?.toLowerCase() === to && e.threadId).sort((a, b) => String(b.lastAt || b.sentAt).localeCompare(String(a.lastAt || a.sentAt)));
  if (!mine.length) return json({ error: "There's no conversation with that person to add a draft to." }, 404);
  try {
    const threadId = mine[0].threadId;
    const tail = await threadTail(threadId);
    const d = await createDraft({ threadId, to: mine[0].to, subject: tail?.subject || mine[0].subject, text, inReplyTo: tail?.messageId, references: tail?.references });
    return json({ ok: true, threadId, ...d });
  } catch (err) {
    return json({ error: err.message, code: err.code }, err.status || 502);
  }
});

export const config = { path: "/api/scout/draft" };
