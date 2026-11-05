// POST /api/send → sends one email through your Gmail and logs it.
import { randomUUID } from "node:crypto";
import { sendEmail } from "./_lib/gmail.mjs";
import { recordSend } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const { to, subject, body, template = "Custom", templateId = null, variant = null, explanation = null, fields = {} } = await req.json().catch(() => ({}));

  if (!EMAIL.test(to || "")) return json({ error: "That recipient address doesn't look right." }, 400);
  if (!subject?.trim() || !body?.trim()) return json({ error: "Add a subject and a message before sending." }, 400);
  if (/\{(first_name|firm|role|school)\}/.test(subject + body)) {
    return json({ error: "Some merge fields are still empty, like {first_name}. Fill them in first." }, 400);
  }

  const id = randomUUID();
  const sent = await sendEmail({
    to: to.trim(),
    toName: [fields.first_name, fields.last_name].filter(Boolean).join(" "),
    subject: subject.trim(),
    text: body,
    // Open tracking switches on in a later step (the pixel needs a public endpoint).
    pixelUrl: null,
  });

  const entry = {
    id, ...sent,
    to: to.trim(), subject: subject.trim(), body, template, templateId,
    variant: variant === "A" || variant === "B" ? variant : null,
    explanation: explanation && typeof explanation === "object" ? explanation : null,
    fields, source: "dashboard", lastFromMe: true, lastAt: new Date().toISOString(), messageCount: 1,
    sentAt: new Date().toISOString(), status: "Sent", repliedAt: null,
  };
  await recordSend(entry);
  return json({ ok: true, email: entry });
});

export const config = { path: "/api/send" };
