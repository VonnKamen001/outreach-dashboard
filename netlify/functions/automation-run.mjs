// Runs every 15 minutes, for every user: when it's one of their days and past their send time,
// finds people and queues today's emails.
import { runAutomation } from "./_lib/automation.mjs";
import { forEachUser } from "./_lib/store.mjs";

export default async () => {
  const results = await forEachUser(() => runAutomation());
  for (const r of results) if (r.error) console.error("automation failed", r.user, r.error); else if (!r.skipped) console.log("automation", r);
};

export const config = { schedule: "*/15 * * * *" };
