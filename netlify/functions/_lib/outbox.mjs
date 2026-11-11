// Sending one email (now or later) and the queue of scheduled emails.
import { randomUUID } from "node:crypto";
import { sendEmail } from "./gmail.mjs";
import { recordSend } from "./emails.mjs";
import { getJSON, setJSON } from "./store.mjs";
import { str } from "./clean.mjs";

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const KEY = "scheduled";

// Checks an email before it's sent or queued. Returns an error message or the cleaned email.
export function prepare(p = {}) {
  const to = String(p.to || "").trim();
  if (!EMAIL.test(to)) return { error: "That recipient address doesn't look right." };
  if (!p.subject?.trim() || !p.body?.trim()) return { error: "Add a subject and a message before sending." };
  if (/\{(first_name|firm|role|school)\}/.test(p.subject + p.body)) return { error: "Some merge fields are still empty, like {first_name}. Fill them in first." };
  const fields = p.fields && typeof p.fields === "object" ? Object.fromEntries(Object.entries(p.fields).map(([k, v]) => [k, str(String(v ?? ""), 120)])) : {};
  return {
    email: {
      to, subject: p.subject.trim().slice(0, 300), body: String(p.body).slice(0, 20000),
      template: str(p.template, 80) || "Custom", templateId: str(p.templateId, 80) || null,
      variant: p.variant === "A" || p.variant === "B" ? p.variant : null,
      explanation: p.explanation && typeof p.explanation === "object" ? p.explanation : null,
      fields, linkedin: /linkedin\.com\/in\//i.test(p.linkedin || "") ? str(p.linkedin, 300).replace(/^http:\/\//i, "https://") : null,
    },
  };
}

export async function deliver(e) {
  const sent = await sendEmail({
    to: e.to, toName: [e.fields.first_name, e.fields.last_name].filter(Boolean).join(" "),
    subject: e.subject, text: e.body, pixelUrl: null,
  });
  const now = new Date().toISOString();
  const entry = {
    id: randomUUID(), ...sent, ...e, linkedin: undefined,
    source: e.source || "dashboard", lastFromMe: true, lastAt: now, messageCount: 1, sentAt: now, status: "Sent", repliedAt: null,
  };
  await recordSend(entry);
  if (e.linkedin) {
    const all = await getJSON("contact-overrides", {});
    const k = e.to.toLowerCase();
    if (!all[k]?.linkedin) { all[k] = { ...(all[k] || {}), linkedin: e.linkedin }; await setJSON("contact-overrides", all); }
  }
  return entry;
}

export const listScheduled = () => getJSON(KEY, []);

export async function schedule(e, sendAt) {
  const at = new Date(sendAt);
  if (Number.isNaN(+at)) return { error: "Pick when to send it." };
  if (+at < Date.now() + 60e3) return { error: "Pick a time at least a minute from now." };
  if (+at > Date.now() + 60 * 864e5) return { error: "You can schedule up to 60 days ahead." };
  const item = { id: randomUUID(), sendAt: at.toISOString(), createdAt: new Date().toISOString(), status: "pending", email: e };
  const all = await listScheduled();
  if (all.filter((x) => x.status === "pending").length >= 100) return { error: "You already have 100 emails scheduled." };
  await setJSON(KEY, [...all, item].sort((a, b) => a.sendAt.localeCompare(b.sendAt)));
  return { item };
}

export async function cancelScheduled(id) {
  const all = await listScheduled();
  const item = all.find((x) => x.id === id);
  if (!item || item.status === "sending" || (item.status === "pending" && +new Date(item.sendAt) <= Date.now())) return false;
  await setJSON(KEY, all.filter((x) => x.id !== id));
  return true;
}

// Sends everything that's due. Failures stay in the list with the reason.
export async function sendDue(now = Date.now()) {
  const all = await listScheduled();
  const due = all.filter((x) => x.status === "pending" && +new Date(x.sendAt) <= now);
  if (!due.length) return { sent: 0, failed: 0 };
  let sent = 0, failed = 0;
  for (const item of due) {
    item.status = "sending";
  }
  await setJSON(KEY, all); // claim them so an overlapping run doesn't send twice
  for (const item of due) {
    try { await deliver(item.email); item.status = "sent"; sent++; }
    catch (err) { item.status = "failed"; item.error = err.message; failed++; }
  }
  const latest = await listScheduled();
  const done = new Map(due.map((x) => [x.id, x]));
  await setJSON(KEY, latest
    .map((x) => done.get(x.id) || x)
    .filter((x) => x.status !== "sent"));
  return { sent, failed };
}
