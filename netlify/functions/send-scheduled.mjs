// Runs every 5 minutes on Netlify's scheduler and sends emails that are due.
import { sendDue } from "./_lib/outbox.mjs";

export default async () => {
  try {
    const r = await sendDue();
    if (r.sent || r.failed) console.log("scheduled send", r);
  } catch (err) {
    console.error("scheduled send failed", err.message);
  }
};

export const config = { schedule: "*/5 * * * *" };
