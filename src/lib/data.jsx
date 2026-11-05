// One shared copy of your outreach data for every page. Call reload() after changes.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { computeStats, deriveContacts } from "./stats.js";

const Ctx = createContext(null);

export function OutreachProvider({ children }) {
  const [state, setState] = useState({ loading: true, error: null, emails: [], overrides: {}, meta: {}, gmail: null });

  const reload = useCallback(async () => {
    try {
      const d = await api.data();
      setState({ loading: false, error: null, ...d });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.message }));
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const value = useMemo(() => {
    const contacts = deriveContacts(state.emails, state.overrides);
    return { ...state, contacts, stats: computeStats(state.emails, contacts), reload };
  }, [state, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useOutreach = () => useContext(Ctx);
