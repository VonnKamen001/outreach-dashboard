// Runs every hour on Netlify's scheduler: marks emails that got a reply and spots calls on your calendar.
import { syncReplies } from "./_lib/emails.mjs";
import { detectCalls } from "./_lib/gcal.mjs";

export default async () => {
  try {
    console.log("reply sync", await syncReplies());
  } catch (err) {
    console.error("reply sync failed", err.message);
  }
  try {
    console.log("calendar check", await detectCalls());
  } catch (err) {
    console.error("calendar check failed", err.message);
  }
};

export const config = { schedule: "@hourly" };
