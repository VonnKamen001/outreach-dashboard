// Demo mode: a made-up outreach history that lives only in the browser, for presenting the dashboard.
// Turned on by VITE_DEMO=true at build time. Nothing here talks to Gmail, Apollo, AI or the server:
// "Sending" adds a pretend email. Only the profile name survives a reload in the same tab.
import { TEMPLATES } from "./templates.js";
import { demoScout } from "./scoutDemo.js";

const H = 36e5, D = 24 * H;
const iso = (t) => new Date(t).toISOString();
const ago = (days, hour = 9) => { const d = new Date(Date.now() - days * D); d.setHours(hour, 12, 0, 0); return +d; };
const ymd = (days) => { const d = new Date(Date.now() + days * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10);
const ME = "alex.rivera.demo@gmail.com";

const SUBJECT = {
  "Alumni coffee chat": (f) => `UC San Diego student, quick chat about ${f}?`,
  "Analyst cold email": (f) => `Question about your path to ${f}`,
  "Recruiter intro": (f) => `Summer 2027 analyst interest at ${f}`,
  "Post-event follow-up": (f) => `Thank you for the ${f} info session`,
};

// [first, last, firm, domain, role, template, days ago, reply: {h hours, theirs: true if they wrote last, text}]
const PEOPLE = [
  ["Priya", "Shah", "Houlihan Lokey", "hl.com", "Vice President", "Alumni coffee chat", 16, { h: 30, theirs: true, text: "Happy to chat! Does Tuesday at 3 work for you?" }],
  ["Jordan", "Park", "Goldman Sachs", "gs.com", "Analyst", "Alumni coffee chat", 9, { h: 5, theirs: true, text: "Sure, send me a few times next week and I'll make one work." }],
  ["Marcus", "Lee", "Evercore", "evercore.com", "Associate", "Analyst cold email", 11],
  ["Dana", "Ortiz", "Jefferies", "jefferies.com", "Campus Recruiter", "Recruiter intro", 4, null, { bounced: true }],
  ["Raj", "Patel", "William Blair", "williamblair.com", "Analyst", "Analyst cold email", 34, { h: 20, theirs: false, text: "Thanks Raj, talk Thursday at 4." }],
  ["Ava", "Chen", "Moelis", "moelis.com", "Analyst", "Analyst cold email", 1],
  ["Sam", "Whitfield", "Piper Sandler", "psc.com", "Associate", "Analyst cold email", 20],
  ["Elena", "Morales", "Lazard", "lazard.com", "Analyst", "Alumni coffee chat", 27, { h: 9, theirs: false, text: "Great talking today, I'll send your resume to our recruiter." }],
  ["Chris", "Nguyen", "J.P. Morgan", "jpmorgan.com", "Analyst", "Post-event follow-up", 13, { h: 46, theirs: true, text: "Glad you came! Happy to answer questions over email or a quick call." }],
  ["Taylor", "Brooks", "Morgan Stanley", "morganstanley.com", "Associate", "Analyst cold email", 7],
  ["Maya", "Singh", "Centerview Partners", "centerview.com", "Analyst", "Alumni coffee chat", 22, { h: 3, theirs: false, text: "Sounds good, see you Monday." }],
  ["Ben", "Carter", "PJT Partners", "pjtpartners.com", "Analyst", "Analyst cold email", 5],
  ["Olivia", "Kim", "Houlihan Lokey", "hl.com", "Analyst", "Alumni coffee chat", 3, { h: 2, theirs: true, text: "Hey Alex! Always happy to help a Triton. When are you free?" }],
  ["Noah", "Fischer", "Lincoln International", "lincolninternational.com", "Associate", "Analyst cold email", 18],
  ["Grace", "Liu", "Rothschild & Co", "rothschildandco.com", "Analyst", "Recruiter intro", 25, { h: 70, theirs: false, text: "Thanks Grace, I've applied through the portal." }],
  ["Ethan", "Reyes", "Evercore", "evercore.com", "Analyst", "Post-event follow-up", 30, { h: 26, theirs: false, text: "Thank you, that advice on the technicals helped a lot." }],
  ["Sofia", "Romano", "Jefferies", "jefferies.com", "Associate", "Analyst cold email", 2],
  ["Liam", "O'Connor", "Harris Williams", "harriswilliams.com", "Analyst", "Analyst cold email", 39],
  ["Hannah", "Wright", "Baird", "rwbaird.com", "Analyst", "Alumni coffee chat", 14, { h: 52, theirs: false, text: "Appreciate it, talk soon." }],
  ["Daniel", "Cho", "Guggenheim", "guggenheimpartners.com", "Associate", "Analyst cold email", 10],
];

function seed() {
  const emails = PEOPLE.map(([first, last, firm, domain, role, template, days, reply, extra = {}], i) => {
    const sentAt = ago(days, 8 + (i % 4));
    const tpl = TEMPLATES.find((t) => t.name === template);
    const e = {
      id: `demo-${i + 1}`, threadId: `demo-t${i + 1}`,
      to: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@" + domain, toName: `${first} ${last}`,
      subject: SUBJECT[template](firm), body: `Hi ${first},\n\nI'm Alex, a first-year at UC San Diego...`,
      template, templateId: tpl?.id || null, variant: tpl?.abTest ? (i % 2 ? "B" : "A") : null,
      fields: { first_name: first, last_name: last, firm, role, school: "UC San Diego" },
      source: "dashboard", sentAt: iso(sentAt), status: "Sent", lastFromMe: true, lastAt: iso(sentAt), messageCount: 1, repliedAt: null,
      ...extra,
    };
    if (extra.bounced) e.status = "Bounced";
    if (reply) {
      const at = sentAt + reply.h * H;
      Object.assign(e, { status: "Replied", repliedAt: iso(at), responseHours: reply.h, lastFromMe: !reply.theirs, lastAt: iso(at + (reply.theirs ? 0 : 3 * H)), lastSnippet: reply.text, messageCount: reply.theirs ? 2 : 3 });
    }
    return e;
  });
  const key = (first) => emails.find((e) => e.fields.first_name === first).to;
  const stage = (s, days) => ({ stage: s, stageHistory: [{ stage: s, at: iso(ago(days)) }], updatedAt: iso(ago(days)) });
  const overrides = {
    [key("Priya")]: { ...stage("Call Scheduled", 2), relationship: "Alumni", tags: ["ucsd"], linkedin: "https://www.linkedin.com/in/demo-priya-shah", nextStep: { label: "Call with Priya", at: ymd(1), time: "15:00" }, notes: "UCSD Econ '21. Moved from Big 4 into restructuring." },
    [key("Raj")]: { ...stage("Call Scheduled", 5), relationship: "Cold", nextStep: { label: "Call with Raj", at: ymd(4), time: "16:00" } },
    [key("Maya")]: { ...stage("Call Done", 8), relationship: "Alumni", tags: ["ucsd", "tmt"], nextStep: { label: "Send thank-you + update", at: ymd(2), time: "" } },
    [key("Hannah")]: { ...stage("Call Done", 4), relationship: "Alumni" },
    [key("Ethan")]: { ...stage("Call Done", 12), relationship: "Met at event" },
    [key("Elena")]: { ...stage("Referral", 6), relationship: "Alumni", tags: ["ucsd"], notes: "Passed resume to the LA recruiting team." },
    [key("Grace")]: { ...stage("Closed", 10), relationship: "Recruiter" },
    [key("Chris")]: { relationship: "Met at event", tags: ["info session"] },
  };
  const firms = {
    "Houlihan Lokey": { tier: "Middle market", deadline: ymd(12), offices: ["Los Angeles"] },
    "Goldman Sachs": { tier: "Bulge bracket", deadline: ymd(26), offices: ["San Francisco", "Los Angeles"] },
    "Evercore": { tier: "Elite boutique", deadline: ymd(19), offices: ["San Francisco"] },
    "Lazard": { tier: "Elite boutique", deadline: ymd(33), offices: ["Los Angeles"] },
    "Moelis": { tier: "Elite boutique", deadline: ymd(8), offices: ["Los Angeles"] },
    "J.P. Morgan": { tier: "Bulge bracket", deadline: ymd(40) },
    "William Blair": { tier: "Middle market" },
    "Jefferies": { tier: "Middle market", offices: ["Los Angeles"] },
  };
  const events = [
    { id: "ev-1", title: "Goldman Sachs info session", date: ymd(3), time: "18:00", type: "Info session", firm: "Goldman Sachs", notes: "" },
    { id: "ev-2", title: "Moelis application due", date: ymd(8), time: "", type: "Deadline", firm: "Moelis", notes: "" },
    { id: "ev-3", title: "Houlihan Lokey application due", date: ymd(12), time: "", type: "Deadline", firm: "Houlihan Lokey", notes: "" },
    { id: "ev-4", title: "Evercore first round", date: ymd(15), time: "10:30", type: "Interview", firm: "Evercore", notes: "Review DCF and M&A technicals." },
  ];
  const automationQueue = [
    ["Isabel", "Torres", "Houlihan Lokey", "isabel.torres@hl.com", "Apollo", 3],
    ["Kevin", "Huang", "Lincoln International", "kevin.huang@lincolninternational.com", "Apollo", 3.07],
    ["Rachel", "Adams", "Piper Sandler", "rachel.adams@psc.com", "Web (firm format)", 3.13],
  ].map(([f, l, firm, to, via, h], i) => ({ id: `auto-${i}`, status: "pending", createdAt: iso(Date.now() - H), sendAt: iso(Date.now() + h * H), email: { to, via, source: "automation", subject: `UC San Diego student, quick question about ${firm}`, fields: { first_name: f, last_name: l, firm } } }));
  const scheduled = [
    { id: "s-1", status: "pending", createdAt: iso(Date.now() - 2 * H), sendAt: iso(Date.now() + 17 * H), email: { to: emails[2].to, subject: "Following up on my note", fields: { first_name: "Marcus", firm: "Evercore" } } },
    ...automationQueue,
  ];
  return {
    emails, overrides, firms, events, scheduled,
    templates: TEMPLATES.map((t) => ({ ...t })),
    settings: { weeklyGoal: 15, followUpDays: 5, name: "Alex Rivera", background: "la-jolla", ui: "workspace", hobbies: ["stocks", "surfing", "hiking", "snow", "golf", "fishing", "fitness", "sports", "school", "betting", "crypto"], onboardedAt: iso(ago(30)) },
    keys: { apollo: true, brave: true, anthropic: true },
    automation: {
      config: { enabled: true, perDay: 8, time: "08:30", days: [1, 2, 3, 4, 5], timeZone: "America/Los_Angeles", locations: ["San Diego, CA", "Los Angeles, CA", "Irvine, CA"], titles: ["Investment Banking Analyst", "Investment Banking Associate"], school: "UC San Diego", description: "Ask for a 15-minute call about how they broke into banking and what they'd focus on as a first-year.", template: null },
      state: { date: ymd(0), queued: 3 },
      log: [0, 1, 2, 3].map((d) => ({ at: iso(ago(d, 8)), queued: [3, 8, 7, 8][d], wanted: 8, notes: d === 0 ? ["Found 3 so far today. More go out after lunch."] : [] })),
    },
  };
}

const DEMO_NAME_KEY = "outreach-demo-name";
let db = seed();
try { db.settings.name = sessionStorage.getItem(DEMO_NAME_KEY) || db.settings.name; } catch {}

const SAMPLE = {
  subject: "{school} student, quick question about {firm}",
  body: "Hi {first_name},\n\nI'm Alex, a first-year at {school} working toward investment banking. Your path to {role} at {firm} stood out to me, and I'd be grateful for 15 minutes to hear how you broke in and what you'd focus on in my position.\n\nWould you have time for a short call in the next couple of weeks? I'm happy to work around your schedule.\n\nThank you for considering it.\n\nBest,\nAlex Rivera",
};
db.automation.config.template = SAMPLE;

const status = () => ({ ...db.automation, queued: db.scheduled.filter((x) => x.email?.source === "automation" && x.status === "pending"), keys: { apollo: true, brave: true, ai: true } });
const connections = () => ({
  gmail: { configured: true, viaSettings: true, clientIdEnd: "demo01", connected: true, email: ME, calendar: true, drafts: true, redirectUri: `${location.origin}/api/gmail/callback` },
  apollo: db.keys.apollo ? { connected: true, connectedAt: iso(ago(20)), last4: "9f2a" } : { connected: false },
  brave: db.keys.brave ? { connected: true, connectedAt: iso(ago(12)), last4: "c41d" } : { connected: false },
  musixmatch: db.keys.musixmatch ? { connected: true, connectedAt: iso(ago(3)), last4: "a91c" } : { connected: false },
  anthropic: db.keys.anthropic ? { connected: true, connectedAt: iso(ago(20)), last4: "7b0e" } : { connected: false },
});

function saveContact({ email, changes = {} }) {
  const k = email.toLowerCase(), c = { ...(db.overrides[k] || {}) }, now = iso(Date.now());
  if ("stage" in changes) {
    const history = c.stageHistory || [];
    if (changes.undoStage) {
      const last = history.at(-1);
      if (!last || last.at !== changes.undoStage.at || last.stage !== changes.undoStage.stage) {
        throw new Error("The contact stage has changed since that move.");
      }
      c.stageHistory = history.slice(0, -1);
    } else {
      c.stageHistory = [...history, { stage: changes.stage || "auto", at: now }].slice(-30);
    }
    c.stage = changes.stage || null;
  }
  for (const f of ["firm", "role", "school", "group", "notes", "linkedin", "tags", "relationship"]) if (f in changes) c[f] = changes[f];
  if ("nextStep" in changes) c.nextStep = changes.nextStep?.at ? { label: changes.nextStep.label || "Next step", at: changes.nextStep.at, time: changes.nextStep.time || "" } : null;
  c.updatedAt = now;
  db.overrides[k] = c;
  return { ok: true, contact: c };
}

function upsert(list, item) { const i = list.findIndex((x) => x.id === item.id); if (i >= 0) list[i] = item; else list.push(item); }

const SAVE = {
  contact: saveContact,
  firm: ({ name, changes = {} }) => { db.firms[name] = { ...(db.firms[name] || {}), ...changes }; return { ok: true, firm: db.firms[name] }; },
  event: ({ action, event = {} }) => {
    if (action === "delete") { db.events = db.events.filter((e) => e.id !== event.id); return { ok: true }; }
    if (!event.title || !event.date) throw new Error("Add a title and a date.");
    const e = { type: "Other", time: "", firm: "", notes: "", ...event, id: event.id || uid() };
    upsert(db.events, e); db.events.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    return { ok: true, event: e };
  },
  template: ({ action, template = {} }) => {
    if (action === "delete") { db.templates = db.templates.filter((t) => t.id !== template.id); return { ok: true }; }
    if (!template.name || !template.subject || !template.body) throw new Error("A template needs a name, subject and message.");
    const t = { ...template, id: template.id || uid() };
    upsert(db.templates, t);
    return { ok: true, template: t };
  },
  settings: ({ settings = {} }) => {
    const s = { ...db.settings };
    if (settings.weeklyGoal) s.weeklyGoal = Number(settings.weeklyGoal);
    if (settings.followUpDays) s.followUpDays = Number(settings.followUpDays);
    if ("name" in settings) { if (!String(settings.name).trim()) throw new Error("Please enter your name."); s.name = String(settings.name).trim(); }
    if (settings.background) s.background = settings.background;
    if (settings.look) s.ui = settings.look;
    if (Array.isArray(settings.hobbies)) s.hobbies = [...new Set(settings.hobbies)];
    if (settings.onboarded === true) s.onboardedAt = iso(Date.now());
    if (settings.onboarded === false) s.onboardedAt = null;
    if ("name" in settings) {
      try { sessionStorage.setItem(DEMO_NAME_KEY, s.name); } catch {}
    }
    db.settings = s;
    return { ok: true, settings: s };
  },
};

function record(p) {
  const now = iso(Date.now());
  const e = {
    id: uid(), threadId: uid(), to: p.to, toName: [p.fields?.first_name, p.fields?.last_name].filter(Boolean).join(" ") || p.to.split("@")[0],
    subject: p.subject, body: p.body, template: p.template || "Custom", templateId: p.templateId || null, variant: p.variant || null,
    explanation: p.explanation || null, fields: p.fields || {}, source: p.source || "dashboard",
    sentAt: now, status: "Sent", lastFromMe: true, lastAt: now, messageCount: 1, repliedAt: null,
  };
  db.emails.push(e);
  return e;
}

const firstOf = (to) => db.emails.find((e) => e.threadId === to || e.to === to);

export const demoApi = {
  me: async () => ({ authenticated: true, loginDisabled: true, demo: true }),
  login: async () => ({ ok: true }),
  logout: async () => ({ ok: true }),

  data: async () => {
    await wait(120);
    return structuredClone({
      emails: db.emails, overrides: db.overrides, meta: { lastSync: iso(Date.now() - 4 * 60e3) }, firms: db.firms, events: db.events,
      templates: db.templates, settings: db.settings, ai: true, scheduled: db.scheduled,
      gmail: { connected: true, email: ME, calendar: true, drafts: true },
      demo: true,
    });
  },
  save: async (kind, payload) => { await wait(150); if (!SAVE[kind]) throw new Error("Unknown save type."); return SAVE[kind](payload); },
  thread: async (id) => {
    const e = firstOf(id);
    if (!e) return { messages: [] };
    const msgs = [{ id: e.id + "-1", fromMe: true, from: "Alex Rivera", subject: e.subject, at: e.sentAt, snippet: `Hi ${e.fields.first_name}, I'm Alex, a first-year at UC San Diego interested in investment banking...` }];
    if (e.repliedAt) msgs.push({ id: e.id + "-2", fromMe: false, from: e.toName, subject: "Re: " + e.subject, at: e.repliedAt, snippet: e.lastFromMe ? "Happy to help, let's find a time." : e.lastSnippet });
    if (e.repliedAt && e.lastFromMe) msgs.push({ id: e.id + "-3", fromMe: true, from: "Alex Rivera", subject: "Re: " + e.subject, at: e.lastAt, snippet: e.lastSnippet });
    return { messages: msgs };
  },
  scout: async (payload) => { await wait(650); return demoScout(payload); },
  scoutDraft: async () => { await wait(450); return { ok: true, threadId: null }; },
  explain: async ({ subject = "", body = "" } = {}) => {
    await wait(700);
    const call = /call|chat|minutes/i.test(body);
    return { explanation: {
      summary: call ? "Introduces you and asks for a short call to learn about their path." : "Introduces you and asks a focused question about their work.",
      purpose: /recruit/i.test(subject + body) ? "Recruiting interest" : "Networking / coffee chat",
      tone: "Warm, concise and respectful of their time",
      ask: call ? "A 15-minute call in the next couple of weeks" : "A short reply with advice",
      followUpDate: ymd(5), followUpNote: "If there's no reply, send a two-line nudge with two specific times.",
      strengths: ["One clear ask", "Short enough to read on a phone"], improve: ["Mention something specific about their group or a recent deal"],
    } };
  },

  gmailStatus: async () => ({ ...connections().gmail }),
  gmailDisconnect: async () => ({ ok: true }),
  connectGmail: () => {},

  connections: async () => { await wait(100); return connections(); },
  connectGoogle: async () => { await wait(300); return connections(); },
  connectKey: async (service) => { await wait(300); db.keys[service] = true; return connections(); },
  // The demo has no Musixmatch account, so it never shows real lyrics.
  lyrics: async () => { await wait(300); throw Object.assign(new Error("The demo can't show lyrics. On your own dashboard, add a Musixmatch key in Settings."), { code: "demo" }); },
  disconnectKey: async (service) => { db.keys[service] = false; return connections(); },
  findEmail: async (p = {}) => {
    await wait(600);
    const first = (p.first_name || p.name || "Jamie").split(" ")[0], last = p.last_name || (p.name || "").split(" ")[1] || "Morgan";
    const firm = p.firm || "Houlihan Lokey";
    const domain = PEOPLE.find((x) => x[2] === firm)?.[3] || firm.toLowerCase().replace(/[^a-z]/g, "") + ".com";
    return { found: true, email: `${first}.${last}`.toLowerCase() + "@" + domain, name: `${first} ${last}`, first_name: first, title: p.title || "Investment Banking Analyst", firm, emailStatus: "verified", via: "Apollo" };
  },

  calendar: async () => ({ connected: true, allowed: true, events: [
    { id: "g-1", googleId: "1", title: "ECON 100B midterm", date: ymd(2), time: "10:00", source: "google", attendees: [], link: "https://calendar.google.com" },
    { id: "g-2", googleId: "2", title: "Triton Finance Club GBM", date: ymd(4), time: "18:30", source: "google", attendees: [], link: "https://calendar.google.com" },
    { id: "g-3", googleId: "3", title: "Mock interview with career center", date: ymd(6), time: "13:00", source: "google", attendees: [], link: "https://calendar.google.com" },
  ] }),
  busy: async () => ({ busy: [] }),
  bookCall: async (call = {}) => {
    await wait(400);
    if (call.email) saveContact({ email: call.email, changes: { stage: "Call Scheduled", nextStep: { label: call.title || "Call", at: call.date, time: call.time } } });
    return { ok: true, event: { id: uid(), ...call } };
  },

  automation: async () => { await wait(120); return structuredClone(status()); },
  automationAction: async (action, extra = {}) => {
    await wait(action === "sample" ? 900 : 250);
    const a = db.automation;
    if (extra.config) a.config = { ...a.config, ...extra.config };
    if (action === "sample") return { ai: true, template: { ...SAMPLE }, people: [
      { first_name: "Isabel", firm: "Houlihan Lokey", title: a.config.titles[0] || "Investment Banking Analyst", via: "Apollo" },
      { first_name: "Kevin", firm: "Lincoln International", title: a.config.titles[0] || "Investment Banking Analyst", via: "Apollo" },
      { first_name: "Rachel", firm: "Piper Sandler", title: a.config.titles[1] || a.config.titles[0] || "Investment Banking Associate", via: "Web search" },
    ] };
    if (action === "approve") { a.config.enabled = true; if (extra.template) a.config.template = extra.template; }
    if (action === "pause") a.config.enabled = false;
    if (action === "runNow") a.log.unshift({ at: iso(Date.now()), queued: 0, wanted: a.config.perDay, notes: ["Today's people are already queued."] });
    return structuredClone(status());
  },

  scheduled: async () => ({ items: structuredClone(db.scheduled) }),
  scheduledAction: async (action, id) => {
    await wait(200);
    const item = db.scheduled.find((x) => x.id === id);
    if (action === "cancel") {
      if (!item) throw new Error("That email is no longer available to cancel.");
      db.scheduled = db.scheduled.filter((x) => x.id !== id);
    }
    else if ((action === "sendNow" || action === "retry") && item) { record({ ...item.email, body: item.email.body || "" }); db.scheduled = db.scheduled.filter((x) => x.id !== id); }
    return { items: structuredClone(db.scheduled) };
  },

  writeReply: async (threadId, times = []) => {
    await wait(900);
    const e = firstOf(threadId) || db.emails[0];
    const first = e.fields.first_name;
    const slots = times.length ? times.map((t) => `- ${t}`).join("\n") : "- Tue at 10 AM PT\n- Tue at 2 PM PT\n- Wed at 10 AM PT";
    return { text: `Hi ${first},\n\nThank you so much for getting back to me! I'd love to find a time. Would any of these work?\n${slots}\n\nLooking forward to it.\n\nBest,\n${db.settings.name || "Alex Rivera"}`, ai: true, to: e.to, toName: e.toName, subject: "Re: " + e.subject, quoted: e.lastSnippet || "" };
  },
  saveReplyDraft: async () => { await wait(300); return { ok: true }; },

  send: async (payload) => {
    await wait(500);
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(payload.to || "").trim())) throw new Error("That recipient address doesn't look right.");
    if (!payload.subject?.trim() || !payload.body?.trim()) throw new Error("Add a subject and a message before sending.");
    if (payload.sendAt) {
      const item = { id: uid(), status: "pending", createdAt: iso(Date.now()), sendAt: payload.sendAt, email: { ...payload } };
      db.scheduled.push(item);
      return { ok: true, scheduled: item };
    }
    return { ok: true, email: record(payload) };
  },
  syncReplies: async () => { await wait(500); return { ok: true }; },

  importScan: async () => { await wait(600); return { candidates: [], nextPageToken: null, estimate: 0 }; },
  importSave: async () => ({ imported: 0 }),
  importClear: async () => ({ ok: true }),
};

/* stock deck: one sample deck (public/demo/sample-deck.pdf), made-up numbers for a made-up company */
let pitches = [{
  id: "demo-pitch-1", ticker: "NWSC", company: "Northwind Semiconductor (sample)", sector: "Semiconductors", call: "Long",
  price: 42.1, target: 55, horizon: "Q1 2027", status: "Ready",
  overview: "Northwind designs high-speed connectivity chips for AI data centers. Revenue is growing fast as cloud providers build out GPU clusters, and margins are expanding as newer products ramp.",
  thesis: ["AI data center buildout drives multi-year demand for faster connections", "Gross margin expanding as next-gen products ship in volume", "Trades at a discount to peers despite faster growth"],
  comps: [
    { name: "Peer One", ticker: "PONE", evEbitda: 28.4, pe: 41.2, evRev: 11.8 },
    { name: "Peer Two", ticker: "PTWO", evEbitda: 22.1, pe: 33.5, evRev: 8.9 },
    { name: "Peer Three", ticker: "PTHR", evEbitda: 31.0, pe: 47.8, evRev: 13.2 },
  ],
  catalysts: "Next earnings report; new hyperscaler customer announcement; product launch at the spring trade show.",
  risks: "Customer concentration; chip cycle downturn; export restrictions.",
  notes: "Sample pitch with made-up numbers, for the demo.",
  deck: { name: "NWSC stock deck (sample).pdf", kind: "pdf", size: 6100, uploadedAt: iso(ago(2)) }, createdAt: iso(ago(6)), updatedAt: iso(ago(1)),
}];
const deckFiles = new Map();
Object.assign(demoApi, {
  pitches: async () => { await wait(120); return { pitches: structuredClone(pitches) }; },
  pitchAction: async (action, { pitch, id } = {}) => {
    await wait(200);
    if (action === "delete") { pitches = pitches.filter((p) => p.id !== id); deckFiles.delete(id); return { ok: true, pitches: structuredClone(pitches) }; }
    if (!pitch?.ticker && !pitch?.company) throw new Error("Add a ticker or company name.");
    const old = pitches.find((p) => p.id === pitch.id);
    const next = { ...pitch, ticker: String(pitch.ticker || "").toUpperCase(), id: old?.id || uid(), deck: old?.deck || null, createdAt: old?.createdAt || iso(Date.now()), updatedAt: iso(Date.now()) };
    pitches = old ? pitches.map((p) => (p.id === next.id ? next : p)) : [next, ...pitches];
    return { ok: true, pitch: structuredClone(next), pitches: structuredClone(pitches) };
  },
  uploadDeck: async (id, file) => {
    await wait(400);
    const kind = /\.pdf$/i.test(file.name) ? "pdf" : /\.pptx$/i.test(file.name) ? "pptx" : null;
    if (!kind) throw new Error("Upload a PDF or a PowerPoint (.pptx) file.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Decks can be up to 5 MB. Try exporting a smaller PDF.");
    const p = pitches.find((x) => x.id === id);
    if (!p) throw new Error("Save the pitch first.");
    deckFiles.set(id, URL.createObjectURL(file));
    p.deck = { name: file.name, kind, size: file.size, uploadedAt: iso(Date.now()) };
    return { ok: true, pitch: structuredClone(p) };
  },
  removeDeck: async (id) => {
    const p = pitches.find((x) => x.id === id);
    if (p) p.deck = null;
    deckFiles.delete(id);
    return { ok: true, pitch: structuredClone(p) };
  },
  deckUrl: (id) => deckFiles.get(id) || (id === "demo-pitch-1" ? "/demo/sample-deck.pdf" : "#"),
});

/* stock deck + crypto watchlists */
let coins = [["COINBASE:BTCUSD", "The benchmark"], ["COINBASE:ETHUSD", ""], ["COINBASE:SOLUSD", ""]].map(([ticker, note], i) => ({ ticker, note, addedAt: new Date(Date.now() - (i + 1) * 864e5).toISOString() }));
let watch = [
  ["NVDA", "AI chip leader; every bank's TMT group talks about it"],
  ["CRDO", "Connectivity chips for AI data centers"],
  ["GS", "Bellwether for IB deal activity"],
  ["AAPL", ""], ["MS", "Advisory + wealth mix"], ["TSLA", ""],
].map(([ticker, note], i) => ({ ticker, note, addedAt: iso(ago(i + 1)) }));
Object.assign(demoApi, {
  watchlist: async (list = "stocks") => { await wait(100); return { items: structuredClone(list === "crypto" ? coins : watch) }; },
  watchAction: async (action, extra = {}, list = "stocks") => {
    if (list === "crypto") { const keep = watch; watch = coins; try { return await demoApi.watchAction(action, extra); } finally { coins = watch; watch = keep; } }
    const { ticker = "", note = "", to = 0 } = extra;
    await wait(150);
    const t = String(ticker).trim().toUpperCase().replace(/\s+/g, "");
    const i = watch.findIndex((x) => x.ticker === t);
    if (action === "add") {
      if (!/^([A-Z]{2,12}:)?[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(t)) throw new Error("That doesn't look like a ticker. Try something like AAPL or NASDAQ:CRDO.");
      if (i >= 0) throw new Error(`${t} is already in your deck.`);
      if (watch.length >= 9) throw new Error("Your deck holds up to 9 stocks. Remove one first.");
      watch = [{ ticker: t, note: String(note).slice(0, 160), addedAt: iso(Date.now()) }, ...watch];
    } else if (action === "remove") watch = watch.filter((x) => x.ticker !== t);
    else if (action === "note" && i >= 0) watch[i] = { ...watch[i], note: String(note).slice(0, 160) };
    else if (action === "move" && i >= 0) { const [it] = watch.splice(i, 1); watch.splice(Math.max(0, Math.min(watch.length, to)), 0, it); }
    return { ok: true, items: structuredClone(watch) };
  },
});

/* hobby pages: saved choices and a sample workout log */
const hobbyStore = {
  fitness: { log: [
    [0, "Run", 3.1, 26, "Easy loop around campus"], [1, "Gym", null, 55, "Push day"], [2, "Run", 4.0, 34, "La Jolla Shores to Scripps Pier"],
    [3, "Gym", null, 60, "Legs"], [5, "Run", 6.2, 54, "Long run, Torrey Pines"], [6, "Gym", null, 50, "Pull day"], [8, "Run", 3.0, 25, ""],
    [9, "Gym", null, 58, "Push day"], [11, "Run", 5.0, 43, "Tempo"], [13, "Run", 3.5, 30, ""], [15, "Gym", null, 52, "Legs"], [17, "Run", 7.0, 63, "Long run"],
    [20, "Run", 4.2, 36, ""], [24, "Run", 5.5, 48, ""], [27, "Run", 3.1, 27, ""], [31, "Run", 6.0, 53, ""], [38, "Run", 4.0, 35, ""], [45, "Run", 5.0, 44, ""],
  ].map(([d, type, miles, minutes, note], i) => ({ id: `w${i}`, date: new Date(Date.now() - d * 864e5).toISOString().slice(0, 10), type, miles, minutes, note })) },
  sports: { teams: [{ league: "nba", id: "lal", name: "Los Angeles Lakers" }, { league: "nfl", id: "lac", name: "Los Angeles Chargers" }, { league: "mlb", id: "sd", name: "San Diego Padres" }] },
  school: {
    college: [{ league: "cbb", id: "28", name: "UC San Diego Tritons" }, { league: "cfb", id: "21", name: "San Diego State Aztecs" }, { league: "wvb", id: "28", name: "UC San Diego Tritons" }],
    hs: [{ id: "hs1", school: "Cathedral Catholic", city: "San Diego, CA", sport: "Football", url: "https://www.maxpreps.com/ca/san-diego/cathedral-catholic-dons/football/" }, { id: "hs2", school: "La Jolla High", city: "La Jolla, CA", sport: "Boys basketball", url: null }],
  },
  betting: { league: "nfl", bets: [
    ["Chargers +3.5", -110, 20, "won", 9], ["Lakers moneyline", -150, 30, "won", 8], ["Over 47.5", -110, 15, "lost", 7], ["Padres +1.5", -130, 20, "lost", 6],
    ["Celtics -4.5", -110, 25, "won", 4], ["Under 221.5", -105, 10, "push", 3], ["Aztecs moneyline", +145, 10, "won", 2], ["Chargers moneyline", +120, 15, "pending", 0],
  ].map(([pick, odds, stake, result, d], i) => ({ id: `b${i}`, date: new Date(Date.now() - d * 864e5).toISOString().slice(0, 10), game: "", pick, odds, stake, result })) },
};
Object.assign(demoApi, {
  hobbyData: async (id) => { await wait(80); return { data: structuredClone(hobbyStore[id] ?? null) }; },
  saveHobby: async (id, data) => { await wait(120); hobbyStore[id] = structuredClone(data); return { ok: true, data }; },
});

export const resetDemo = () => { db = seed(); db.automation.config.template = SAMPLE; };
