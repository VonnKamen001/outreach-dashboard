// Runs every hour on Netlify's scheduler, for every user: marks emails that got a reply and spots calls on their calendar.
import { syncReplies } from "./_lib/emails.mjs";
import { detectCalls } from "./_lib/gcal.mjs";
import { forEachUser } from "./_lib/store.mjs";

const quiet = (fn) => fn().catch((err) => ({ error: err.message }));

export default async () => {
  const results = await forEachUser(async () => ({ replies: await quiet(syncReplies), calendar: await quiet(detectCalls) }));
  console.log("hourly sync", JSON.stringify(results));
};

export const config = { schedule: "@hourly" };
