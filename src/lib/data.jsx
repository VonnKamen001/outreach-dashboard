// One shared copy of your outreach data for every page, plus the helpers that change it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { calendarEvents, computeStats, deriveContacts, deriveFirms } from "./stats.js";

const Ctx = createContext(null);
const EMPTY = { emails: [], overrides: {}, meta: {}, gmail: null, firms: {}, events: [], templates: [], settings: { weeklyGoal: 15, followUpDays: 5 }, ai: false, scheduled: [] };

export function OutreachProvider({ children }) {
  const [state, setState] = useState({ loading: true, error: null, ...EMPTY });
  const [drawer, setDrawer] = useState(null);     // email of the contact shown in the side drawer
  const [palette, setPalette] = useState(false);  // ⌘K search open
  const [toast, setToast] = useState(null);
  const toastId = useRef(0);
  const notify = useCallback((text, options = {}) => setToast({ id: ++toastId.current, text, ...options }), []);
  const dismissToast = useCallback((id) => setToast((current) => current?.id === id ? null : current), []);
  const [googleEvents, setGoogleEvents] = useState([]);
  const [draftFor, setDraftFor] = useState(null); // email of the person you're writing a reply draft to

  // Your Google Calendar, from a month back to three months ahead.
  const loadCalendar = useCallback(async () => {
    const d = (n) => { const x = new Date(Date.now() + n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    try { setGoogleEvents((await api.calendar(d(-31), d(92))).events || []); } catch { setGoogleEvents([]); }
  }, []);

  const reload = useCallback(async () => {
    try {
      const d = await api.data();
      setState({ loading: false, error: null, ...EMPTY, ...d });
      if (d.gmail?.calendar) loadCalendar();
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.message }));
    }
  }, [loadCalendar]);

  useEffect(() => { reload(); }, [reload]);

  // Live updates: while this tab is visible, ask Gmail every 20 seconds whether anything changed
  // (a reply, your follow-up, outreach you sent from Gmail), and right away when you come back to the tab.
  // Only reloads when something did change. Stops for good if Gmail isn't connected.
  const connected = Boolean(state.gmail?.connected);
  useEffect(() => {
    if (!connected) return;
    let busy = false, stopped = false;
    const check = async () => {
      if (busy || stopped || document.hidden) return;
      busy = true;
      try {
        const r = await api.live();
        if (r.skipped === "not_connected") stopped = true;
        if (r.changed) {
          await reload();
          if (r.replies) notify(r.replies === 1 ? "New reply" : `${r.replies} new replies`);
          else if (r.imported) notify(r.imported === 1 ? "Added an email you sent from Gmail" : `Added ${r.imported} emails you sent from Gmail`);
        }
      } catch { /* offline or signed out: try again next time */ }
      busy = false;
    };
    check();
    const id = setInterval(check, 20000);
    const onShow = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { stopped = true; clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [connected, reload, notify]);

  // Save something, refresh, and show a short confirmation (or the error).
  const save = useCallback(async (kind, payload, message) => {
    try {
      const r = await api.save(kind, payload);
      await reload();
      if (message) notify(message);
      return r;
    } catch (err) {
      notify(err.message, { error: true });
      throw err;
    }
  }, [notify, reload]);

  const value = useMemo(() => {
    const contacts = deriveContacts(state.emails, state.overrides);
    const firms = deriveFirms(contacts, state.firms);
    const calendar = calendarEvents(state.events, firms, contacts, googleEvents);
    const stats = computeStats(state.emails, contacts, { settings: state.settings, calendar, firms });
    return {
      ...state, contacts, firmList: firms, calendar, stats,
      reload, save, googleEvents, loadCalendar,
      draftFor, openDraft: setDraftFor, closeDraft: () => setDraftFor(null),
      drawer, openContact: setDrawer, closeContact: () => setDrawer(null),
      palette, setPalette, toast, notify, dismissToast,
    };
  }, [state, reload, save, drawer, palette, toast, notify, dismissToast, googleEvents, loadCalendar, draftFor]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useOutreach = () => useContext(Ctx);
