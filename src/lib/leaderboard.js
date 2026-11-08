// Leaderboard: your outreach numbers next to friends'. Only counts and your top firm are ever shown,
// never who you emailed. Friends are made up in the demo; real sharing comes later.

const DAY = 864e5;
const t = (iso) => (iso ? new Date(iso).getTime() : 0);
const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

// Points: replies and calls count for far more than sending, so spamming doesn't win.
export const POINTS = { sent: 1, connection: 5, call: 15, referral: 40 };
export const scoreOf = (p) => p.sent * POINTS.sent + p.connections * POINTS.connection + p.calls * POINTS.call + p.referrals * POINTS.referral;

// Days in a row (ending today or yesterday) with at least one email sent.
export function streakOf(emails, now = Date.now()) {
  const days = new Set(emails.map((e) => ymd(t(e.sentAt))));
  let d = now;
  if (!days.has(ymd(d))) d -= DAY;
  let n = 0;
  while (days.has(ymd(d))) { n++; d -= DAY; }
  return n;
}

export function myRow({ emails = [], contacts = [], firmList = [], stats, settings }, now = Date.now()) {
  const connections = contacts.filter((c) => c.repliedAt).length;
  const top = [...firmList].filter((f) => f.contacts)
    .sort((a, b) => b.replied - a.replied || b.calls - a.calls || b.contacts - a.contacts)[0];
  const row = {
    id: "me", me: true,
    name: settings?.name?.trim() || "You",
    sent: emails.length,
    connections,
    calls: contacts.filter((c) => c.reachedCall).length,
    referrals: contacts.filter((c) => c.reachedReferral).length,
    replyRate: emails.length ? connections / Math.max(1, contacts.length) : 0,
    thisWeek: stats?.thisWeek?.sent ?? emails.filter((e) => now - t(e.sentAt) < 7 * DAY).length,
    streak: streakOf(emails, now),
    topFirm: top ? { name: top.name, n: top.replied || top.contacts, replied: top.replied > 0 } : null,
  };
  row.score = scoreOf(row);
  return row;
}

// Made-up friends for the demo, kept believable next to a first-year's numbers.
const FRIENDS = [
  ["Maya R.", 64, 21, 7, 2, 11, 9, "Evercore", 4],
  ["Jordan T.", 48, 17, 5, 1, 9, 4, "Goldman Sachs", 3],
  ["Priya K.", 33, 9, 3, 1, 6, 2, "Houlihan Lokey", 3],
  ["Ethan L.", 41, 8, 2, 0, 12, 6, "Jefferies", 2],
  ["Sofia M.", 19, 7, 2, 0, 4, 1, "Lazard", 2],
  ["Noah P.", 27, 5, 1, 0, 3, 0, "William Blair", 2],
  ["Grace H.", 12, 3, 1, 0, 2, 0, "Moelis", 1],
];

export function demoFriends() {
  return FRIENDS.map(([name, sent, connections, calls, referrals, thisWeek, streak, firm, n], i) => {
    const row = { id: `f${i}`, name, sent, connections, calls, referrals, thisWeek, streak, replyRate: connections / sent, topFirm: { name: firm, n, replied: true } };
    row.score = scoreOf(row);
    return row;
  });
}

export const BOARDS = [
  { id: "score", label: "Score", value: (r) => r.score, fmt: (v) => v.toLocaleString() + " pts" },
  { id: "connections", label: "Connections", value: (r) => r.connections, fmt: (v) => `${v}` },
  { id: "calls", label: "Calls", value: (r) => r.calls, fmt: (v) => `${v}` },
  { id: "replyRate", label: "Reply rate", value: (r) => r.replyRate, fmt: (v) => `${Math.round(v * 100)}%` },
  { id: "thisWeek", label: "This week", value: (r) => r.thisWeek, fmt: (v) => `${v} sent` },
];

export function rank(rows, board) {
  const b = BOARDS.find((x) => x.id === board) || BOARDS[0];
  return [...rows].sort((a, c) => b.value(c) - b.value(a) || c.score - a.score || (a.me ? -1 : 1))
    .map((r, i) => ({ ...r, place: i + 1, shown: b.fmt(b.value(r)) }));
}
