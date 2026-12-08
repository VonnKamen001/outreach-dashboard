// POST /api/save {kind, ...} → saves edits you make in the dashboard.
//   kind "contact":  {email, changes:{stage, firm, role, relationship, school, group, tags, notes, linkedin, nextStep:{label,at}}}
//   kind "firm":     {name, changes:{tier, offices, deadline, notes}}
//   kind "event":    {action:"upsert"|"delete", event:{id, title, date, time, type, firm, notes}}
//   kind "template": {action:"upsert"|"delete", template:{id, name, subject, body, abTest, b:{subject, body}}}
//   kind "settings": {settings:{weeklyGoal, followUpDays, name, background, look, hobbies, onboarded}}
import { randomUUID } from "node:crypto";
import { currentUser, getJSON, setJSON } from "./_lib/store.mjs";
import { date, list, str, time } from "./_lib/clean.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { TEMPLATES, starterTemplates } from "../../src/lib/templates.js";
import { BACKGROUNDS } from "../../src/lib/backgrounds.js";

// Hobby ids, kept in sync with src/lib/hobbies.js
const HOBBY_IDS = ["stocks", "surfing", "hiking", "snow", "golf", "fishing", "fitness", "sports", "school", "betting", "crypto"];

export const STAGES = ["Sent", "Opened", "Replied", "Call Scheduled", "Call Done", "Referral", "Closed"];
const RELATIONSHIPS = ["", "Alumni", "Cold", "Referral", "Met at event", "Recruiter"];
const TIERS = ["", "Bulge bracket", "Elite boutique", "Middle market", "Boutique", "Buy side", "Other"];
const EVENT_TYPES = ["Deadline", "Info session", "Superday", "Interview", "Call", "Other"];
const bad = (msg) => json({ error: msg }, 400);

async function saveContact({ email, changes = {} }) {
  if (!str(email, 200)) return bad("Missing contact email.");
  const all = await getJSON("contact-overrides", {});
  const key = email.toLowerCase();
  const c = { ...(all[key] || {}) };
  const now = new Date().toISOString();

  if ("stage" in changes) {
    if (changes.stage !== null && !STAGES.includes(changes.stage)) return bad("Unknown stage.");
    const history = c.stageHistory || [];
    if (changes.undoStage) {
      const last = history.at(-1);
      if (!last || last.at !== changes.undoStage.at || last.stage !== changes.undoStage.stage) {
        return json({ error: "The contact stage has changed since that move." }, 409);
      }
      c.stageHistory = history.slice(0, -1);
    } else {
      c.stageHistory = [...history, { stage: changes.stage || "auto", at: now }].slice(-30);
    }
    c.stage = changes.stage || null;
  }
  for (const k of ["firm", "role", "school", "group"]) if (k in changes) c[k] = str(changes[k], 80);
  if ("notes" in changes) c.notes = str(changes.notes, 4000);
  if ("linkedin" in changes) {
    const url = str(changes.linkedin, 300);
    if (url && !/^https:\/\/([a-z]{2,3}\.)?(www\.)?linkedin\.com\/in\/[^\s]+$/i.test(url)) return bad("Paste a LinkedIn profile link, like https://www.linkedin.com/in/name");
    c.linkedin = url || null;
  }
  if ("tags" in changes) c.tags = list(changes.tags);
  if ("relationship" in changes) {
    if (!RELATIONSHIPS.includes(changes.relationship)) return bad("Unknown relationship.");
    c.relationship = changes.relationship;
  }
  if ("nextStep" in changes) {
    const n = changes.nextStep;
    c.nextStep = n && date(n.at) ? { label: str(n.label, 120) || "Next step", at: date(n.at), time: time(n.time) } : null;
  }
  c.updatedAt = now;
  all[key] = c;
  await setJSON("contact-overrides", all);
  return json({ ok: true, contact: c });
}

async function saveFirm({ name, changes = {} }) {
  const firm = str(name, 80);
  if (!firm) return bad("Missing firm name.");
  const all = await getJSON("firm-overrides", {});
  const f = { ...(all[firm] || {}) };
  if ("tier" in changes) {
    if (!TIERS.includes(changes.tier)) return bad("Unknown tier.");
    f.tier = changes.tier;
  }
  if ("offices" in changes) f.offices = list(changes.offices, 8, 40);
  if ("deadline" in changes) f.deadline = date(changes.deadline);
  if ("notes" in changes) f.notes = str(changes.notes, 2000);
  all[firm] = f;
  await setJSON("firm-overrides", all);
  return json({ ok: true, firm: f });
}

async function saveEvent({ action, event = {} }) {
  const events = await getJSON("events", []);
  if (action === "delete") {
    await setJSON("events", events.filter((e) => e.id !== event.id));
    return json({ ok: true });
  }
  const e = {
    id: str(event.id, 60) || randomUUID(),
    title: str(event.title, 120),
    date: date(event.date),
    time: time(event.time),
    type: EVENT_TYPES.includes(event.type) ? event.type : "Other",
    firm: str(event.firm, 80),
    notes: str(event.notes, 1000),
  };
  if (!e.title || !e.date) return bad("Add a title and a date.");
  const i = events.findIndex((x) => x.id === e.id);
  if (i >= 0) events[i] = e; else events.push(e);
  events.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  await setJSON("events", events);
  return json({ ok: true, event: e });
}

async function saveTemplate({ action, template = {} }) {
  const all = await getJSON("templates", null) ?? (currentUser()?.owner ? TEMPLATES : starterTemplates((await getJSON("settings", {})).name));
  if (action === "delete") {
    await setJSON("templates", all.filter((t) => t.id !== template.id));
    return json({ ok: true });
  }
  const t = {
    id: str(template.id, 60) || randomUUID(),
    name: str(template.name, 80),
    subject: str(template.subject, 200),
    body: str(template.body, 6000),
    abTest: Boolean(template.abTest),
    b: template.abTest ? { subject: str(template.b?.subject, 200), body: str(template.b?.body, 6000) } : null,
  };
  if (!t.name || !t.subject || !t.body) return bad("A template needs a name, subject and message.");
  if (all.some((x) => x.id !== t.id && x.name.toLowerCase() === t.name.toLowerCase())) return bad("Another template already has that name.");
  const i = all.findIndex((x) => x.id === t.id);
  if (i >= 0) all[i] = t; else all.push(t);
  await setJSON("templates", all);
  return json({ ok: true, template: t });
}

async function saveSettings({ settings = {} }) {
  const current = await getJSON("settings", {});
  const goal = Number(settings.weeklyGoal), days = Number(settings.followUpDays);
  const next = {
    ...current,
    ...(Number.isFinite(goal) && goal >= 1 && goal <= 200 ? { weeklyGoal: Math.round(goal) } : {}),
    ...(Number.isFinite(days) && days >= 1 && days <= 30 ? { followUpDays: Math.round(days) } : {}),
    ...("name" in settings ? { name: str(settings.name, 60) } : {}),
    ...(BACKGROUNDS.some((b) => b.id === settings.background) ? { background: settings.background } : {}),
    ...(["workspace", "glass", "studio"].includes(settings.look) ? { ui: settings.look } : {}),
    ...(Array.isArray(settings.hobbies) ? { hobbies: [...new Set(settings.hobbies.filter((h) => HOBBY_IDS.includes(h)))] } : {}),
    ...(settings.onboarded === true ? { onboardedAt: new Date().toISOString() } : {}),
    ...(settings.onboarded === false ? { onboardedAt: null } : {}),
  };
  if ("name" in settings && !next.name) return bad("Please enter your name.");
  await setJSON("settings", next);
  return json({ ok: true, settings: next });
}

const HANDLERS = { contact: saveContact, firm: saveFirm, event: saveEvent, template: saveTemplate, settings: saveSettings };

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const handler = HANDLERS[body.kind];
  return handler ? handler(body) : bad("Unknown save type.");
});

export const config = { path: "/api/save" };
