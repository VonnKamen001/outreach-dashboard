// Island plumbing: sound effects, the focus timer, and a small spring for the morph.
// Nothing here renders; components/Island.jsx is the UI.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const read = (key, fallback) => { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

/* ─────────────── sound ───────────────
   Every effect is synthesised with Web Audio, so there are no audio files to load.
   Off until the user turns it on; the choice is remembered on this device. */

const soundListeners = new Set();
let soundOn = read("island-sound", false) === true;
let audio = null, master = null, lastPlayed = { name: "", at: 0 };

function context() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audio) {
    audio = new AC();
    master = audio.createGain();
    master.gain.value = 0.55;
    master.connect(audio.destination);
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  return audio;
}

// One soft note: frequency glides from `from` to `to`, volume rises fast and falls away.
function tone(ac, { from, to = from, at = 0, length = 0.09, volume = 0.06, type = "sine" }) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// A tiny burst of filtered noise: the "key travel" part of a click.
function tick(ac, { at = 0, length = 0.018, volume = 0.05, pitch = 2400 }) {
  const t = ac.currentTime + at;
  const frames = Math.max(1, Math.floor(ac.sampleRate * length));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
  src.buffer = buffer;
  filter.type = "bandpass"; filter.frequency.value = pitch; filter.Q.value = 0.9;
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

const SOUNDS = {
  tap: (ac) => { tick(ac, {}); tone(ac, { from: 1500, to: 1050, length: 0.03, volume: 0.022 }); },
  open: (ac) => { tick(ac, { pitch: 1800, volume: 0.035 }); tone(ac, { from: 300, to: 640, length: 0.13, volume: 0.07 }); tone(ac, { from: 900, to: 1280, at: 0.03, length: 0.1, volume: 0.018 }); },
  close: (ac) => { tone(ac, { from: 560, to: 250, length: 0.11, volume: 0.06 }); tick(ac, { at: 0.07, pitch: 1300, volume: 0.03 }); },
  switch: (ac) => { tick(ac, { pitch: 2800, volume: 0.03 }); tone(ac, { from: 760, to: 940, length: 0.06, volume: 0.035 }); },
  success: (ac) => { tone(ac, { from: 660, length: 0.12, volume: 0.05 }); tone(ac, { from: 990, at: 0.085, length: 0.2, volume: 0.05 }); },
  error: (ac) => { tone(ac, { from: 230, to: 180, length: 0.16, volume: 0.06, type: "triangle" }); tone(ac, { from: 172, at: 0.11, length: 0.16, volume: 0.045, type: "triangle" }); },
  done: (ac) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, { from: f, at: i * 0.11, length: 0.32, volume: 0.05 })); },
};

export function playSound(name) {
  if (!soundOn || !SOUNDS[name]) return;
  const now = performance.now();
  if (lastPlayed.name === name && now - lastPlayed.at < 45) return;
  // A plain click right after a richer sound would muddy it.
  if (name === "tap" && now - lastPlayed.at < 60) return;
  const ac = context();
  if (!ac) return;
  lastPlayed = { name, at: now };
  try { SOUNDS[name](ac); } catch {}
}

export function setSound(on) {
  soundOn = Boolean(on);
  write("island-sound", soundOn);
  if (soundOn) playSound("success");
  soundListeners.forEach((fn) => fn());
}

export const soundSupported = () => typeof window !== "undefined" && Boolean(window.AudioContext || window.webkitAudioContext);
export const useSound = () => useSyncExternalStore((fn) => { soundListeners.add(fn); return () => soundListeners.delete(fn); }, () => soundOn, () => false);

// While sound is on, every button and link on the dashboard gets a quiet click.
// Elements that play their own sound mark themselves with data-snd.
export function useClickSounds(enabled) {
  useEffect(() => {
    if (!enabled) return;
    const down = (event) => {
      if (!(event.target instanceof Element) || event.button > 0) return;
      const own = event.target.closest("[data-snd]");
      if (own) { if (own.dataset.snd !== "none") playSound(own.dataset.snd); return; }
      if (event.target.closest("button, a, summary, [role='button'], [role='tab'], input[type='checkbox'], input[type='radio'], select")) playSound("tap");
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [enabled]);
}

export function releaseAudio() {
  if (audio) { audio.close().catch(() => {}); audio = null; master = null; }
}

/* ─────────────── focus timer ───────────────
   Kept outside React so it survives page changes, and saved so a reload doesn't lose it. */

const FOCUS_KEY = "island-focus";
const today = () => new Date().toDateString();
const focusListeners = new Set(), doneListeners = new Set();
let focus = { minutes: 25, endsAt: null, left: null, day: today(), sessions: 0, ...read(FOCUS_KEY, {}) };
if (focus.day !== today()) focus = { ...focus, day: today(), sessions: 0 };
let doneTimer = null;

function commit(next) {
  focus = next;
  write(FOCUS_KEY, focus);
  clearTimeout(doneTimer);
  if (focus.endsAt) doneTimer = setTimeout(finish, Math.max(0, focus.endsAt - Date.now()));
  focusListeners.forEach((fn) => fn());
}

function finish() {
  if (!focus.endsAt) return;
  const minutes = focus.minutes;
  const day = today();
  commit({ ...focus, endsAt: null, left: null, day, sessions: (focus.day === day ? focus.sessions : 0) + 1 });
  doneListeners.forEach((fn) => fn(minutes));
}

// A session that ended while the tab was closed still counts, quietly.
if (focus.endsAt && focus.endsAt <= Date.now()) commit({ ...focus, endsAt: null, left: null, sessions: focus.sessions + 1 });
else if (focus.endsAt) doneTimer = setTimeout(finish, focus.endsAt - Date.now());

export const focusTimer = {
  start: () => commit({ ...focus, endsAt: Date.now() + (focus.left ?? focus.minutes * 60) * 1000, left: null }),
  pause: () => { if (focus.endsAt) commit({ ...focus, left: Math.max(1, Math.round((focus.endsAt - Date.now()) / 1000)), endsAt: null }); },
  reset: () => commit({ ...focus, endsAt: null, left: null }),
  setMinutes: (minutes) => commit({ ...focus, minutes: Math.min(60, Math.max(5, Math.round(minutes))), endsAt: null, left: null }),
  onDone: (fn) => { doneListeners.add(fn); return () => doneListeners.delete(fn); },
};

// state: "idle" | "running" | "paused"; `left` is seconds remaining; `progress` runs 0 → 1.
export function useFocus() {
  const f = useSyncExternalStore((fn) => { focusListeners.add(fn); return () => focusListeners.delete(fn); }, () => focus, () => focus);
  const [, tickNow] = useState(0);
  useEffect(() => {
    if (!f.endsAt) return;
    const id = setInterval(() => tickNow((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [f.endsAt]);
  const total = f.minutes * 60;
  const left = f.endsAt ? Math.max(0, Math.ceil((f.endsAt - Date.now()) / 1000)) : f.left ?? total;
  return {
    state: f.endsAt ? "running" : f.left != null ? "paused" : "idle",
    minutes: f.minutes, left, total, endsAt: f.endsAt,
    progress: total ? 1 - left / total : 0,
    sessions: f.day === today() ? f.sessions : 0,
  };
}

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/* ─────────────── motion ─────────────── */

export function useReducedMotionPref() {
  const [reduced, setReduced] = useState(() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } });
  useEffect(() => {
    let query;
    try { query = matchMedia("(prefers-reduced-motion: reduce)"); } catch { return; }
    const change = () => setReduced(query.matches);
    query.addEventListener?.("change", change);
    return () => query.removeEventListener?.("change", change);
  }, []);
  return reduced;
}

// Springs a set of numbers toward `target` and hands each frame to `apply`, without re-rendering.
// Interruptible: a new target picks up from the current position and speed.
export function useSpringValues(target, apply, { stiffness = 330, damping = 27, instant = false } = {}) {
  const now = useRef(null), speed = useRef({}), goal = useRef(target), frame = useRef(0), paint = useRef(apply);
  paint.current = apply;
  const key = JSON.stringify(target);

  useEffect(() => {
    goal.current = target;
    if (now.current == null || instant) {
      cancelAnimationFrame(frame.current); frame.current = 0;
      now.current = { ...target }; speed.current = {};
      paint.current(now.current);
      return;
    }
    if (frame.current) return;
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(0.032, (t - last) / 1000); last = t;
      let moving = false;
      // two half-steps keep stiff springs stable on slow frames
      for (let pass = 0; pass < 2; pass++) {
        for (const k of Object.keys(goal.current)) {
          const x = now.current[k] ?? goal.current[k], v = speed.current[k] || 0;
          const a = -stiffness * (x - goal.current[k]) - damping * v;
          const nv = v + a * (dt / 2);
          now.current[k] = x + nv * (dt / 2);
          speed.current[k] = nv;
        }
      }
      for (const k of Object.keys(goal.current)) {
        if (Math.abs(now.current[k] - goal.current[k]) > 0.2 || Math.abs(speed.current[k]) > 4) moving = true;
      }
      if (!moving) { now.current = { ...goal.current }; speed.current = {}; }
      paint.current(now.current);
      frame.current = moving ? requestAnimationFrame(step) : 0;
    };
    frame.current = requestAnimationFrame(step);
  }, [key, instant]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
}
