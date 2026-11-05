// POST /api/contacts {email, stage?, firm?, role?} → saves your manual edits to a contact.
import { getOverrides, saveOverrides } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const STAGES = ["Sent", "Opened", "Replied", "Call Scheduled", "Closed"];

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const { email, stage, firm, role } = await req.json().catch(() => ({}));
  if (!email) return json({ error: "Missing contact email." }, 400);
  if (stage !== undefined && stage !== null && !STAGES.includes(stage)) return json({ error: "Unknown stage." }, 400);

  const overrides = await getOverrides();
  const key = email.toLowerCase();
  const next = { ...(overrides[key] || {}) };
  if (stage !== undefined) next.stage = stage;            // null clears it (back to automatic)
  if (typeof firm === "string") next.firm = firm.trim().slice(0, 80);
  if (typeof role === "string") next.role = role.trim().slice(0, 80);
  overrides[key] = next;
  await saveOverrides(overrides);
  return json({ ok: true, overrides });
});

export const config = { path: "/api/contacts" };
