// GET  /api/scheduled → emails waiting to go out
// POST /api/scheduled {action:"cancel", id} · {action:"retry", id} · {action:"sendNow", id}
import { cancelScheduled, listScheduled, sendDue } from "./_lib/outbox.mjs";
import { getJSON, setJSON } from "./_lib/store.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method === "POST") {
    const { action, id } = await req.json().catch(() => ({}));
    if (action === "cancel") {
      if (!(await cancelScheduled(id))) return json({ error: "That email is no longer available to cancel." }, 409);
    }
    else if (action === "retry" || action === "sendNow") {
      const all = await getJSON("scheduled", []);
      const item = all.find((x) => x.id === id);
      if (!item) return json({ error: "That email isn't scheduled anymore." }, 404);
      item.status = "pending"; delete item.error;
      if (action === "sendNow") item.sendAt = new Date().toISOString();
      await setJSON("scheduled", all);
      if (action === "sendNow") {
        const r = await sendDue();
        if (r.failed) return json({ error: "Gmail didn't send it. It's still in your scheduled list.", items: await listScheduled() }, 502);
      }
    } else return json({ error: "Unknown action." }, 400);
  }
  return json({ items: await listScheduled() });
});

export const config = { path: "/api/scheduled" };
