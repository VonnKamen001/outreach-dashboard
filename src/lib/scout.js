// Scout's conversation. Kept outside React so the chat is still there after you close the island or change page.
// It lasts for the browser tab's session and is not saved anywhere else.
import { useSyncExternalStore } from "react";
import { api, DEMO } from "./api.js";
import { daysIn, todayYMD } from "./stats.js";

const KEY = "island-scout";
const listeners = new Set();
let state = { messages: [], busy: false, working: "" };
try { const saved = JSON.parse(sessionStorage.getItem(KEY)); if (Array.isArray(saved)) state = { messages: saved.slice(-40).map((m) => (m.drafts ? { ...m, drafts: m.drafts.map((d) => (d.state === "saving" ? { ...d, state: "new" } : d)) } : m)), busy: false, working: "" }; } catch {}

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
    needReply: stats.owe.slice(0, 15).map((c) => ({ ...person(c), days: daysIn(c.lastThread?.at), canDraft: Boolean(c.lastThread?.threadId), subject: (c.lastSubject || "").slice(0, 120), theySaid: (c.lastThread?.snippet || "").slice(0, 160) })),
    followUps: stats.followUps.slice(0, 20).map((c) => ({ ...person(c), daysSinceYourEmail: daysIn(c.lastSentAt), subject: (c.lastSubject || "").slice(0, 120), role: c.role || "" })),
    upcoming: calendar.filter((e) => e.date >= today).slice(0, 10).map((e) => ({ title: e.title, date: e.date, time: e.time || "", type: e.type || "", firm: e.firm || "" })),
    contacts: contacts.slice(0, 80).map((c) => ({ ...person(c), stage: c.stage })),
    emailsQueued: scheduled.filter((x) => x.status === "pending").length,
    focusTimer: { state: focus.state, minutes: focus.minutes },
  };
}

const WORKING = { read_conversation: "Reading the conversation", look_up: "Searching the web" };
const patchDraft = (id, patch) => emit({ messages: state.messages.map((m) => (m.drafts?.some((d) => d.id === id) ? { ...m, drafts: m.drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) } : m)) });
const findDraft = (id) => state.messages.flatMap((m) => m.drafts || []).find((d) => d.id === id);
// What Scout is told about its own earlier turns: its words, what it did, and what became of each email it wrote.
const recall = (m) => [m.content,
  m.did?.length ? `(Done: ${m.did.join("; ")})` : "",
  ...(m.drafts || []).map((d) => `(Wrote a ${d.kind === "reply" ? "reply" : "follow-up"} to ${d.name}: ${d.state === "saved" ? "saved to Gmail drafts" : d.state === "dismissed" ? "dismissed by the user" : "waiting for the user's review"})`),
].filter(Boolean).join(" ");

export const scout = {
  // `run(action)` carries out one action in the dashboard. It returns a short line saying what happened,
  // or { draft } for an email Scout wrote, or "" if the action couldn't be done.
  async ask(text, snapshot, run) {
    const question = text.trim();
    if (!question || state.busy) return;
    const history = [...state.messages, { role: "user", content: question }];
    emit({ messages: history, busy: true, working: "" });
    try {
      const messages = history.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.role === "assistant" ? recall(m) : m.content }));
      let reply = "", steps = [];
      const did = [], drafts = [];
      // Scout works in short rounds: when it needs to read or look something up, the server does that and we ask again.
      for (let round = 0; round < 4; round++) {
        const r = await api.scout({ messages, snapshot, steps });
        if (r.reply) reply = r.reply;
        for (const action of r.actions || []) {
          const out = run(action);
          if (out?.draft) drafts.push({ id: `${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 7)}`, state: "new", ...out.draft });
          else if (out) did.push(out);
        }
        if (!r.next) break;
        steps = [...steps, r.next];
        emit({ working: WORKING[r.next.assistant?.find((b) => b.type === "tool_use" && WORKING[b.name])?.name] || "" });
      }
      const fallback = drafts.length ? `${drafts.length === 1 ? "The draft is" : "The drafts are"} below for you to review.` : did.length ? "Done." : "I couldn't work that one out. Try asking another way.";
      emit({ messages: [...history, { role: "assistant", content: reply || fallback, did, drafts }], busy: false, working: "" });
    } catch (error) {
      emit({ messages: [...history, { role: "assistant", content: error.message || "Scout couldn't answer just now.", error: true }], busy: false, working: "" });
    }
  },
  editDraft(id, body) { patchDraft(id, { body, error: "" }); },
  dismissDraft(id) { patchDraft(id, { state: "dismissed" }); },
  // Saves one email as a draft in that Gmail conversation. Nothing is sent.
  async saveDraft(id) {
    const d = findDraft(id);
    if (!d || d.state === "saving" || d.state === "saved" || !d.body.trim()) return false;
    patchDraft(id, { state: "saving", error: "" });
    try {
      const r = await api.scoutDraft(d.email, d.body);
      patchDraft(id, { state: "saved", threadId: r.threadId || null });
      return true;
    } catch (error) {
      patchDraft(id, { state: "new", error: error.message || "That draft couldn't be saved." });
      return false;
    }
  },
  async saveDrafts(ids) { let saved = 0; for (const id of ids) if (await scout.saveDraft(id)) saved++; return saved; },
  clear() { emit({ messages: [], busy: false, working: "" }); },
};

export const useScout = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => state);
export const SCOUT_DEMO = DEMO;
