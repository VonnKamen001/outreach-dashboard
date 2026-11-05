// Runs every hour on Netlify's scheduler and marks emails that got a reply.
import { syncReplies } from "./_lib/emails.mjs";

export default async () => {
  try {
    console.log("reply sync", await syncReplies());
  } catch (err) {
    console.error("reply sync failed", err.message);
  }
};

export const config = { schedule: "@hourly" };
