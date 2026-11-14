// The island's music player. It plays audio files you add from this device: nothing is uploaded.
// The files are kept in the browser's own storage (IndexedDB) so your list survives a reload,
// and one <audio> element lives outside React so a song keeps playing as you move between pages.
import { useSyncExternalStore } from "react";

const DB = "island-music", STORE = "tracks", LIMIT = 80;
const listeners = new Set();
let state = { tracks: [], index: -1, playing: false, time: 0, duration: 0, error: "", ready: false };
let audio = null, currentUrl = "", loadedId = null;

const emit = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/* ─────────────── storage ─────────────── */

function db() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("no storage")); return; }
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: "id" });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
async function store(mode, run) {
  const d = await db();
  try {
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { d.close(); }
}

/* ─────────────── tags ───────────────
   Reads the title, artist and cover picture from an MP3's ID3v2 tag. Other formats fall back to the file name. */

const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
function text(bytes) {
  if (!bytes.length) return "";
  const enc = bytes[0], body = bytes.subarray(1);
  const label = enc === 1 ? "utf-16" : enc === 2 ? "utf-16be" : enc === 3 ? "utf-8" : "iso-8859-1";
  try { return new TextDecoder(label).decode(body).replace(/\0+$/g, "").split("\0")[0].trim(); } catch { return ""; }
}
function picture(bytes) {
  const enc = bytes[0];
  let i = 1;
  while (i < bytes.length && bytes[i]) i++;
  const mime = new TextDecoder("iso-8859-1").decode(bytes.subarray(1, i)) || "image/jpeg";
  i += 2; // the terminator and the picture type
  const wide = enc === 1 || enc === 2;
  while (i < bytes.length - 1 && (wide ? bytes[i] || bytes[i + 1] : bytes[i])) i += wide ? 2 : 1;
  i += wide ? 2 : 1;
  return i < bytes.length ? new Blob([bytes.subarray(i)], { type: mime.includes("/") ? mime : `image/${mime}` }) : null;
}
async function readTags(file) {
  const out = { title: "", artist: "", cover: null };
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return out; // "ID3"
    const version = head[3], size = Math.min(syncsafe(head, 6), 4 * 1024 * 1024);
    if (version < 3) return out;
    const tag = new Uint8Array(await file.slice(10, 10 + size).arrayBuffer());
    for (let i = 0; i + 10 <= tag.length;) {
      const id = String.fromCharCode(tag[i], tag[i + 1], tag[i + 2], tag[i + 3]);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const length = version === 4 ? syncsafe(tag, i + 4) : (tag[i + 4] << 24) | (tag[i + 5] << 16) | (tag[i + 6] << 8) | tag[i + 7];
      if (length <= 0 || i + 10 + length > tag.length) break;
      const body = tag.subarray(i + 10, i + 10 + length);
      if (id === "TIT2") out.title = text(body);
      else if (id === "TPE1") out.artist = text(body);
      else if (id === "APIC" && !out.cover) out.cover = picture(body);
      i += 10 + length;
    }
  } catch {}
  return out;
}
const fromName = (name) => name.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").replace(/^\d+[\s.-]+/, "").trim() || name;

/* ─────────────── playback ─────────────── */

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "metadata";
  audio.addEventListener("timeupdate", () => emit({ time: audio.currentTime }));
  audio.addEventListener("durationchange", () => emit({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 }));
  audio.addEventListener("play", () => emit({ playing: true, error: "" }));
  audio.addEventListener("pause", () => emit({ playing: false }));
  audio.addEventListener("ended", () => music.next(true));
  audio.addEventListener("error", () => { if (audio.src) emit({ playing: false, error: "This file couldn't be played. Try an MP3, M4A or WAV." }); });
  return audio;
}

async function load(index, autoplay) {
  const track = state.tracks[index];
  if (!track) return;
  const el = element();
  if (loadedId !== track.id) {
    const row = await store("readonly", (s) => s.get(track.id)).catch(() => null);
    if (!row?.file) { emit({ error: "That song is no longer saved on this device." }); return; }
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(row.file);
    loadedId = track.id;
    el.src = currentUrl;
    emit({ index, time: 0, duration: 0, error: "" });
  } else emit({ index });
  describe(track);
  if (autoplay) el.play().catch(() => emit({ playing: false }));
}

// Tells the operating system what is playing, so the keyboard's media keys and the lock screen work.
function describe(track) {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new window.MediaMetadata({ title: track.title, artist: track.artist || "", artwork: track.coverUrl ? [{ src: track.coverUrl }] : [] });
    navigator.mediaSession.setActionHandler("play", () => music.toggle(true));
    navigator.mediaSession.setActionHandler("pause", () => music.toggle(false));
    navigator.mediaSession.setActionHandler("nexttrack", () => music.next());
    navigator.mediaSession.setActionHandler("previoustrack", () => music.prev());
  } catch {}
}

const withCover = (row) => ({ id: row.id, title: row.title, artist: row.artist, coverUrl: row.cover ? URL.createObjectURL(row.cover) : "" });

export const music = {
  async init() {
    if (state.ready) return;
    try {
      const rows = (await store("readonly", (s) => s.getAll())) || [];
      rows.sort((a, b) => a.added - b.added);
      emit({ tracks: rows.map(withCover), index: rows.length ? 0 : -1, ready: true });
    } catch { emit({ ready: true }); }
  },
  async add(files) {
    const picked = [...files].filter((f) => f.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus)$/i.test(f.name));
    if (!picked.length) { emit({ error: "Those aren't audio files." }); return 0; }
    const room = LIMIT - state.tracks.length;
    const added = [];
    for (const file of picked.slice(0, Math.max(0, room))) {
      const tags = await readTags(file);
      const row = { id: uid(), added: Date.now() + added.length, file, title: tags.title || fromName(file.name), artist: tags.artist, cover: tags.cover };
      try { await store("readwrite", (s) => s.put(row)); added.push(withCover(row)); }
      catch { emit({ error: "This browser ran out of room to keep more songs." }); break; }
    }
    if (added.length) {
      const first = state.tracks.length;
      emit({ tracks: [...state.tracks, ...added], error: picked.length > room ? `Kept the first ${added.length}; the list holds ${LIMIT} songs.` : "" });
      if (state.index < 0) await load(0, false);            // first songs: line the first one up, ready to play
      else if (!state.playing) await load(first, false);    // otherwise jump to the first new one
    }
    return added.length;
  },
  toggle(play) {
    if (state.index < 0) return;
    const el = element();
    const want = play ?? el.paused;
    if (!el.src) { load(state.index, want); return; }
    if (want) el.play().catch(() => emit({ playing: false })); else el.pause();
  },
  play(index) { load(index, true); },
  next(auto) {
    if (!state.tracks.length) return;
    const last = state.index >= state.tracks.length - 1;
    if (auto && last) { element().pause(); load(0, false); return; } // stop at the end of the list
    load(last ? 0 : state.index + 1, true);
  },
  prev() {
    if (!state.tracks.length) return;
    const el = element();
    if (el.currentTime > 3) { el.currentTime = 0; return; }
    load(state.index <= 0 ? state.tracks.length - 1 : state.index - 1, state.playing);
  },
  seek(seconds) { if (audio && Number.isFinite(seconds)) { audio.currentTime = seconds; emit({ time: seconds }); } },
  async remove(id) {
    const at = state.tracks.findIndex((t) => t.id === id);
    if (at < 0) return;
    await store("readwrite", (s) => s.delete(id)).catch(() => {});
    if (state.tracks[at].coverUrl) URL.revokeObjectURL(state.tracks[at].coverUrl);
    const tracks = state.tracks.filter((t) => t.id !== id);
    if (id === loadedId) {
      audio?.pause(); if (audio) audio.removeAttribute("src");
      loadedId = null;
      emit({ tracks, index: tracks.length ? Math.min(at, tracks.length - 1) : -1, playing: false, time: 0, duration: 0 });
    } else emit({ tracks, index: at < state.index ? state.index - 1 : state.index });
  },
};

export const useMusic = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
export const songTime = (seconds) => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, "0")}`;
