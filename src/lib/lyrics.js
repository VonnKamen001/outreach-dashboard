// Lyrics for the song playing in the island, from Musixmatch through /api/lyrics.
// Each song is looked up once per visit; switching back to a song doesn't ask again.
import { useEffect, useState } from "react";
import { api } from "./api.js";

const cache = new Map();
const keyOf = (song) => `${song.title}\u0000${song.artist || ""}`.toLowerCase();

export function useLyrics(song, on) {
  const id = song?.title ? keyOf(song) : "";
  const [state, setState] = useState(() => (id && cache.get(id)) || { status: "idle" });
  useEffect(() => {
    if (!on || !id) { setState({ status: "idle" }); return; }
    const saved = cache.get(id);
    if (saved) { setState(saved); return; }
    let live = true;
    setState({ status: "loading" });
    api.lyrics(song.title, song.artist || "")
      .then((r) => {
        const next = r.found ? { status: "found", ...r } : { status: "none", reason: r.reason };
        cache.set(id, next);
        if (live) setState(next);
      })
      .catch((e) => {
        // A missing key or a used-up limit isn't remembered, so adding a key works without a reload.
        if (live) setState({ status: e.code === "no_key" ? "no_key" : "error", error: e.message });
      });
    return () => { live = false; };
  }, [on, id]);
  return state;
}

// Forget everything looked up so far, e.g. after a key is added in Settings.
export const forgetLyrics = () => cache.clear();
