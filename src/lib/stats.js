// Turns the raw email log into contacts and dashboard numbers. Pure functions, no I/O.
export const STAGES = ["Sent", "Opened", "Replied", "Call Scheduled", "Closed"];
export const FOLLOW_UP_DAYS = 5;
const DAY = 864e5;

export function deriveContacts(emails = [], overrides = {}) {
  const map = new Map();
  for (const e of [...emails].sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt))) {
    const key = e.to.toLowerCase();
    const c = map.get(key) || {
      email: e.to, name: "", first_name: "", firm: "", role: "",
      emails: [], firstSentAt: e.sentAt, sources: new Set(), templates: new Set(),
    };
    c.emails.push(e);
    c.name = e.toName || c.name || [e.fields?.first_name, e.fields?.last_name].filter(Boolean).join(" ");
    c.first_name = e.fields?.first_name || c.first_name;
    c.firm = e.fields?.firm || c.firm;
    c.role = e.fields?.role || c.role;
    c.sources.add(e.source === "gmail-import" ? "Gmail import" : "Dashboard");
    c.templates.add(e.template || "Custom");
    map.set(key, c);
  }

  return [...map.values()].map((c) => {
    const o = overrides[c.email.toLowerCase()] || {};
    const last = c.emails[c.emails.length - 1];
    const replied = c.emails.find((e) => e.repliedAt);
    const allBounced = c.emails.every((e) => e.bounced);
    const auto = replied ? "Replied" : "Sent";
    return {
      email: c.email,
      name: c.name || c.email.split("@")[0],
      first_name: c.first_name,
      firm: o.firm ?? c.firm,
      role: o.role ?? c.role,
      count: c.emails.length,
      firstSentAt: c.firstSentAt,
      lastSentAt: last.sentAt,
      lastSubject: last.subject,
      repliedAt: replied?.repliedAt || null,
      responseHours: replied?.responseHours ?? null,
      bounced: allBounced,
      stage: o.stage || auto,
      manualStage: Boolean(o.stage),
      source: c.sources.has("Dashboard") ? "Dashboard" : "Gmail import",
      template: [...c.templates][c.templates.size - 1],
    };
  }).sort((a, b) => new Date(b.lastSentAt) - new Date(a.lastSentAt));
}

const monthKey = (d) => `${d.getFullYear()}-${d.getMonth()}`;
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function computeStats(emails = [], contacts = [], now = Date.now()) {
  const sent = emails.length;
  const replied = emails.filter((e) => e.repliedAt).length;
  const bounced = emails.filter((e) => e.bounced).length;

  // Last 6 calendar months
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
  for (const b of months) b.contacts = contacts.filter((c) => new Date(c.firstSentAt) < b.end).length;

  // Last 5 weeks (rolling 7-day windows ending now)
  const weeks = [];
  for (let i = 4; i >= 0; i--) {
    const end = now - i * 7 * DAY, start = end - 7 * DAY;
    const inWeek = emails.filter((e) => { const t = new Date(e.sentAt).getTime(); return t >= start && t < end; });
    const r = inWeek.filter((e) => e.repliedAt).length;
    weeks.push({
      d: new Date(end).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      sent: inWeek.length, replied: r,
      v: inWeek.length ? Math.round((r / inWeek.length) * 100) : 0,
    });
  }

  // By firm (top 3 + everyone else)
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
  for (const f of topFirms) f.replyRate = f.contacts ? Math.round((f.replied / f.contacts) * 100) : 0;

  // By template
  const tplMap = new Map();
  for (const e of emails) {
    const t = e.template || "Custom";
    const x = tplMap.get(t) || { name: t, sent: 0, replied: 0 };
    x.sent++; if (e.repliedAt) x.replied++;
    tplMap.set(t, x);
  }
  const templates = [...tplMap.values()].sort((a, b) => b.sent - a.sent).map((t) => ({
    ...t, share: sent ? Math.round((t.sent / sent) * 100) : 0, replyRate: t.sent ? Math.round((t.replied / t.sent) * 100) : 0,
  }));

  const followUps = contacts.filter((c) =>
    (c.stage === "Sent" || c.stage === "Opened") && !c.bounced && now - new Date(c.lastSentAt) >= FOLLOW_UP_DAYS * DAY);

  return {
    sent, replied, bounced,
    replyRate: sent ? replied / sent : 0,
    delivered: sent ? (sent - bounced) / sent : 0,
    medianResponseHours: median(emails.filter((e) => e.responseHours != null).map((e) => e.responseHours)),
    contacts: contacts.length,
    newThisWeek: contacts.filter((c) => now - new Date(c.firstSentAt) < 7 * DAY).length,
    months, weeks, topFirms, templates, followUps,
  };
}

export function fmtHours(h) {
  if (h == null) return "—";
  if (h < 1) return "<1h";
  if (h < 48) return `${Math.round(h)}h`;
  return `${(h / 24).toFixed(h < 240 ? 1 : 0)}d`;
}

export function timeAgo(iso, now = Date.now()) {
  if (!iso) return "never";
  const s = (now - new Date(iso)) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 2) return "yesterday";
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
