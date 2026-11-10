// Saved choices for each hobby page (your surf spot, trails, teams, workout log…).
// GET /api/hobby?id=surfing → { data }      POST /api/hobby?id=surfing { data } → saves it (up to 60 KB)
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { getJSON, setJSON } from "./_lib/store.mjs";

const IDS = ["stocks", "surfing", "hiking", "snow", "golf", "fishing", "fitness", "sports", "school", "betting", "crypto"];
const MAX = 60 * 1024;

export default protect(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!IDS.includes(id)) return json({ error: "Unknown hobby." }, 400);
  const key = `hobby/${id}`;
  if (req.method === "GET") return json({ data: await getJSON(key, null) });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const text = await req.text();
  if (text.length > MAX) return json({ error: "That's more than this page can save. Try removing some older entries." }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: "Bad request." }, 400); }
  if (!body || typeof body.data !== "object") return json({ error: "Nothing to save." }, 400);
  await setJSON(key, body.data);
  return json({ ok: true, data: body.data });
});

export const config = { path: "/api/hobby" };
