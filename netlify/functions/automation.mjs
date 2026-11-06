// GET  /api/automation → settings, today's progress, recent runs, what's queued
// POST /api/automation {action:"save", config} · {action:"preview"} · {action:"sample", config}
//                      {action:"approve", template} · {action:"pause"} · {action:"runNow"}
import { cleanConfig, getConfig, getLog, getState, locationsOf, runAutomation, templateOk } from "./_lib/automation.mjs";
import { searchPeople } from "./_lib/apollo.mjs";
import { findPeopleWeb } from "./_lib/websearch.mjs";
import { askClaude } from "./_lib/ai.mjs";
import { anthropicKey, getKey } from "./_lib/keys.mjs";
import { listScheduled } from "./_lib/outbox.mjs";
import { getJSON, setJSON } from "./_lib/store.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const FIELD = /\{(\w+)\}/g;
const ALLOWED = new Set(["first_name", "firm", "role", "school"]);

async function status() {
  const [config, state, log, scheduled, apollo, brave, ai] = await Promise.all([
    getConfig(), getState(), getLog(), listScheduled(), getKey("apollo"), getKey("brave"), anthropicKey(),
  ]);
  return {
    config, state, log: log.slice(0, 20),
    queued: scheduled.filter((x) => x.email?.source === "automation"),
    keys: { apollo: Boolean(apollo), brave: Boolean(brave), ai: Boolean(ai) },
  };
}

async function samplePeople(cfg) {
  if (!locationsOf(cfg).length) return { people: [], note: "Add a location first." };
  try {
    if (await getKey("apollo")) {
      const ppl = await searchPeople({ titles: cfg.titles, locations: locationsOf(cfg), perPage: 5 });
      if (ppl.length) return { people: ppl.slice(0, 3).map((p) => ({ first_name: p.first_name, firm: p.firm, title: p.title, via: "Apollo" })) };
    }
  } catch (e) {
    if (!(await getKey("brave"))) return { people: [], note: e.message };
  }
  if (await getKey("brave")) {
    try {
      const ppl = await findPeopleWeb({ titles: cfg.titles, locations: locationsOf(cfg), want: 3 });
      return { people: ppl.map((p) => ({ first_name: p.first_name, firm: p.firm, title: p.title, via: "Web search" })), note: ppl.length ? "" : "Web search didn't find anyone for that location yet." };
    } catch (e) { return { people: [], note: e.message }; }
  }
  return { people: [], note: "Connect Apollo or add a Brave Search key to find people." };
}

const PROMPT = (cfg, me) => `Write a short cold networking email from a college student to a finance professional.
What the student wants (their words): ${cfg.description || "Ask for a 15-minute call to learn about their path into investment banking."}
Student's name: ${me || "the student"}${cfg.school ? `\nStudent's school: ${cfg.school}` : ""}
Who receives it: ${cfg.titles.join(" or ")} near ${locationsOf(cfg).join(" or ") || "the student's area"}.

Rules:
- Use these merge fields exactly where the person's details go: {first_name}, {firm}, {role}${cfg.school ? ", {school}" : ""}. Use no other placeholders or brackets.
- 70 to 130 words, warm, specific, respectful of their time, one clear ask.
- Plain text. Sign off with "Best," and the student's name.
Reply with ONLY JSON: {"subject": "...", "body": "..."}`;

function basicTemplate(cfg, me) {
  return {
    subject: `${cfg.school ? "{school} student" : "Student"} interested in {firm}`,
    body: [
      "Hi {first_name},",
      "",
      `I'm ${me || "a student"}${cfg.school ? ", a student at {school}" : ""}, and I'm interested in investment banking. I came across your work as {role} at {firm} and would really value your perspective.`,
      "",
      cfg.description ? cfg.description : "Would you have 15 minutes in the next couple of weeks for a quick call about your path and any advice you have?",
      "",
      "Thank you for your time.",
      "",
      "Best,",
      me || "",
    ].join("\n").trim(),
  };
}

export default protect(async (req) => {
  if (req.method === "GET") return json(await status());
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const { action, config = {}, template } = await req.json().catch(() => ({}));
  const current = await getConfig();

  if (action === "save") {
    await setJSON("automation/config", { ...current, ...cleanConfig(config, current) });
    return json(await status());
  }
  if (action === "preview") {
    return json(await samplePeople({ ...current, ...cleanConfig(config, current) }));
  }
  if (action === "sample") {
    const cfg = { ...current, ...cleanConfig(config, current) };
    await setJSON("automation/config", cfg);
    const me = (await getJSON("settings", {})).name || "";
    let t;
    if (await anthropicKey()) {
      try {
        const text = await askClaude(PROMPT(cfg, me), 700);
        const m = text.match(/\{[\s\S]*\}/);
        const out = JSON.parse(m ? m[0] : text);
        if (templateOk(out)) t = { subject: out.subject.trim().slice(0, 200), body: out.body.trim().slice(0, 4000) };
      } catch {}
    }
    const people = await samplePeople(cfg);
    return json({ template: t || basicTemplate(cfg, me), ai: Boolean(t), ...people });
  }
  if (action === "approve") {
    if (!templateOk(template)) return json({ error: "Write a subject and a message first." }, 400);
    const bad = [...`${template.subject} ${template.body}`.matchAll(FIELD)].map((m) => m[1]).filter((f) => !ALLOWED.has(f));
    if (bad.length) return json({ error: `These fields can't be filled in automatically: {${[...new Set(bad)].join("}, {")}}` }, 400);
    if (!locationsOf(current).length) return json({ error: "Add at least one location first." }, 400);
    if (!current.days.length) return json({ error: "Pick at least one day of the week." }, 400);
    if (!(await getKey("apollo")) && !(await getKey("brave"))) return json({ error: "Connect Apollo or add a Brave Search key so it can find people." }, 400);
    await setJSON("automation/config", {
      ...current, template: { subject: template.subject.trim().slice(0, 200), body: template.body.trim().slice(0, 4000) },
      enabled: true, approvedAt: new Date().toISOString(), pausedReason: null,
    });
    return json(await status());
  }
  if (action === "pause") {
    await setJSON("automation/config", { ...current, enabled: false });
    return json(await status());
  }
  if (action === "runNow") {
    if (!current.enabled) return json({ error: "Approve the email to turn the automation on first." }, 400);
    const r = await runAutomation({ force: true });
    return json({ ...(await status()), run: r });
  }
  return json({ error: "Unknown action." }, 400);
});

export const config = { path: "/api/automation" };
