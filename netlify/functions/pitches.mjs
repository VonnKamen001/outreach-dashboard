// GET /api/pitches → your stock pitches.
// POST /api/pitches {action:"save", pitch} or {action:"delete", id}.
import { protect } from "./_lib/http.mjs";
import { deletePitch, listPitches, savePitch } from "./_lib/pitches.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method === "GET") return json({ pitches: await listPitches() });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  if (body.action === "save") return json({ ok: true, pitch: await savePitch(body.pitch), pitches: await listPitches() });
  if (body.action === "delete" && typeof body.id === "string") { await deletePitch(body.id); return json({ ok: true, pitches: await listPitches() }); }
  return json({ error: "Unknown action." }, 400);
});

export const config = { path: "/api/pitches" };
