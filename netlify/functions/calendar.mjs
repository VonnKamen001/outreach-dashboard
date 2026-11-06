// GET  /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=… → your Google Calendar events
// GET  /api/calendar?busy=1&days=7&tz=…                  → busy times, for suggesting open slots
// POST /api/calendar {email, title, date, time, minutes, tz, invite} → adds a call and marks the contact
import { busyTimes, calendarStatus, createEvent, listEvents } from "./_lib/gcal.mjs";
import { getOverrides, saveOverrides } from "./_lib/emails.mjs";
import { date, str, time } from "./_lib/clean.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const zone = (tz) => {
  try { return tz && Intl.DateTimeFormat(undefined, { timeZone: tz }) && tz; } catch { return undefined; }
};
const fail = (err) => json({ error: err.message, code: err.code }, err.status || 502);

export default protect(async (req) => {
  const status = await calendarStatus();
  if (!status.allowed) return json({ ...status, events: [], busy: [], error: status.connected ? "Reconnect Google in Settings to turn on Calendar." : "Connect Gmail first." , code: "needs_scope" }, req.method === "GET" ? 200 : 403);
  const url = new URL(req.url);
  const tz = zone(url.searchParams.get("tz"));
  try {
    if (req.method === "GET") {
      if (url.searchParams.get("busy")) {
        const days = Math.min(14, Math.max(1, Number(url.searchParams.get("days")) || 7));
        return json({ ...status, busy: await busyTimes({ days, timeZone: tz }) });
      }
      const from = date(url.searchParams.get("from")), to = date(url.searchParams.get("to"));
      if (!from || !to) return json({ error: "Pick a date range." }, 400);
      return json({ ...status, events: await listEvents({ from, to, timeZone: tz }) });
    }
    if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
    const b = await req.json().catch(() => ({}));
    const d = date(b.date), t = time(b.time), email = str(b.email, 200).toLowerCase();
    if (!d || !t) return json({ error: "Pick a date and a time for the call." }, 400);
    const minutes = [15, 20, 30, 45, 60].includes(Number(b.minutes)) ? Number(b.minutes) : 30;
    const event = await createEvent({
      title: str(b.title, 120) || "Call", date: d, time: t, minutes, timeZone: zone(b.tz) || "UTC",
      attendee: b.invite && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : null,
      description: str(b.description, 1000),
    });
    if (email) {
      const all = await getOverrides();
      const o = all[email] || {};
      const now = new Date().toISOString();
      all[email] = { ...o, stage: "Call Scheduled", stageHistory: [...(o.stageHistory || []), { stage: "Call Scheduled", at: now }].slice(-30),
        nextStep: { label: event.title, at: d, time: t, eventId: event.googleId }, updatedAt: now };
      await saveOverrides(all);
    }
    return json({ ok: true, event });
  } catch (err) { return fail(err); }
});

export const config = { path: "/api/calendar" };
