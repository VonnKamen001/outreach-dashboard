// GET /api/lyrics?title=…&artist=… → lyrics for the song playing in the island, from Musixmatch.
//   200 { found: true, text, partial, copyright, pixel }   lyrics to show
//   200 { found: false, reason: "not_found" | "instrumental" | "restricted" }
//   409 { code: "no_key" }   no Musixmatch key saved yet (Settings → Other connections)
//   502 { code: "bad_key" | "limit" | "musixmatch_error" }
//
// Musixmatch licenses these lyrics. Its free key returns part of each song; a paid plan returns the
// whole song. Musixmatch asks apps to load its tracking pixel whenever lyrics are shown, so it is
// passed back for the island to load next to the lyrics.
import { getKey } from "./_lib/keys.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

const API = "https://api.musixmatch.com/ws/1.1";
const clip = (v, n) => String(v ?? "").trim().slice(0, n);
// The free key ends its text with a "not for commercial use" banner and an id: drop them, note the text is partial.
const BANNER = /\n*\s*\*{3,}[^\n]*\*{3,}[\s\S]*$/;

export default protect(async (req) => {
  const url = new URL(req.url);
  const title = clip(url.searchParams.get("title"), 200);
  const artist = clip(url.searchParams.get("artist"), 200);
  if (!title) return json({ error: "Which song?" }, 400);
  const key = await getKey("musixmatch").catch(() => null);
  if (!key) return json({ error: "Add a Musixmatch key in Settings to see lyrics.", code: "no_key" }, 409);

  const q = new URLSearchParams({ q_track: title, apikey: key, format: "json" });
  if (artist) q.set("q_artist", artist);
  let data;
  try {
    const res = await fetch(`${API}/matcher.lyrics.get?${q}`, { headers: { accept: "application/json" } });
    data = await res.json();
  } catch {
    return json({ error: "Musixmatch couldn't be reached. Try again in a minute.", code: "musixmatch_error" }, 502);
  }
  const status = data?.message?.header?.status_code;
  if (status === 401) return json({ error: "Musixmatch didn't accept the saved key. Paste it again in Settings.", code: "bad_key" }, 502);
  if (status === 402) return json({ error: "Your Musixmatch key has used today's lyrics lookups. They reset tomorrow.", code: "limit" }, 502);
  if (status === 404) return json({ found: false, reason: "not_found" });
  if (status !== 200) return json({ error: `Musixmatch had a problem (code ${status ?? "unknown"}).`, code: "musixmatch_error" }, 502);

  const l = data.message.body?.lyrics || {};
  if (l.instrumental) return json({ found: false, reason: "instrumental" });
  if (l.restricted) return json({ found: false, reason: "restricted" });
  const raw = String(l.lyrics_body || "");
  const text = raw.replace(BANNER, "").trim();
  if (!text) return json({ found: false, reason: "not_found" });
  return json({
    found: true,
    text: text.slice(0, 20000),
    partial: BANNER.test(raw),
    copyright: clip(l.lyrics_copyright, 300).replace(/\s+/g, " "),
    pixel: /^https:\/\//.test(l.pixel_tracking_url || "") ? l.pixel_tracking_url : null,
  }, 200, { "cache-control": "private, max-age=3600" });
});

export const config = { path: "/api/lyrics" };
