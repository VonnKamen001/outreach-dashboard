// POST /api/send → sends one email through your Gmail and logs it.
// With {sendAt: ISO time} it's queued instead and sent by the scheduler.
import { deliver, prepare, schedule } from "./_lib/outbox.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const { error, email } = prepare(body);
  if (error) return json({ error }, 400);
  if (body.sendAt) {
    const r = await schedule(email, body.sendAt);
    return r.error ? json({ error: r.error }, 400) : json({ ok: true, scheduled: r.item });
  }
  return json({ ok: true, email: await deliver(email) });
});

export const config = { path: "/api/send" };
