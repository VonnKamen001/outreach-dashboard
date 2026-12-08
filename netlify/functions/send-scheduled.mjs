// Runs every 5 minutes on Netlify's scheduler and sends every user's emails that are due.
import { sendDue } from "./_lib/outbox.mjs";
import { forEachUser } from "./_lib/store.mjs";

export default async () => {
  const results = await forEachUser(() => sendDue());
  for (const r of results) if (r.error) console.error("scheduled send failed", r.user, r.error); else if (r.sent || r.failed) console.log("scheduled send", r);
};

export const config = { schedule: "*/5 * * * *" };
