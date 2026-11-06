// Google Calendar: read your events, add calls you book, and spot calls with your contacts.
import { SCOPE, connection, googleFetch, hasScope } from "./gmail.mjs";
import { getOverrides, listEmails, saveOverrides } from "./emails.mjs";

const CAL = "https://www.googleapis.com/calendar/v3";

export async function calendarStatus() {
  const saved = await connection();
  return { connected: Boolean(saved), allowed: hasScope(saved, SCOPE.calendar) };
}

const toEvent = (e) => {
  const allDay = Boolean(e.start?.date);
  const start = e.start?.dateTime || e.start?.date || "";
  const end = e.end?.dateTime || e.end?.date || "";
  return {
    id: `g-${e.id}`, googleId: e.id, title: e.summary || "(No title)",
    date: start.slice(0, 10), time: allDay ? "" : start.slice(11, 16), endTime: allDay ? "" : end.slice(11, 16),
    allDay, link: e.htmlLink || null, meet: e.hangoutLink || null, location: e.location || "",
    attendees: (e.attendees || []).filter((a) => !a.self).map((a) => a.email?.toLowerCase()).filter(Boolean),
    source: "google",
  };
};

export async function listEvents({ from, to, timeZone }) {
  const p = new URLSearchParams({
    timeMin: new Date(`${from}T00:00:00Z`).toISOString(), timeMax: new Date(`${to}T23:59:59Z`).toISOString(),
    singleEvents: "true", orderBy: "startTime", maxResults: "250",
  });
  if (timeZone) p.set("timeZone", timeZone);
  const data = await googleFetch(`${CAL}/calendars/primary/events?${p}`);
  return (data.items || []).filter((e) => e.status !== "cancelled").map(toEvent);
}

export async function busyTimes({ days = 7, timeZone }) {
  const now = new Date();
  const data = await googleFetch(`${CAL}/freeBusy`, {
    method: "POST",
    body: JSON.stringify({ timeMin: now.toISOString(), timeMax: new Date(+now + days * 864e5).toISOString(), timeZone, items: [{ id: "primary" }] }),
  });
  return data.calendars?.primary?.busy || [];
}

export async function createEvent({ title, date, time, minutes = 30, timeZone, attendee, description }) {
  const [h, m] = time.split(":").map(Number);
  const endMin = h * 60 + m + minutes;
  const pad = (n) => String(n).padStart(2, "0");
  // Ends on the same day for normal call lengths; Google handles the time zone.
  const end = `${date}T${pad(Math.floor(endMin / 60) % 24)}:${pad(endMin % 60)}:00`;
  const body = {
    summary: title, description,
    start: { dateTime: `${date}T${time}:00`, timeZone }, end: { dateTime: end, timeZone },
    ...(attendee ? { attendees: [{ email: attendee }] } : {}),
    reminders: { useDefault: true },
  };
  const e = await googleFetch(`${CAL}/calendars/primary/events?sendUpdates=${attendee ? "all" : "none"}`, { method: "POST", body: JSON.stringify(body) });
  return toEvent(e);
}

// Any upcoming event that includes one of your contacts moves them to "Call scheduled".
export async function detectCalls() {
  const { allowed } = await calendarStatus();
  if (!allowed) return { skipped: "calendar_not_allowed" };
  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [events, emails, overrides] = await Promise.all([listEvents({ from: today, to: later }), listEmails(), getOverrides()]);
  const contacts = new Set(emails.map((e) => e.to?.toLowerCase()).filter(Boolean));
  const LATER = new Set(["Call Scheduled", "Call Done", "Referral", "Closed"]);
  let found = 0;
  for (const ev of events) {
    if (ev.allDay) continue;
    for (const who of ev.attendees) {
      if (!contacts.has(who)) continue;
      const o = overrides[who] || {};
      if (LATER.has(o.stage) && o.nextStep?.eventId === ev.googleId) continue;
      if (LATER.has(o.stage) && o.stage !== "Call Scheduled") continue;
      const now = new Date().toISOString();
      overrides[who] = {
        ...o,
        stage: "Call Scheduled",
        stageHistory: o.stage === "Call Scheduled" ? o.stageHistory : [...(o.stageHistory || []), { stage: "Call Scheduled", at: now, via: "calendar" }].slice(-30),
        nextStep: { label: ev.title, at: ev.date, time: ev.time, eventId: ev.googleId },
        updatedAt: now,
      };
      found++;
    }
  }
  if (found) await saveOverrides(overrides);
  return { checked: events.length, found };
}
