// Near-instant updates. Instead of re-reading every thread, ask Gmail "what changed since last time?"
// (one small call using Gmail's history id), then update only those threads:
//   - a tracked thread got a new message (a reply, or your follow-up)  → refresh its status
//   - you sent a new email from Gmail itself that looks like outreach  → add it, like Import would
import { applySummary, getMeta, importThreads, listEmails, saveEmails, syncReplies } from "./emails.mjs";
import { connection, gmailFetch, header, mapLimit, threadSummary } from "./gmail.mjs";
import { classify, decodeEntities, parseAddressList } from "./people.mjs";
import { setJSON } from "./store.mjs";

const saveMeta = async (patch) => setJSON("meta", { ...(await getMeta()), ...patch });

export async function checkChanges() {
  const saved = await connection();
  if (!saved) return { changed: false, skipped: "not_connected" };

  const meta = await getMeta();
  const { historyId: now } = await gmailFetch("/profile");
  if (!meta.historyId) {
    // First check ever: remember where Gmail is now. Older mail is what Import is for.
    await saveMeta({ historyId: now });
    return { changed: false, started: true };
  }
  if (String(now) === String(meta.historyId)) return { changed: false };

  // Which threads changed, and whether any new message in them is one you sent.
  const threads = new Map();
  try {
    let pageToken = "";
    for (let page = 0; page < 5; page++) {
      const q = new URLSearchParams({ startHistoryId: meta.historyId, historyTypes: "messageAdded", maxResults: "200" });
      if (pageToken) q.set("pageToken", pageToken);
      const h = await gmailFetch(`/history?${q}`);
      for (const item of h.history || []) {
        for (const { message: m } of item.messagesAdded || []) {
          const labels = m.labelIds || [];
          if (labels.includes("DRAFT") || labels.includes("CHAT")) continue;
          const t = threads.get(m.threadId) || { sent: [] };
          if (labels.includes("SENT")) t.sent.push(m.id);
          threads.set(m.threadId, t);
        }
      }
      if (!(pageToken = h.nextPageToken)) break;
    }
  } catch (err) {
    // Gmail only keeps about a week of history. If we're further behind, do a full check instead.
    if (!/not found|404/i.test(err.message)) throw err;
    const r = await syncReplies();
    await saveMeta({ historyId: now });
    return { changed: true, full: true, replies: r.newReplies };
  }

  const tracked = new Map((await listEmails()).map((e) => [e.threadId, e]));
  const changedTracked = [...threads.keys()].filter((id) => tracked.has(id)).slice(0, 40);
  const newSent = [...threads.entries()].filter(([id, t]) => !tracked.has(id) && t.sent.length).slice(0, 15);

  // 1. Refresh tracked threads.
  const summaries = new Map();
  await mapLimit(changedTracked, 8, async (id) => {
    const s = await threadSummary(id, saved.email).catch(() => null);
    if (s) summaries.set(id, s);
  });
  let replies = 0;
  if (summaries.size) {
    // Re-read right before writing so a send that happened meanwhile isn't lost.
    const emails = await listEmails();
    for (const e of emails) {
      const s = summaries.get(e.threadId);
      if (!s) continue;
      const had = Boolean(e.repliedAt);
      applySummary(e, s);
      if (!had && e.repliedAt) replies++;
    }
    await saveEmails(emails);
  }

  // 2. New outreach sent from Gmail: judge it the same way Import does, and add the likely ones.
  const me = saved.email.toLowerCase();
  const fields = ["To", "Cc", "Subject", "In-Reply-To"].map((h) => `metadataHeaders=${h}`).join("&");
  const picks = (await mapLimit(newSent, 8, async ([threadId, t]) => {
    const m = await gmailFetch(`/messages/${t.sent[0]}?format=metadata&${fields}`).catch(() => null);
    if (!m) return null;
    const all = [...parseAddressList(header(m, "To")), ...parseAddressList(header(m, "Cc"))].filter((a) => a.email !== me);
    if (!all[0]) return null;
    const { likely } = classify({
      to: all[0], subject: decodeEntities(header(m, "Subject")), snippet: decodeEntities(m.snippet || ""),
      isReply: Boolean(header(m, "In-Reply-To")), recipients: all.length,
    });
    return likely ? threadId : null;
  })).filter(Boolean);
  const imported = picks.length ? (await importThreads(picks)).imported : 0;

  const at = new Date().toISOString();
  await saveMeta({ historyId: now, lastSync: at });
  return { changed: Boolean(summaries.size || imported), replies, imported, updated: summaries.size, at };
}
