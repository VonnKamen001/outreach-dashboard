// Automation: every chosen day, find new people near your locations, look up their emails,
// and queue your approved email to them, spaced a few minutes apart.
import { getJSON, setJSON } from "./store.mjs";
import { listEmails } from "./emails.mjs";
import { listScheduled, prepare, schedule } from "./outbox.mjs";
import { ApolloError, enrich, searchPeople } from "./apollo.mjs";
import { SearchError, findEmailWeb, findPeopleWeb, formatOf } from "./websearch.mjs";
import { getKey } from "./keys.mjs";
import { mapLimit } from "./gmail.mjs";
import { fill } from "../../../src/lib/templates.js";

export const MAX_PER_DAY = 30;
export const DEFAULT_TITLES = ["Investment Banking Analyst", "Investment Banking Associate"];
const GAP_MIN = 4;       // minutes between automated emails
const BUDGET_MS = 20000; // stay well inside the scheduled function time limit

const KEYS = { config: "automation/config", state: "automation/state", seen: "automation/seen", log: "automation/log" };

export const getConfig = () => getJSON(KEYS.config, {
  enabled: false, perDay: 10, time: "08:30", days: [1, 2, 3, 4, 5], timeZone: "America/Los_Angeles",
  locations: [], titles: DEFAULT_TITLES, school: "", description: "", template: null, approvedAt: null,
});
// Older settings had one "location"; newer ones have a list.
export const locationsOf = (cfg) => (cfg.locations?.length ? cfg.locations : cfg.location ? [cfg.location] : []);

export const getState = () => getJSON(KEYS.state, {});
export const getLog = () => getJSON(KEYS.log, []);

async function addLog(entry) {
  const log = await getLog();
  await setJSON(KEYS.log, [{ at: new Date().toISOString(), ...entry }, ...log].slice(0, 60));
}

/* ───────────── time in your time zone ───────────── */

export function localNow(timeZone, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}

// "2026-11-06" + "08:30" in a time zone → the real moment.
export function zonedTime(date, hm, timeZone) {
  const [y, m, d] = date.split("-").map(Number), [h, mi] = hm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const seen = localNow(timeZone, new Date(guess));
  const [sh, sm] = seen.hm.split(":").map(Number);
  const [sy, smo, sd] = seen.date.split("-").map(Number);
  const offset = Date.UTC(sy, smo - 1, sd, sh, sm) - guess;
  return new Date(guess - offset);
}

/* ───────────── finding people and emails ───────────── */

async function knownFormats() {
  const out = {};
  for (const e of await listEmails()) {
    if (e.bounced || !e.to || !e.fields?.first_name) continue;
    const [local, domain] = e.to.toLowerCase().split("@");
    const last = e.fields.last_name || (e.toName || "").trim().split(/\s+/).slice(1).pop();
    const f = last && formatOf(local, e.fields.first_name, last);
    if (f && !out[domain]) out[domain] = f;
  }
  return out;
}

// Returns up to `want` people with emails, plus notes on what happened along the way.
export async function findPeople(cfg, want, { deadline = Date.now() + BUDGET_MS } = {}) {
  const seenList = await getJSON(KEYS.seen, []);
  const seen = new Set(seenList);
  const emailed = new Set((await listEmails()).map((e) => e.to?.toLowerCase()));
  for (const x of await listScheduled()) emailed.add(x.email?.to?.toLowerCase());
  const found = [], notes = [], tried = [];
  const keep = (p) => {
    if (!p?.email || emailed.has(p.email) || found.some((x) => x.email === p.email)) return false;
    found.push(p); emailed.add(p.email); return true;
  };
  const hasApollo = Boolean(await getKey("apollo"));
  const hasBrave = Boolean(await getKey("brave"));
  const formats = hasBrave ? await knownFormats() : {};
  let apolloOk = hasApollo;

  // 1. Apollo: search (free), then look up emails (credits)
  if (hasApollo) {
    try {
      for (let page = 1; page <= 4 && found.length < want && apolloOk && Date.now() < deadline; page++) {
        const people = (await searchPeople({ titles: cfg.titles, locations: locationsOf(cfg), page, perPage: 25 })).filter((p) => !seen.has(`a:${p.apolloId}`));
        if (!people.length) break;
        const batch = people.slice(0, Math.max(0, (want - found.length) * 2));
        await mapLimit(batch, 4, async (p) => {
          if (!apolloOk || found.length >= want || Date.now() > deadline) return;
          tried.push(`a:${p.apolloId}`);
          try {
            const got = await enrich(p.apolloId);
            // the search result fills in anything the lookup left blank
            const full = got && { ...got, first_name: got.first_name || p.first_name, title: got.title || p.title, firm: got.firm || p.firm };
            if (full?.email) keep({ ...full, via: "Apollo" });
            else if (full && hasBrave && Date.now() < deadline) {
              const w = await findEmailWeb(full, { knownFormats: formats }).catch(() => null);
              if (w?.email) keep({ ...full, email: w.email, via: `Web (${w.how})` });
            }
          } catch (e) {
            if (e instanceof ApolloError && ["no_credits", "bad_key", "needs_master"].includes(e.code)) { apolloOk = false; notes.push(e.message); }
          }
        });
      }
    } catch (e) {
      apolloOk = false;
      notes.push(e.message);
    }
  } else notes.push("Apollo isn't connected.");

  // 2. Web search: public LinkedIn profiles via Brave, then the person's email or the firm's format
  if (found.length < want && hasBrave && Date.now() < deadline) {
    if (hasApollo) notes.push("Used web search for the rest.");
    try {
      const people = await findPeopleWeb({ titles: cfg.titles, locations: locationsOf(cfg), want: (want - found.length) * 2, skip: seen });
      if (!people.length) notes.push(`Web search found no new people near ${locationsOf(cfg).join(" / ")}. Try more locations or job titles.`);
      await mapLimit(people, 2, async (p) => {
        if (found.length >= want || Date.now() > deadline) return;
        tried.push(p.linkedin);
        const w = await findEmailWeb(p, { knownFormats: formats }).catch(() => null);
        if (w?.email) keep({ ...p, email: w.email, domain: w.domain, via: `Web (${w.how})` });
      });
    } catch (e) {
      notes.push(e instanceof SearchError ? e.message : `Web search failed: ${e.message}`);
    }
  } else if (found.length < want && !hasBrave) {
    notes.push("Add a Brave Search key so web search can fill in when Apollo can't.");
  }

  await setJSON(KEYS.seen, [...new Set([...seenList, ...tried])].slice(-5000));
  return { people: found, notes: [...new Set(notes)], apolloOk };
}

/* ───────────── the daily run ───────────── */

export function personFields(p, cfg) {
  const role = p.title || cfg.titles?.[0] || "";
  return { first_name: p.first_name, last_name: p.last_name || "", firm: p.firm || "", role, school: cfg.school || "" };
}

// Pauses itself if a lot of automated emails bounce.
async function bouncing() {
  const since = Date.now() - 14 * 864e5;
  const mine = (await listEmails()).filter((e) => e.source === "automation" && +new Date(e.sentAt) > since);
  const bounced = mine.filter((e) => e.bounced).length;
  return mine.length >= 8 && bounced / mine.length > 0.25 ? { sent: mine.length, bounced } : null;
}

export async function runAutomation({ now = new Date(), force = false } = {}) {
  const cfg = await getConfig();
  if (!cfg.enabled || !cfg.template) return { skipped: "off" };
  const local = localNow(cfg.timeZone, now);
  if (!force && (!cfg.days.includes(local.weekday) || local.hm < cfg.time)) return { skipped: "not_time" };

  let state = await getState();
  if (state.date !== local.date) state = { date: local.date, queued: 0, attempts: 0 };
  if (state.queued >= cfg.perDay) return { skipped: "done_today" };
  if (state.attempts >= 4) return { skipped: "gave_up_today" };

  const b = await bouncing();
  if (b) {
    await setJSON(KEYS.config, { ...cfg, enabled: false, pausedReason: `Paused: ${b.bounced} of the last ${b.sent} automated emails bounced. Check the email finding before turning it back on.` });
    await addLog({ date: local.date, queued: 0, notes: ["Paused because too many emails bounced."] });
    return { paused: "bounces" };
  }

  state.attempts++;
  const want = cfg.perDay - state.queued;
  const { people, notes } = await findPeople(cfg, want);

  const start = Math.max(+now + 2 * 6e4, +zonedTime(local.date, cfg.time, cfg.timeZone));
  const queued = [];
  for (const p of people) {
    const fields = personFields(p, cfg);
    const { error, email } = prepare({
      to: p.email, subject: fill(cfg.template.subject, fields), body: fill(cfg.template.body, fields),
      template: "Automation", templateId: "automation", fields, linkedin: p.linkedin,
    });
    if (error) { notes.push(`Skipped ${p.email}: ${/merge fields/.test(error) ? "missing their name or firm" : error}`); continue; }
    const r = await schedule({ ...email, source: "automation", via: p.via }, new Date(start + (state.queued + queued.length) * GAP_MIN * 6e4));
    if (!r.error) queued.push({ to: p.email, name: `${p.first_name} ${p.last_name || ""}`.trim(), firm: p.firm, via: p.via, sendAt: r.item.sendAt });
  }
  state.queued += queued.length;
  state.lastRunAt = new Date().toISOString();
  await setJSON(KEYS.state, state);
  const allNotes = [...new Set(notes)];
  await addLog({ date: local.date, queued: queued.length, wanted: want, people: queued, notes: allNotes });
  return { queued: queued.length, wanted: want, notes: allNotes };
}

/* ───────────── settings and the sample email ───────────── */

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function cleanConfig(input = {}, current = {}) {
  const s = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  let tz = s(input.timeZone, 60) || current.timeZone;
  try { Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { tz = "America/Los_Angeles"; }
  const titles = (Array.isArray(input.titles) ? input.titles : current.titles || []).map((t) => s(t, 80)).filter(Boolean).slice(0, 6);
  const days = (Array.isArray(input.days) ? input.days : current.days || []).map(Number).filter((d) => d >= 0 && d <= 6);
  return {
    perDay: Math.min(MAX_PER_DAY, Math.max(1, Math.round(Number(input.perDay ?? current.perDay) || 10))),
    time: HM.test(input.time) ? input.time : current.time || "08:30",
    days: [...new Set(days)].sort(),
    timeZone: tz,
    locations: [...new Set((Array.isArray(input.locations) ? input.locations : input.location ? [input.location] : locationsOf(current))
      .map((l) => s(l, 80)).filter(Boolean))].slice(0, 5),
    location: undefined,
    titles: titles.length ? titles : DEFAULT_TITLES,
    school: s(input.school ?? current.school, 80),
    description: s(input.description ?? current.description, 1500),
  };
}

export const templateOk = (t) => t && typeof t.subject === "string" && typeof t.body === "string" && t.subject.trim() && t.body.trim();
