// GET /api/data → everything the pages need in one request.
import { getMeta, getOverrides, listEmails } from "./_lib/emails.mjs";
import { connection, isConfigured } from "./_lib/gmail.mjs";
import { getJSON } from "./_lib/store.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { TEMPLATES } from "../../src/lib/templates.js";

export default protect(async () => {
  const [emails, overrides, meta, gmail, firms, events, templates, settings] = await Promise.all([
    listEmails(), getOverrides(), getMeta(), isConfigured() ? connection() : null,
    getJSON("firm-overrides", {}), getJSON("events", []), getJSON("templates", null), getJSON("settings", {}),
  ]);
  return json({
    emails, overrides, meta, firms, events,
    templates: templates ?? TEMPLATES,
    settings: { weeklyGoal: 15, followUpDays: 5, ...settings },
    gmail: { connected: Boolean(gmail), email: gmail?.email || null },
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
  });
});

export const config = { path: "/api/data" };
