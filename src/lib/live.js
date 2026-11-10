// Live data for the Hobbies pages: small fetch helper with a 15-minute cache, plus Open-Meteo URL builders.
import { useCallback, useEffect, useRef, useState } from "react";

const TTL = 15 * 60 * 1000;
const mem = new Map();

function cacheGet(url) {
  const hit = mem.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  try {
    const raw = JSON.parse(sessionStorage.getItem(`live:${url}`) || "null");
    if (raw && Date.now() - raw.at < TTL) { mem.set(url, raw); return raw.data; }
  } catch {}
  return null;
}
function cacheSet(url, data) {
  const v = { at: Date.now(), data };
  mem.set(url, v);
  try { sessionStorage.setItem(`live:${url}`, JSON.stringify(v)); } catch {}
}

export async function getLive(url, { fresh = false } = {}) {
  if (!fresh) { const c = cacheGet(url); if (c) return c; }
  const res = await fetch(url, { credentials: url.startsWith("/") ? "same-origin" : "omit" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(typeof body.error === "string" ? body.error : body.reason || `Couldn't load live data (${res.status}).`);
  cacheSet(url, body);
  return body;
}

// Loads every url in `urls` (an object of name → url, falsy urls skipped). Returns { data, error, loading, refresh, at }.
export function useLive(urls) {
  const key = JSON.stringify(urls);
  const [state, setState] = useState({ data: null, error: "", loading: true, at: null });
  const seq = useRef(0);
  const load = useCallback(async (fresh = false) => {
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: "" }));
    const entries = Object.entries(JSON.parse(key)).filter(([, u]) => u);
    const results = await Promise.allSettled(entries.map(([, u]) => getLive(u, { fresh })));
    if (n !== seq.current) return;
    const data = {}; const errors = [];
    results.forEach((r, i) => { if (r.status === "fulfilled") data[entries[i][0]] = r.value; else errors.push(r.reason?.message); });
    setState({ data, error: errors[0] || "", loading: false, at: new Date() });
  }, [key]);
  useEffect(() => { load(); }, [load]);
  return { ...state, refresh: () => load(true) };
}

const TZ = "America/Los_Angeles";
const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null)).toString();

export const meteo = {
  weather: ({ lat, lon, elevation, hourly, daily, days = 3, current }) =>
    `https://api.open-meteo.com/v1/forecast?${q({ latitude: lat, longitude: lon, elevation, hourly: hourly?.join(","), daily: daily?.join(","), current: current?.join(","), forecast_days: days, timezone: TZ, temperature_unit: "fahrenheit", wind_speed_unit: "mph", precipitation_unit: "inch" })}`,
  marine: ({ lat, lon, hourly, current, days = 3 }) =>
    `https://marine-api.open-meteo.com/v1/marine?${q({ latitude: lat, longitude: lon, hourly: hourly?.join(","), current: current?.join(","), forecast_days: days, timezone: TZ, length_unit: "imperial", temperature_unit: "fahrenheit" })}`,
  air: ({ lat, lon, hourly, current, days = 2 }) =>
    `https://air-quality-api.open-meteo.com/v1/air-quality?${q({ latitude: lat, longitude: lon, hourly: hourly?.join(","), current: current?.join(","), forecast_days: days, timezone: TZ })}`,
};
export const feeds = {
  tides: (station) => `/api/feeds?kind=tides&station=${station}`,
  teams: (league) => `/api/feeds?kind=teams&league=${league}`,
  schedule: (league, team) => `/api/feeds?kind=schedule&league=${league}&team=${team}`,
};

/* small helpers shared by the pages */
export const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const compass = (deg) => (deg == null ? "" : COMPASS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16]);
export const round = (v, d = 0) => (v == null || Number.isNaN(v) ? null : Number(v.toFixed(d)));
// Index of the hourly slot for "now" in an Open-Meteo hourly time array (local times, no zone).
export function nowIndex(times = []) {
  const now = new Date();
  const stamp = `${now.toLocaleDateString("en-CA", { timeZone: TZ })}T${String(Number(now.toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24).padStart(2, "0")}:00`;
  const i = times.indexOf(stamp);
  return i >= 0 ? i : Math.max(0, times.findIndex((t) => t > stamp) - 1);
}
export const hourLabel = (t) => { const h = Number(t.slice(11, 13)); return h === 0 ? "12AM" : h === 12 ? "12PM" : h < 12 ? `${h}AM` : `${h - 12}PM`; };
export const dayLabel = (t) => new Date(`${t.slice(0, 10)}T12:00`).toLocaleDateString("en-US", { weekday: "short" });
export const clock = (t) => (t ? new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "—");

// Moon phase (0 new → 0.5 full → 1 new), good to about a day.
export function moonPhase(d = new Date()) {
  const synodic = 29.530588853;
  const ref = Date.UTC(2000, 0, 6, 18, 14);
  const p = (((d.getTime() - ref) / 864e5) % synodic + synodic) % synodic / synodic;
  const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return { phase: p, name: names[Math.round(p * 8) % 8], lit: Math.round((1 - Math.cos(2 * Math.PI * p)) / 2 * 100) };
}
export const oddsFeed = (league) => `/api/feeds?kind=odds&league=${league}`;
export const maxprepsFeed = (url) => { try { return `/api/feeds?kind=maxpreps&path=${encodeURIComponent(new URL(url).pathname)}`; } catch { return null; } };
