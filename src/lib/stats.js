// Turns the raw email log + your edits into contacts, firms, and every number on the dashboard.
// Pure functions, no I/O.
import { guessTier, knownFirm } from "./firms.js";

export const STAGES = ["Sent", "Opened", "Replied", "Call Scheduled", "Call Done", "Referral", "Closed"];
export const STAGE_LABEL = {
  Sent: "Sent", Opened: "Opened", Replied: "Replied", "Call Scheduled": "Call set", "Call Done": "Call done",
  Referral: "Referral / Interview", Closed: "Closed", Bounced: "Bounced",
};
export const RELATIONSHIPS = ["Alumni", "Cold", "Referral", "Met at event", "Recruiter"];
const RANK = Object.fromEntries(STAGES.map((s, i) => [s, i]));
const DAY = 864e5;
const t = (iso) => (iso ? new Date(iso).getTime() : 0);

const normStage = (s) => (STAGES.includes(s) ? s : null);

// "…Your Path at LR Tullius" → "LR Tullius". Used when the email domain isn't a known firm.
const FIRM_IN_SUBJECT = /\b(?:at|join|joining)\s+((?:[A-Z][\w&.'’-]*)(?:\s+(?:[A-Z][\w&.'’-]*|&|of|and))*)/;
export function firmFromSubject(subject = "") {
  const m = subject.replace(/^(re|fwd?):\s*/i, "").match(FIRM_IN_SUBJECT);
  if (!m) return "";
  const name = m[1].replace(/[.,!?]+$/, "").trim();
  return /^(UCSD|UC|San|The|Your|My)$/i.test(name) || name.length < 2 ? "" : name;
}

/* ─────────────── contacts ─────────────── */

export function deriveContacts(emails = [], overrides = {}) {
  const map = new Map();
  for (const e of [...emails].sort((a, b) => t(a.sentAt) - t(b.sentAt))) {
    const key = e.to.toLowerCase();
    const c = map.get(key) || { email: e.to, emails: [], typedFirm: "", guessFirm: "", name: "", first_name: "", role: "", school: "", templates: [] };
    c.emails.push(e);
    c.name = e.toName || c.name;
    c.first_name = e.fields?.first_name || c.first_name;
    if (e.source !== "gmail-import" && e.fields?.firm) c.typedFirm = e.fields.firm;
    if (e.fields?.firm) c.guessFirm = e.fields.firm;
    c.role = e.fields?.role || c.role;
    c.school = e.fields?.school || c.school;
    c.templates.push(e.template || "Custom");
    map.set(key, c);
  }

  return [...map.values()].map((c) => {
    const o = overrides[c.email.toLowerCase()] || {};
    const first = c.emails[0];
    const last = c.emails[c.emails.length - 1];
    const repliedEmails = c.emails.filter((e) => e.repliedAt);
    const firstReply = repliedEmails[0] || null;
    const active = [...c.emails].sort((a, b) => t(b.lastAt || b.repliedAt || b.sentAt) - t(a.lastAt || a.repliedAt || a.sentAt))[0];
    const auto = firstReply ? "Replied" : "Sent";
    const stage = normStage(o.stage) || auto;
    const history = o.stageHistory || [];
    const manualSince = [...history].reverse().find((h) => h.stage === stage)?.at;
    const stageSince = o.stage ? manualSince || o.updatedAt : stage === "Replied" ? firstReply?.repliedAt : last.sentAt;
    const reached = new Set([stage, auto, ...history.map((h) => h.stage)]);
    const known = knownFirm(c.email);
    const fromSubject = c.emails.map((e) => firmFromSubject(e.subject)).find(Boolean) || "";
    const firm = o.firm || c.typedFirm || known?.name || fromSubject || c.guessFirm || "";
    const relationship = o.relationship || (c.templates.some((x) => /alumni/i.test(x)) ? "Alumni" : "");

    return {
      email: c.email,
      name: c.name || [c.first_name].filter(Boolean).join(" ") || c.email.split("@")[0],
      first_name: c.first_name || (c.name || "").split(" ")[0],
      firm,
      role: o.role ?? c.role,
      school: o.school ?? c.school,
      group: o.group || "",
      tags: o.tags || [],
      notes: o.notes || "",
      relationship,
      nextStep: o.nextStep || null,
      linkedin: o.linkedin || null,
      emails: c.emails,
      count: c.emails.length,
      firstSentAt: first.sentAt,
      lastSentAt: last.sentAt,
      lastSubject: last.subject,
      repliedAt: firstReply?.repliedAt || null,
      responseHours: firstReply?.responseHours ?? null,
      replyAfterFollowUp: Boolean(firstReply && c.emails.indexOf(firstReply) > 0),
      bounced: c.emails.every((e) => e.bounced),
      stage,
      manualStage: Boolean(o.stage),
      stageSince,
      history,
      reachedCall: ["Call Scheduled", "Call Done", "Referral"].some((s) => reached.has(s)),
      reachedReferral: reached.has("Referral"),
      // Who spoke last in the most active conversation
      owe: Boolean(active?.repliedAt && active.lastFromMe === false),
      waiting: Boolean(active?.repliedAt && active.lastFromMe !== false),
      lastThread: active ? { threadId: active.threadId, at: active.lastAt || active.repliedAt || active.sentAt, snippet: active.lastSnippet || "", fromMe: active.lastFromMe } : null,
      source: c.emails.some((e) => e.source !== "gmail-import") ? "Dashboard" : "Gmail import",
      template: c.templates[c.templates.length - 1],
    };
  }).sort((a, b) => t(b.lastSentAt) - t(a.lastSentAt));
}

/* ─────────────── firms ─────────────── */

export function deriveFirms(contacts = [], firmOverrides = {}) {
  const map = new Map();
  for (const c of contacts) {
    if (!c.firm) continue;
    const f = map.get(c.firm) || { name: c.firm, people: [] };
    f.people.push(c);
    map.set(c.firm, f);
  }
  for (const name of Object.keys(firmOverrides)) if (!map.has(name)) map.set(name, { name, people: [] });

  return [...map.values()].map((f) => {
    const o = firmOverrides[f.name] || {};
    const replied = f.people.filter((p) => p.repliedAt).length;
    const warmest = [...f.people].sort((a, b) => (RANK[b.stage] ?? 0) - (RANK[a.stage] ?? 0) || t(b.repliedAt) - t(a.repliedAt))[0] || null;
    return {
      name: f.name,
      tier: o.tier || guessTier(f.name) || "",
      offices: o.offices || [],
      deadline: o.deadline || "",
      notes: o.notes || "",
      people: f.people,
      contacts: f.people.length,
      replied,
      replyRate: f.people.length ? Math.round((replied / f.people.length) * 100) : 0,
      calls: f.people.filter((p) => p.reachedCall).length,
      warmest,
      lastActivity: f.people.reduce((m, p) => Math.max(m, t(p.lastThread?.at || p.lastSentAt)), 0),
    };
  }).sort((a, b) => b.contacts - a.contacts || b.replied - a.replied || a.name.localeCompare(b.name));
}

/* ─────────────── calendar ─────────────── */

export function calendarEvents(events = [], firms = [], contacts = [], google = []) {
  const out = events.map((e) => ({ ...e, source: "event" }));
  const onGoogle = new Set(google.map((g) => g.googleId));
  const byEmail = new Map(contacts.map((c) => [c.email, c]));
  for (const g of google) {
    const who = g.attendees?.find((a) => byEmail.has(a));
    out.push({ ...g, type: "Google", contact: who || undefined, firm: who ? byEmail.get(who).firm : "" });
  }
  for (const f of firms) if (f.deadline) out.push({ id: `deadline-${f.name}`, title: `${f.name} application deadline`, date: f.deadline, time: "", type: "Deadline", firm: f.name, source: "firm" });
  for (const c of contacts) if (c.nextStep?.at && !onGoogle.has(c.nextStep.eventId)) out.push({ id: `next-${c.email}`, title: c.nextStep.label, date: c.nextStep.at, time: c.nextStep.time || "", type: "Call", firm: c.firm, contact: c.email, source: "contact" });
  return out.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayYMD = (now = Date.now()) => ymd(new Date(now));

/* ─────────────── stats ─────────────── */

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const rate = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const monthKey = (d) => `${d.getFullYear()}-${d.getMonth()}`;

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const BLOCKS = [
  { label: "Early", sub: "5–9a", test: (h) => h >= 5 && h < 9 },
  { label: "Morning", sub: "9–12", test: (h) => h >= 9 && h < 12 },
  { label: "Afternoon", sub: "12–5p", test: (h) => h >= 12 && h < 17 },
  { label: "Evening", sub: "5–9p", test: (h) => h >= 17 && h < 21 },
  { label: "Night", sub: "9p–5a", test: (h) => h >= 21 || h < 5 },
];

export function computeStats(emails = [], contacts = [], { now = Date.now(), settings = {}, calendar = [], firms = [] } = {}) {
  const tierOf = new Map(firms.map((f) => [f.name, f.tier]));
  const followUpDays = settings.followUpDays || 5;
  const weeklyGoal = settings.weeklyGoal || 15;
  const sent = emails.length;
  const replied = emails.filter((e) => e.repliedAt).length;
  const bounced = emails.filter((e) => e.bounced).length;

  // Months (last 6)
  const months = [];
  const base = new Date(now);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    months.push({ key: monthKey(d), m: d.toLocaleString("en-US", { month: "short" }), sent: 0, replied: 0, contacts: 0, end: new Date(d.getFullYear(), d.getMonth() + 1, 1) });
  }
  for (const e of emails) {
    const b = months.find((x) => x.key === monthKey(new Date(e.sentAt)));
    if (b) { b.sent++; if (e.repliedAt) b.replied++; }
  }
  for (const b of months) b.contacts = contacts.filter((c) => t(c.firstSentAt) < b.end.getTime()).length;

  // Weeks (rolling, last 5)
  const weeks = [];
  for (let i = 4; i >= 0; i--) {
    const end = now - i * 7 * DAY, start = end - 7 * DAY;
    const inWeek = emails.filter((e) => t(e.sentAt) >= start && t(e.sentAt) < end);
    const r = inWeek.filter((e) => e.repliedAt).length;
    weeks.push({ d: new Date(end).toLocaleDateString("en-US", { month: "short", day: "numeric" }), sent: inWeek.length, replied: r, v: rate(r, inWeek.length) });
  }

  // This week vs last week
  const windowStats = (from, to) => {
    const es = emails.filter((e) => t(e.sentAt) >= from && t(e.sentAt) < to);
    const replies = emails.filter((e) => t(e.repliedAt) >= from && t(e.repliedAt) < to).length;
    const calls = contacts.filter((c) => c.history.some((h) => h.stage === "Call Scheduled" && t(h.at) >= from && t(h.at) < to)).length;
    return { sent: es.length, replies, replyRate: rate(es.filter((e) => e.repliedAt).length, es.length), calls };
  };
  const thisWeek = windowStats(now - 7 * DAY, now + 1);
  const lastWeek = windowStats(now - 14 * DAY, now - 7 * DAY);

  // Firms / templates
  const firmMap = new Map();
  for (const c of contacts) {
    const f = c.firm || "No firm listed";
    const x = firmMap.get(f) || { firm: f, contacts: 0, replied: 0 };
    x.contacts++; if (c.repliedAt) x.replied++;
    firmMap.set(f, x);
  }
  const firmsSorted = [...firmMap.values()].sort((a, b) => b.contacts - a.contacts || b.replied - a.replied);
  const topFirms = firmsSorted.slice(0, 3);
  const rest = firmsSorted.slice(3);
  if (rest.length) topFirms.push({ firm: `Others (${rest.length})`, contacts: rest.reduce((s, x) => s + x.contacts, 0), replied: rest.reduce((s, x) => s + x.replied, 0), other: true });
  for (const f of topFirms) f.replyRate = rate(f.replied, f.contacts);

  const tplMap = new Map();
  for (const e of emails) {
    const key = e.template || "Custom";
    const x = tplMap.get(key) || { name: key, sent: 0, replied: 0, hours: [] };
    x.sent++; if (e.repliedAt) { x.replied++; if (e.responseHours != null) x.hours.push(e.responseHours); }
    tplMap.set(key, x);
  }
  const templates = [...tplMap.values()].sort((a, b) => b.sent - a.sent).map((x) => ({
    ...x, share: rate(x.sent, sent), replyRate: rate(x.replied, x.sent), medianHours: median(x.hours),
  }));

  // Today's queue
  const followUps = contacts.filter((c) =>
    ["Sent", "Opened"].includes(c.stage) && !c.bounced && now - t(c.lastSentAt) >= followUpDays * DAY);
  const owe = contacts.filter((c) => c.owe && !["Closed"].includes(c.stage)).sort((a, b) => t(a.lastThread.at) - t(b.lastThread.at));
  const today = todayYMD(now), weekAhead = todayYMD(now + 7 * DAY);
  const upcoming = calendar.filter((e) => e.date <= weekAhead && (e.date >= today || e.source === "contact"));

  // Activity feed
  const activity = [];
  for (const e of emails) {
    activity.push({ kind: e.bounced ? "bounced" : "sent", at: e.sentAt, email: e.to, name: e.toName || e.to, subject: e.subject });
    if (e.repliedAt) activity.push({ kind: "replied", at: e.repliedAt, email: e.to, name: e.toName || e.to, subject: e.subject });
  }
  for (const c of contacts) for (const h of c.history) if (h.stage !== "auto") activity.push({ kind: "stage", stage: h.stage, at: h.at, email: c.email, name: c.name });
  activity.sort((a, b) => t(b.at) - t(a.at));

  // Analytics
  const funnel = [
    { label: "Contacted", n: contacts.length },
    { label: "Replied", n: contacts.filter((c) => c.repliedAt || RANK[c.stage] >= RANK.Replied && c.stage !== "Closed").length },
    { label: "Call", n: contacts.filter((c) => c.reachedCall).length },
    { label: "Referral / Interview", n: contacts.filter((c) => c.reachedReferral).length },
  ];
  const group = (keyFn) => {
    const m = new Map();
    for (const c of contacts) {
      const k = keyFn(c) || "Not set";
      const x = m.get(k) || { name: k, contacts: 0, replied: 0 };
      x.contacts++; if (c.repliedAt) x.replied++;
      m.set(k, x);
    }
    return [...m.values()].map((x) => ({ ...x, replyRate: rate(x.replied, x.contacts) })).sort((a, b) => b.contacts - a.contacts);
  };
  const byTier = group((c) => tierOf.get(c.firm) || guessTier(c.firm));
  const byRelationship = group((c) => c.relationship);

  const heat = DAYS.map(() => BLOCKS.map(() => ({ sent: 0, replied: 0 })));
  for (const e of emails) {
    const d = new Date(e.sentAt), b = BLOCKS.findIndex((x) => x.test(d.getHours()));
    const cell = heat[d.getDay()][b]; cell.sent++; if (e.repliedAt) cell.replied++;
  }

  const SPEED = [{ label: "< 6h", max: 6 }, { label: "6–24h", max: 24 }, { label: "1–3 days", max: 72 }, { label: "3–7 days", max: 168 }, { label: "7+ days", max: Infinity }];
  const hours = emails.filter((e) => e.responseHours != null).map((e) => e.responseHours);
  const speed = SPEED.map((s, i) => ({ label: s.label, n: hours.filter((h) => h < s.max && (i === 0 || h >= SPEED[i - 1].max)).length }));

  const SUBJ = [{ label: "Short (under 30 chars)", test: (n) => n < 30 }, { label: "Medium (30–60)", test: (n) => n >= 30 && n <= 60 }, { label: "Long (over 60)", test: (n) => n > 60 }];
  const subjects = SUBJ.map((s) => {
    const es = emails.filter((e) => s.test((e.subject || "").length));
    return { name: s.label, sent: es.length, replyRate: rate(es.filter((e) => e.repliedAt).length, es.length) };
  });

  const repliedContacts = contacts.filter((c) => c.repliedAt);
  const followUpShare = rate(repliedContacts.filter((c) => c.replyAfterFollowUp).length, repliedContacts.length);

  return {
    sent, replied, bounced, weeklyGoal, followUpDays,
    replyRate: sent ? replied / sent : 0,
    delivered: sent ? (sent - bounced) / sent : 0,
    medianResponseHours: median(hours),
    markedOpened: contacts.filter((c) => c.stage === "Opened" || c.history.some((entry) => entry.stage === "Opened")).length,
    contacts: contacts.length,
    newThisWeek: contacts.filter((c) => now - t(c.firstSentAt) < 7 * DAY).length,
    months, weeks, thisWeek, lastWeek, topFirms, templates,
    followUps, owe, upcoming, activity: activity.slice(0, 40),
    funnel, byTier, byRelationship, heat, speed, subjects, followUpShare,
  };
}

/* ─────────────── formatting ─────────────── */

export function fmtHours(h) {
  if (h == null) return "—";
  if (h < 1) return "<1h";
  if (h < 48) return `${Math.round(h)}h`;
  return `${(h / 24).toFixed(h < 240 ? 1 : 0)}d`;
}

export function timeAgo(iso, now = Date.now()) {
  if (!iso) return "never";
  const s = (now - new Date(iso)) / 1000;
  if (s < 0) return "upcoming";
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 2) return "yesterday";
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function daysIn(iso, now = Date.now()) {
  return iso ? Math.floor((now - new Date(iso)) / DAY) : 0;
}

export function fmtDate(ymdStr, opts = { weekday: "short", month: "short", day: "numeric" }) {
  if (!ymdStr) return "";
  const [y, m, d] = ymdStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", opts);
}

export function gmailThreadUrl(threadId, account) {
  return `https://mail.google.com/mail/${account ? `?authuser=${encodeURIComponent(account)}` : ""}#all/${threadId}`;
}

export function googleCalendarUrl(e) {
  const d = e.date.replace(/-/g, "");
  let dates;
  if (e.time) {
    const [h, m] = e.time.split(":").map(Number);
    const endH = String(Math.min(h + 1, 23)).padStart(2, "0");
    dates = `${d}T${e.time.replace(":", "")}00/${d}T${endH}${String(m).padStart(2, "0")}00`;
  } else {
    const [y, mo, da] = e.date.split("-").map(Number);
    const next = new Date(y, mo - 1, da + 1);
    dates = `${d}/${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, "0")}${String(next.getDate()).padStart(2, "0")}`;
  }
  const p = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, details: [e.firm, e.notes].filter(Boolean).join(" — ") });
  return `https://calendar.google.com/calendar/render?${p}`;
}
