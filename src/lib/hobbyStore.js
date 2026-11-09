// Saved choices for a hobby page (spot, trails, teams, workout log). Loads once, saves on change.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

export function useHobbyData(id, fallback) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const fb = useRef(fallback);
  useEffect(() => {
    let live = true;
    api.hobbyData(id).then((r) => { if (live) setData({ ...fb.current, ...(r.data || {}) }); }).catch((e) => { if (live) { setError(e.message); setData(fb.current); } });
    return () => { live = false; };
  }, [id]);
  const cur = useRef(null);
  cur.current = data;
  const save = useCallback(async (patch) => {
    const next = { ...cur.current, ...patch };
    cur.current = next;
    setData(next);
    try { await api.saveHobby(id, next); setError(""); } catch (e) { setError(e.message); }
  }, [id]);
  return [data, save, error];
}
