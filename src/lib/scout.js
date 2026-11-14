// Scout's conversation. Kept outside React so the chat is still there after you close the island or change page.
// It lasts for the browser tab's session and is not saved anywhere else.
import { useSyncExternalStore } from "react";
import { api, DEMO } from "./api.js";
import { daysIn, todayYMD } from "./stats.js";

const KEY = "island-scout";
const listeners = new Set();
let state = { messages: [], busy: false };
try { const saved = JSON.parse(sessionStorage.getItem(KEY)); if (Array.isArray(saved)) state = { messages: saved.slice(-40), busy: false }; } catch {}

const emit = (patch) => {
  state = { ...state, ...patch };
  try { sessionStorage.setItem(KEY, JSON.stringify(state.messages.slice(-40))); } catch {}
  listeners.forEach((fn) => fn());
};

// What Scout is told about the dashboard: a compact, current picture, not the whole database.
export function snapshotOf({ stats, calendar = [], contacts = [], scheduled = [], settings }, focus) {
  const today = todayYMD();
  const person = (c) => ({ name: c.name, firm: c.firm || "", email: c.email });
  return {
    today,
    user: (settings?.name || "").trim(),
    week: { sent: stats.thisWeek.sent, goal: stats.weeklyGoal, replies: stats.thisWeek.replies, replyRate: stats.thisWeek.replyRate, calls: stats.thisWeek.calls },
    typicalReplyHours: stats.medianResponseHours ?? null,
    needReply: stats.owe.slice(0, 15).map((c) => ({ ...person(c), days: daysIn(c.lastThread?.at), canDraft: Boolean(c.lastThread?.threadId), theySaid: (c.lastThread?.snippet || "").slice(0, 160) })),
    followUps: stats.followUps.slice(0, 20).map((c) => ({ ...person(c), daysSinceYourEmail: daysIn(c.lastSentAt) })),
    upcoming: calendar.filter((e) => e.date >= today).slice(0, 10).map((e) => ({ title: e.title, date: e.date, time: e.time || "", type: e.type || "", firm: e.firm || "" })),
    contacts: contacts.slice(0, 80).map((c) => ({ ...person(c), stage: c.stage })),
    emailsQueued: scheduled.filter((x) => x.status === "pending").length,
    focusTimer: { state: focus.state, minutes: focus.minutes },
  };
}

export const scout = {
  // `run(action)` carries out one action in the dashboard and returns a short line saying what happened, or "" if it couldn't.
  async ask(text, snapshot, run) {
    const question = text.trim();
    if (!question || state.busy) return;
    const history = [...state.messages, { role: "user", content: question }];
    emit({ messages: history, busy: true });
    try {
      // Earlier turns go back as plain text; what Scout did is folded into its own line.
      const messages = history.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.did?.length ? `${m.content} (Done: ${m.did.join("; ")})` : m.content }));
      const { reply = "", actions = [] } = await api.scout({ messages, snapshot });
      const did = actions.map((action) => run(action)).filter(Boolean);
      emit({ messages: [...history, { role: "assistant", content: reply || (did.length ? "Done." : "I couldn't work that one out. Try asking another way."), did }], busy: false });
    } catch (error) {
      emit({ messages: [...history, { role: "assistant", content: error.message || "Scout couldn't answer just now.", error: true }], busy: false });
    }
  },
  clear() { emit({ messages: [], busy: false }); },
};

export const useScout = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
export const SCOUT_DEMO = DEMO;
