// GET /api/data → everything the pages need in one request.
import { getMeta, getOverrides, listEmails } from "./_lib/emails.mjs";
import { SCOPE, connection, hasScope, isConfigured } from "./_lib/gmail.mjs";
import { listScheduled } from "./_lib/outbox.mjs";
import { getJSON } from "./_lib/store.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { TEMPLATES } from "../../src/lib/templates.js";
import { anthropicKey } from "./_lib/keys.mjs";

export default protect(async () => {
  const [emails, overrides, meta, gmail, firms, events, templates, settings, aiKey] = await Promise.all([
    listEmails(), getOverrides(), getMeta(), isConfigured().then((ok) => (ok ? connection() : null)),
    getJSON("firm-overrides", {}), getJSON("events", []), getJSON("templates", null), getJSON("settings", {}), anthropicKey(),
  ]);
  return json({
    emails, overrides, meta, firms, events,
    templates: templates ?? TEMPLATES,
    settings: { weeklyGoal: 15, followUpDays: 5, name: "", background: "la-jolla", onboardedAt: null, ...settings },
    gmail: { connected: Boolean(gmail), email: gmail?.email || null, calendar: hasScope(gmail, SCOPE.calendar), drafts: hasScope(gmail, SCOPE.drafts) },
    scheduled: (await listScheduled()).filter((x) => x.status !== "sent"),
    ai: Boolean(aiKey),
  });
});

export const config = { path: "/api/data" };
