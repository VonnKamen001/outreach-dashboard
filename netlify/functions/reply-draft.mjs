// POST /api/reply-draft {threadId, action:"write", times?} → a suggested reply to the latest message
// POST /api/reply-draft {threadId, action:"save", text}     → saves it as a draft in that Gmail thread
import { connection, createDraft, lastIncoming } from "./_lib/gmail.mjs";
import { askClaude } from "./_lib/ai.mjs";
import { anthropicKey } from "./_lib/keys.mjs";
import { getJSON } from "./_lib/store.mjs";
import { str } from "./_lib/clean.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const first = (name = "") => name.trim().split(/\s+/)[0] || "";

function template(their, me, times) {
  return [
    `Hi ${first(their.fromName) || "there"},`,
    "",
    "Thank you so much for getting back to me, I really appreciate it.",
    times ? `I'd love to find a time to talk. Would any of these work for you?\n${times}` : "I'd love to find a time to talk whenever works best for you.",
    "",
    "Looking forward to it.",
    "",
    "Best,",
    me || "",
  ].join("\n").trim();
}

const PROMPT = (their, me, times, mine) => `You help a college student write short, warm, professional replies during internship networking (finance / investment banking).
Write the student's reply to the latest message below. Rules:
- Reply to what they actually said. If they offered to talk, accept and propose times${times ? " using ONLY the times listed" : ""}.
- 60 to 140 words. Plain text, no subject line, no markdown, no placeholders in brackets.
- Start with "Hi ${first(their.fromName) || "<their first name>"}," and end with "Best,\\n${me || "<student name>"}".
- Sound like a polite, genuine student, not a template. Don't invent facts about the student.
${times ? `\nTimes the student is free (their time zone):\n${times}\n` : ""}
${mine.length ? `\nThe student's earlier email(s) in this thread, for context:\n${mine.join("\n---\n")}\n` : ""}
Latest message from ${their.fromName || their.fromEmail}:
${their.text || "(no text)"}`;

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const saved = await connection();
  if (!saved) return json({ error: "Connect Gmail first.", code: "not_connected" }, 409);
  const { threadId, action, text, times } = await req.json().catch(() => ({}));
  if (!str(threadId, 40)) return json({ error: "Missing thread." }, 400);
  try {
    const their = await lastIncoming(threadId, saved.email);
    if (!their) return json({ error: "That conversation is empty." }, 404);
    const me = (await getJSON("settings", {})).name || process.env.GMAIL_SENDER_NAME || "";
    const slots = str(times, 600);

    if (action === "save") {
      const body = str(text, 8000);
      if (!body) return json({ error: "The reply is empty." }, 400);
      const d = await createDraft({ threadId, to: their.fromEmail, subject: their.subject, text: body, inReplyTo: their.messageId, references: their.references });
      return json({ ok: true, ...d });
    }

    const ai = Boolean(await anthropicKey());
    const draft = ai ? await askClaude(PROMPT(their, me, slots, their.mine), 500) : template(their, me, slots);
    return json({ text: draft, ai, to: their.fromEmail, toName: their.fromName, subject: their.subject, quoted: their.text.slice(0, 600) });
  } catch (err) {
    return json({ error: err.message, code: err.code }, err.status || 502);
  }
});

export const config = { path: "/api/reply-draft" };
