// The finished deck for a pitch (PDF or PowerPoint, up to 5 MB).
// GET    /api/pitch-deck?id=…            → the file (opens in the browser for PDFs)
// POST   /api/pitch-deck?id=…&name=…     → upload; body is the raw file
// DELETE /api/pitch-deck?id=…            → remove it
import { protect } from "./_lib/http.mjs";
import { DECK_TYPES, MAX_DECK, deckKind, listPitches, setDeck } from "./_lib/pitches.mjs";
import { json } from "./_lib/session.mjs";
import { getBytes, remove, setBytes } from "./_lib/store.mjs";

export default protect(async (req) => {
  const url = new URL(req.url);
  const id = (url.searchParams.get("id") || "").slice(0, 60);
  if (!id || !(await listPitches()).some((p) => p.id === id)) return json({ error: "That pitch doesn't exist anymore." }, 404);
  const key = `decks/${id}`;

  if (req.method === "GET") {
    const file = await getBytes(key);
    if (!file) return json({ error: "No deck uploaded for this pitch." }, 404);
    const { name = "deck", kind = "pdf" } = file.metadata || {};
    const safe = String(name).replace(/[^\w.\- ]/g, "_");
    return new Response(file.data, { headers: {
      "content-type": DECK_TYPES[kind] || "application/octet-stream",
      "content-disposition": `${kind === "pdf" ? "inline" : "attachment"}; filename="${safe}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN", // shown inside the Stock deck page
      "content-security-policy": "frame-ancestors 'self'",
    } });
  }

  if (req.method === "DELETE") {
    await remove(key).catch(() => {});
    return json({ ok: true, pitch: await setDeck(id, null) });
  }

  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const name = (url.searchParams.get("name") || "deck").slice(0, 120);
  const bytes = await req.arrayBuffer();
  if (!bytes.byteLength) return json({ error: "That file is empty." }, 400);
  if (bytes.byteLength > MAX_DECK) return json({ error: "Decks can be up to 5 MB. Try exporting a smaller PDF." }, 413);
  const kind = deckKind(bytes, name);
  if (!kind) return json({ error: "Upload a PDF or a PowerPoint (.pptx) file." }, 400);
  await setBytes(key, bytes, { name, kind });
  const deck = { name, kind, size: bytes.byteLength, uploadedAt: new Date().toISOString() };
  return json({ ok: true, pitch: await setDeck(id, deck) });
});

export const config = { path: "/api/pitch-deck" };
