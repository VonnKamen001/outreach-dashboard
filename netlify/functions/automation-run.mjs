// Runs every 15 minutes: when it's one of your days and past your send time, finds people and queues today's emails.
import { runAutomation } from "./_lib/automation.mjs";

export default async () => {
  try {
    const r = await runAutomation();
    if (!r.skipped) console.log("automation", r);
  } catch (err) {
    console.error("automation failed", err.message);
  }
};

export const config = { schedule: "*/15 * * * *" };
