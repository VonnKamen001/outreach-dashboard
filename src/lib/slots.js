// Open times for a call, worked out in your own time zone from your Google Calendar's busy times.
const fmtDay = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtTime = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
const zoneName = () => {
  try { return new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value || ""; } catch { return ""; }
};

// Up to `count` 30-minute openings on weekdays between 9am and 5pm, at least `leadHours` from now,
// spread out (at most two per day) so the list reads like a real offer.
export function openSlots(busy = [], { now = new Date(), days = 7, minutes = 30, count = 4, leadHours = 18, startHour = 9, endHour = 17 } = {}) {
  const blocks = busy.map((b) => [new Date(b.start), new Date(b.end)]);
  const free = (s, e) => !blocks.some(([bs, be]) => s < be && e > bs);
  const out = [];
  const earliest = new Date(+now + leadHours * 36e5);
  for (let d = 0; d <= days && out.length < count; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    let perDay = 0;
    // try late morning and mid-afternoon first, they work for most people
    const order = [10, 14, 11, 15, 13, 9, 16].filter((h) => h >= startHour && h < endHour);
    for (const h of order) {
      if (perDay >= 2 || out.length >= count) break;
      const s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 0);
      const e = new Date(+s + minutes * 6e4);
      if (s < earliest || !free(s, e) || out.some((o) => Math.abs(o - s) < 2 * 36e5)) continue;
      out.push(s); perDay++;
    }
  }
  return out.sort((a, b) => a - b);
}

export function slotsText(slots) {
  const z = zoneName();
  return slots.map((s) => `- ${fmtDay(s)} at ${fmtTime(s)}${z ? ` ${z}` : ""}`).join("\n");
}
