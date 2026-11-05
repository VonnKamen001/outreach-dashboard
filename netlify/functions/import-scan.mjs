// GET /api/import/scan?range=12m|all&pageToken=… → one page of Sent mail, each judged
// as likely outreach or not. The browser calls this repeatedly until there's no next page.
import { connection, header, listSentPage } from "./_lib/gmail.mjs";
import { listEmails } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { classify, decodeEntities, firmFromEmail, nameFromAddress, parseAddressList } from "./_lib/people.mjs";
import { json } from "./_lib/session.mjs";

const RANGES = { "3m": 92, "6m": 183, "12m": 366, "24m": 731 };

export default protect(async (req) => {
  const saved = await connection();
  if (!saved) return json({ error: "Connect Gmail in Settings first.", code: "not_connected" }, 409);

  const url = new URL(req.url);
  const range = url.searchParams.get("range") || "12m";
  const days = RANGES[range];
  const after = days ? new Date(Date.now() - days * 864e5).toISOString().slice(0, 10).replace(/-/g, "/") : null;

  const [{ messages, nextPageToken, estimate }, emails] = await Promise.all([
    listSentPage({ after, pageToken: url.searchParams.get("pageToken") || undefined }),
    listEmails(),
  ]);
  const imported = new Set(emails.map((e) => e.threadId));
  const me = saved.email.toLowerCase();

  const candidates = messages.flatMap((m) => {
    const all = [...parseAddressList(header(m, "To")), ...parseAddressList(header(m, "Cc"))].filter((a) => a.email !== me);
    const to = all[0];
    if (!to) return [];
    const subject = decodeEntities(header(m, "Subject"));
    const snippet = decodeEntities(m.snippet || "");
    const isReply = Boolean(header(m, "In-Reply-To"));
    const { likely, reason } = classify({ to, subject, snippet, isReply, recipients: all.length });
    return [{
      threadId: m.threadId,
      to: to.email,
      name: nameFromAddress(to),
      firm: firmFromEmail(to.email),
      subject: subject || "(no subject)",
      snippet: snippet.slice(0, 160),
      sentAt: new Date(Number(m.internalDate)).toISOString(),
      isReply,
      likely,
      reason,
      imported: imported.has(m.threadId),
    }];
  });

  return json({ candidates, nextPageToken, estimate });
});

export const config = { path: "/api/import/scan" };
