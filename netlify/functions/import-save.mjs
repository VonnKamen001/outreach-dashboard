// POST /api/import/save {threadIds:[…]} → imports up to 15 threads per call.
// POST /api/import/save {action:"clear"} → removes everything that was imported.
import { clearImported, importThreads } from "./_lib/emails.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  if (body.action === "clear") return json(await clearImported());
  if (!Array.isArray(body.threadIds) || !body.threadIds.length) return json({ error: "Pick at least one email to import." }, 400);
  return json(await importThreads(body.threadIds.slice(0, 15)));
});

export const config = { path: "/api/import/save" };
