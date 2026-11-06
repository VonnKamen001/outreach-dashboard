// POST /api/explain {emailId} → plain-language breakdown of a sent email (saved on the email).
// POST /api/explain {subject, body} → breakdown of a draft or template (not saved).
// Uses the Anthropic API; needs ANTHROPIC_API_KEY in Netlify.
import { listEmails, saveEmails } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { anthropicKey } from "./_lib/keys.mjs";

const MODEL = () => process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";

const PROMPT = (subject, body, sentOn) => `You review cold outreach emails written by a college student recruiting for finance internships.
Explain the email below in plain language. Reply with ONLY a JSON object, no other text, with these keys:
"summary": one sentence on what the email does,
"purpose": a few words (e.g. "Ask for a coffee chat"),
"tone": a few words (e.g. "Polite, concise, a bit formal"),
"ask": the specific request, quoted or paraphrased,
"followUpDate": a date as YYYY-MM-DD for a polite follow-up if there is no reply (usually 5-7 business days after ${sentOn}),
"followUpNote": one short sentence on what the follow-up should say,
"strengths": array of up to 2 short phrases,
"improve": array of up to 2 short, concrete suggestions.

Subject: ${subject}

${body}`;

async function explain(subject, body, sentOn) {
  const key = await anthropicKey();
  if (!key) throw Object.assign(new Error("Connect an AI key in Settings to turn on email breakdowns."), { status: 503, code: "no_api_key" });
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL(),
      max_tokens: 600,
      messages: [{ role: "user", content: PROMPT(subject, body.slice(0, 6000), sentOn) }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message || `Anthropic API error ${res.status}`), { status: 502, code: "ai_error" });
  const text = (data.content || []).map((c) => c.text || "").join("");
  const match = text.match(/\{[\s\S]*\}/);
  let out;
  try { out = JSON.parse(match ? match[0] : text); } catch { throw Object.assign(new Error("The AI reply couldn't be read. Try again."), { status: 502 }); }
  const s = (v, n = 240) => (typeof v === "string" ? v.slice(0, n) : "");
  return {
    summary: s(out.summary, 300), purpose: s(out.purpose, 80), tone: s(out.tone, 80), ask: s(out.ask, 240),
    followUpDate: /^\d{4}-\d{2}-\d{2}$/.test(out.followUpDate) ? out.followUpDate : "",
    followUpNote: s(out.followUpNote, 240),
    strengths: (Array.isArray(out.strengths) ? out.strengths : []).slice(0, 2).map((x) => s(x, 120)),
    improve: (Array.isArray(out.improve) ? out.improve : []).slice(0, 2).map((x) => s(x, 160)),
    model: MODEL(),
    at: new Date().toISOString(),
  };
}

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const { emailId, subject, body, refresh } = await req.json().catch(() => ({}));
  const today = new Date().toISOString().slice(0, 10);

  if (emailId) {
    const emails = await listEmails();
    const e = emails.find((x) => x.id === emailId);
    if (!e) return json({ error: "Email not found." }, 404);
    if (e.explanation && !refresh) return json({ explanation: e.explanation });
    if (!e.body?.trim()) return json({ error: "There's no message text saved for this email." }, 400);
    const explanation = await explain(e.subject, e.body, e.sentAt.slice(0, 10));
    const latest = await listEmails();
    const target = latest.find((x) => x.id === emailId);
    if (target) { target.explanation = explanation; await saveEmails(latest); }
    return json({ explanation });
  }
  if (!subject?.trim() || !body?.trim()) return json({ error: "Add a subject and message first." }, 400);
  return json({ explanation: await explain(subject, body, today) });
});

export const config = { path: "/api/explain" };
