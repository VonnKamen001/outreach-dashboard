// Runs every hour on Netlify's scheduler, for every user: picks up outreach sent from Gmail, marks emails that got a reply,
// and spots calls on their calendar. (While the dashboard is open, /api/live does the first two every ~20 seconds.)
import { syncReplies } from "./_lib/emails.mjs";
import { detectCalls } from "./_lib/gcal.mjs";
import { checkChanges } from "./_lib/live.mjs";
import { forEachUser } from "./_lib/store.mjs";

const quiet = (fn) => fn().catch((err) => ({ error: err.message }));

export default async () => {
  const results = await forEachUser(async () => ({ live: await quiet(checkChanges), replies: await quiet(syncReplies), calendar: await quiet(detectCalls) }));
  console.log("hourly sync", JSON.stringify(results));
};

export const config = { schedule: "@hourly" };
