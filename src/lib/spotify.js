// Spotify for the island's Music section.
//
// You log in on Spotify's own page (Authorization Code with PKCE: no password or secret ever touches this app).
// Then the Web Playback SDK turns this browser tab into a Spotify device and plays here. If the SDK can't
// connect, the same controls fall back to steering whichever Spotify app is already playing.
//
// The Client ID is a public identifier, not a secret. Tokens are kept in this browser only.
import { useSyncExternalStore } from "react";

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || "381ea2eb632c4b77b85b04cdd0b00b95";
const SCOPES = "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private user-library-read";
const AUTH = "https://accounts.spotify.com/authorize", TOKEN = "https://accounts.spotify.com/api/token", API = "https://api.spotify.com/v1";
const SDK = "https://sdk.scdn.co/spotify-player.js";
const KEY = "island-spotify", PENDING = "island-spotify-pending";
// The address Spotify sends you back to. It must be listed, exactly, in the Spotify app's settings.
const redirectUri = () => `${window.location.origin}/dashboard`;

const listeners = new Set();
// status: off (not connected) · connecting · ready (this tab is a Spotify device) · remote (controlling another device) · error
let state = { status: "off", track: null, paused: true, position: 0, duration: 0, at: 0, here: false, device: "", playlists: [], liked: [], likedLoaded: false, needsLogin: false, error: "" };
let player = null, deviceId = "", poll = 0, started = false, inited = false;

const emit = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const keep = (tokens) => { try { tokens ? localStorage.setItem(KEY, JSON.stringify(tokens)) : localStorage.removeItem(KEY); } catch {} };

/* ─────────────── logging in ─────────────── */

const random = (length) => { const bytes = crypto.getRandomValues(new Uint8Array(length)); return Array.from(bytes, (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b % 62]).join(""); };
const base64url = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

async function tokenRequest(params) {
  const res = await fetch(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: CLIENT_ID, ...params }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error_description || body.error || `Spotify refused the login (${res.status})`);
  const tokens = { access: body.access_token, refresh: body.refresh_token || params.refresh_token, expires: Date.now() + (body.expires_in || 3600) * 1000 };
  keep(tokens);
  return tokens;
}

async function accessToken() {
  let tokens = saved();
  if (!tokens) throw new Error("Not connected to Spotify");
  if (tokens.expires - Date.now() < 60_000) tokens = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refresh });
  return tokens.access;
}

// Step 1: send the browser to Spotify's login page.
async function login() {
  const verifier = random(64), stamp = random(16);
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  try { sessionStorage.setItem(PENDING, JSON.stringify({ verifier, stamp })); } catch {}
  const url = new URL(AUTH);
  url.search = new URLSearchParams({ client_id: CLIENT_ID, response_type: "code", redirect_uri: redirectUri(), scope: SCOPES, state: stamp, code_challenge_method: "S256", code_challenge: challenge }).toString();
  window.location.assign(url.toString());
}

// Step 2: Spotify sends the browser back with ?code=…; trade it for tokens and tidy the address bar.
// This runs the moment the app loads, before any screen (setup, intro) can navigate away and lose the code.
async function finishLogin() {
  const query = new URLSearchParams(window.location.search);
  const code = query.get("code"), stamp = query.get("state"), denied = query.get("error");
  let pending = null;
  try { pending = JSON.parse(sessionStorage.getItem(PENDING)); } catch {}
  if (!pending || (!code && !denied) || stamp !== pending.stamp) return; // not our redirect
  try { sessionStorage.removeItem(PENDING); } catch {}
  window.history.replaceState(window.history.state, "", window.location.pathname);
  if (denied) throw new Error("Spotify login was cancelled.");
  await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: pending.verifier });
}
const landed = typeof window === "undefined" ? Promise.resolve() : finishLogin().then(() => "", (error) => error.message);

/* ─────────────── talking to Spotify ─────────────── */

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}${path}`, { method, headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) { keep(null); stop(); emit({ status: "off", error: "Spotify logged you out. Connect again." }); throw new Error("logged out"); }
  if (res.status === 204 || res.status === 202) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Spotify said no (${res.status})`);
  return data;
}

const trackFrom = (t) => (t ? { title: t.name, artist: (t.artists || []).map((a) => a.name).join(", "), cover: t.album?.images?.[0]?.url || "", id: t.uri } : null);
const fail = (error) => { if (error.message !== "logged out") emit({ error: /premium/i.test(error.message) ? "Spotify needs a Premium account for this." : /no active device/i.test(error.message) ? "Nothing is playing yet. Pick a playlist, or start a song in a Spotify app." : error.message }); };

// What is playing on the account right now, on any device.
async function refresh() {
  try {
    const now = await api("/me/player");
    if (!now) { if (!state.here) emit({ track: null, paused: true, device: "" }); return; }
    const here = Boolean(deviceId) && now.device?.id === deviceId;
    if (here && player) return; // the SDK reports this tab's own playback more precisely
    emit({ track: trackFrom(now.item), paused: !now.is_playing, position: now.progress_ms || 0, duration: now.item?.duration_ms || 0, at: Date.now(), here: false, device: now.device?.name || "" });
  } catch (error) { fail(error); }
}

async function loadPlaylists() {
  try {
    const lists = await api("/me/playlists?limit=20");
    emit({ playlists: (lists?.items || []).filter(Boolean).map((p) => ({ uri: p.uri, name: p.name, cover: p.images?.[0]?.url || "" })) });
  } catch (error) { fail(error); }
}

// Liked songs need the "user-library-read" permission. A login from before that was added gets a 403 here,
// and the Music section then offers to reconnect.
async function loadLiked() {
  try {
    const res = await fetch(`${API}/me/tracks?limit=50`, { headers: { authorization: `Bearer ${await accessToken()}` } });
    if (res.status === 403 || res.status === 401) { emit({ needsLogin: true, likedLoaded: true }); return; }
    const page = await res.json();
    if (!res.ok) throw new Error(page?.error?.message || `Spotify said no (${res.status})`);
    emit({ liked: (page.items || []).map((row) => trackFrom(row.track)).filter(Boolean), likedLoaded: true, needsLogin: false });
  } catch (error) { emit({ likedLoaded: true }); fail(error); }
}

function loadSdk() {
  return new Promise((resolve, reject) => {
    if (window.Spotify?.Player) { resolve(); return; }
    const earlier = window.onSpotifyWebPlaybackSDKReady;
    window.onSpotifyWebPlaybackSDKReady = () => { earlier?.(); resolve(); };
    if (!document.querySelector(`script[src="${SDK}"]`)) {
      const script = document.createElement("script");
      script.src = SDK; script.async = true;
      script.onerror = () => reject(new Error("Couldn't load Spotify's player."));
      document.head.appendChild(script);
    }
    setTimeout(() => reject(new Error("Spotify's player took too long to load.")), 15000);
  });
}

// Turns this tab into a Spotify device. Resolves true once Spotify says it is ready.
async function startPlayer() {
  await loadSdk();
  player = new window.Spotify.Player({ name: "Outreach Dashboard", volume: 0.8, enableMediaSession: true, getOAuthToken: (give) => { accessToken().then(give).catch(() => {}); } });
  const ready = new Promise((resolve) => {
    player.addListener("ready", ({ device_id }) => { deviceId = device_id; resolve(true); });
    setTimeout(() => resolve(false), 12000); // some development-mode apps never get an answer here
  });
  player.addListener("not_ready", () => { deviceId = ""; emit({ status: "remote", here: false }); });
  player.addListener("player_state_changed", (s) => {
    if (!s) { emit({ here: false }); refresh(); return; }
    const t = s.track_window?.current_track;
    emit({ here: true, device: "This browser", track: trackFrom(t), paused: s.paused, position: s.position, duration: s.duration || t?.duration_ms || 0, at: Date.now(), error: "" });
  });
  player.addListener("account_error", () => emit({ error: "Spotify needs a full Premium account to play in the browser. You can still control your Spotify app from here." }));
  player.addListener("authentication_error", ({ message }) => emit({ error: message }));
  player.addListener("initialization_error", () => emit({ error: "This browser can't play Spotify here. You can still control your Spotify app." }));
  player.addListener("playback_error", ({ message }) => emit({ error: message }));
  player.addListener("autoplay_failed", () => emit({ error: "The browser blocked playback. Press play." }));
  const connected = await Promise.race([player.connect(), new Promise((resolve) => setTimeout(() => resolve(false), 12000))]);
  return connected ? ready : false;
}

async function start() {
  if (started) return;
  started = true;
  emit({ status: "connecting", error: "" });
  let here = false;
  try { here = await startPlayer(); } catch (error) { emit({ error: error.message }); }
  emit({ status: here ? "ready" : "remote" });
  refresh(); loadPlaylists(); loadLiked();
  clearInterval(poll);
  poll = setInterval(() => { if (!document.hidden) refresh(); }, 6000);
}

function stop() {
  clearInterval(poll); poll = 0; started = false;
  try { player?.disconnect(); } catch {}
  player = null; deviceId = "";
}

// Controls go to this tab's own player when it is the one playing, otherwise to Spotify's servers.
const mine = () => player && state.here;
const act = (run) => Promise.resolve().then(run).then(() => { if (!mine()) setTimeout(refresh, 400); }).catch(fail);

export const spotify = {
  // Called once when the dashboard loads: finish a login in progress, or resume a saved one.
  async init() {
    if (inited) return;
    inited = true;
    const problem = await landed;
    if (problem) { emit({ status: "error", error: problem }); return; }
    if (saved()) start();
  },
  connect() { emit({ error: "" }); login().catch((error) => emit({ status: "error", error: error.message })); },
  disconnect() { stop(); keep(null); emit({ status: "off", track: null, paused: true, here: false, device: "", playlists: [], liked: [], likedLoaded: false, needsLogin: false, error: "" }); },
  // Must run inside a click: browsers only allow sound that a click started.
  toggle() {
    player?.activateElement?.();
    return act(() => {
      if (mine()) return player.togglePlay();
      if (state.track && !state.paused) return api("/me/player/pause", { method: "PUT" });
      if (state.track) return api("/me/player/play", { method: "PUT" });
      if (deviceId) return api("/me/player", { method: "PUT", body: { device_ids: [deviceId], play: true } }); // bring the last session here
      throw new Error("No active device");
    });
  },
  next() { return act(() => (mine() ? player.nextTrack() : api("/me/player/next", { method: "POST" }))); },
  prev() { return act(() => (mine() ? player.previousTrack() : api("/me/player/previous", { method: "POST" }))); },
  seek(seconds) {
    const ms = Math.max(0, Math.round(seconds * 1000));
    emit({ position: ms, at: Date.now() });
    return act(() => (mine() ? player.seek(ms) : api(`/me/player/seek?position_ms=${ms}`, { method: "PUT" })));
  },
  // Play a playlist: in this tab when it is a device, otherwise on whatever is already active.
  play(uri) {
    player?.activateElement?.();
    return act(() => api(`/me/player/play${deviceId ? `?device_id=${deviceId}` : ""}`, { method: "PUT", body: { context_uri: uri } }));
  },
  // Play your Liked songs from the one you clicked, carrying on down the list.
  playLiked(index) {
    player?.activateElement?.();
    return act(() => api(`/me/player/play${deviceId ? `?device_id=${deviceId}` : ""}`, { method: "PUT", body: { uris: state.liked.map((song) => song.id), offset: { position: index } } }));
  },
  // Move what's playing elsewhere into this tab.
  playHere() { player?.activateElement?.(); return act(() => api("/me/player", { method: "PUT", body: { device_ids: [deviceId], play: true } })); },
  pause() { if (state.track && !state.paused) spotify.toggle(); },
};

export const useSpotify = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
// Seconds into the song right now: Spotify reports a position and a time, so we count forward from there.
export const spotifySeconds = (s) => Math.min(s.duration, s.position + (s.paused ? 0 : Date.now() - s.at)) / 1000;
