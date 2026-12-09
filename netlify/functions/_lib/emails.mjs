// The email log, contact edits, and sync metadata, kept as JSON documents in Netlify Blobs.
import { randomUUID } from "node:crypto";
import { getJSON, setJSON } from "./store.mjs";
import { GmailError, connection, header, mapLimit, threadSummary } from "./gmail.mjs";
import { decodeEntities, firmFromEmail, firstNameOf, nameFromAddress, parseAddressList } from "./people.mjs";

export const listEmails = () => getJSON("emails", []);
export const saveEmails = (emails) => setJSON("emails", emails);
export const getOverrides = () => getJSON("contact-overrides", {});
export const saveOverrides = (o) => setJSON("contact-overrides", o);
export const getMeta = () => getJSON("meta", {});

const byNewest = (a, b) => new Date(b.sentAt) - new Date(a.sentAt);

export async function recordSend(entry) {
  const emails = await listEmails();
  emails.unshift(entry);
  await saveEmails(emails);
}

export function applySummary(e, s) {
  e.messageCount = s.messageCount;
  e.lastFromMe = s.last.fromMe;
  e.lastAt = s.last.at;
  e.lastSnippet = s.last.snippet;
  if (s.bounced && !s.replyAt) {
    e.bounced = true;
    e.status = "Bounced";
  }
  if (s.replyAt) {
    e.repliedAt = s.replyAt;
    e.status = "Replied";
    e.responseHours = Math.max(0, Math.round((new Date(s.replyAt) - new Date(e.sentAt)) / 36e5));
  }
}

// Checks Gmail for replies to recent emails that haven't had one yet.
export async function syncReplies() {
  const saved = await connection();
  if (!saved) return { checked: 0, newReplies: 0, skipped: "not_connected" };

  const emails = await listEmails();
  const now = Date.now();
  const recent = (iso, days) => iso && now - new Date(iso) < days * 864e5;
  // Unanswered emails from the last 120 days, plus active conversations (to see who spoke last).
  const open = emails
    .filter((e) => e.threadId && !e.bounced && (
      (!e.repliedAt && recent(e.sentAt, 120)) ||
      (e.repliedAt && (recent(e.lastAt, 45) || recent(e.repliedAt, 60) || e.lastFromMe === undefined))
    ))
    .slice(0, 120);

  let newReplies = 0;
  await mapLimit(open, 8, async (e) => {
    try {
      const s = await threadSummary(e.threadId, saved.email);
      if (!s) return;
      const had = Boolean(e.repliedAt);
      applySummary(e, s);
      if (!had && e.repliedAt) newReplies++;
    } catch (err) {
      if (err.code === "reconnect_needed" || err.code === "not_connected") throw err;
    }
  });

  await saveEmails(emails);
  const at = new Date().toISOString();
  await setJSON("meta", { ...(await getMeta()), lastSync: at });
  return { checked: open.length, newReplies, at };
}

// Imports up to 15 Gmail threads per call (the browser sends them in batches).
export async function importThreads(threadIds = []) {
  const saved = await connection();
  if (!saved) throw new GmailError("Gmail isn't connected yet. Connect it in Settings.", "not_connected", 409);

  const emails = await listEmails();
  const have = new Set(emails.map((e) => e.threadId));
  const todo = [...new Set(threadIds)].filter((id) => typeof id === "string" && !have.has(id)).slice(0, 15);

  const found = await mapLimit(todo, 8, async (threadId) => {
    const s = await threadSummary(threadId, saved.email);
    if (!s) return null;
    const m = s.firstMine;
    const to = parseAddressList(header(m, "To")).find((a) => a.email !== saved.email.toLowerCase());
    if (!to) return null;
    const e = {
      id: randomUUID(),
      threadId,
      messageId: m.id,
      from: saved.email,
      to: to.email,
      toName: nameFromAddress(to),
      subject: decodeEntities(header(m, "Subject")) || "(no subject)",
      body: decodeEntities(m.snippet || ""),
      template: "Imported from Gmail",
      fields: { first_name: firstNameOf(to), firm: firmFromEmail(to.email), role: "", school: "" },
      sentAt: new Date(Number(m.internalDate)).toISOString(),
      status: "Sent",
      repliedAt: null,
      source: "gmail-import",
    };
    applySummary(e, s);
    return e;
  });

  const added = found.filter(Boolean);
  if (added.length) {
    // Re-read right before writing so a send that happened meanwhile isn't lost.
    const latest = await listEmails();
    const ids = new Set(latest.map((e) => e.threadId));
    await saveEmails([...latest, ...added.filter((e) => !ids.has(e.threadId))].sort(byNewest));
  }
  return { imported: added.length, alreadyHad: threadIds.length - todo.length };
}

// Removes everything that came from a Gmail import (keeps emails sent from the dashboard).
export async function clearImported() {
  const emails = await listEmails();
  const kept = emails.filter((e) => e.source !== "gmail-import");
  await saveEmails(kept);
  return { removed: emails.length - kept.length };
}
