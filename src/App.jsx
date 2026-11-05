import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { api } from "./lib/api.js";
import Shell from "./components/Shell.jsx";
import Login from "./pages/Login.jsx";
import Today from "./pages/Today.jsx";
import Replies from "./pages/Replies.jsx";
import Firms from "./pages/Firms.jsx";
import Analytics from "./pages/Analytics.jsx";
import Templates from "./pages/Templates.jsx";
import Calendar from "./pages/Calendar.jsx";
import Pipeline from "./pages/Pipeline.jsx";
import Contacts from "./pages/Contacts.jsx";
import Compose from "./pages/Compose.jsx";
import Settings from "./pages/Settings.jsx";
import Import from "./pages/Import.jsx";
import { OutreachProvider } from "./lib/data.jsx";

export default function App() {
  // null = checking, false = locked, true = unlocked
  const [authed, setAuthed] = useState(null);
  const [noLogin, setNoLogin] = useState(false);

  useEffect(() => {
    api.me().then((r) => { setNoLogin(!!r.loginDisabled); setAuthed(true); }).catch(() => setAuthed(false));
  }, []);

  const logout = async () => {
    await api.logout().catch(() => {});
    setAuthed(false);
  };

  return (
    <>
      <div className="backdrop" aria-hidden />
      {authed === null ? (
        <div className="grid min-h-screen place-items-center muted">Loading…</div>
      ) : !authed ? (
        <Login onSuccess={() => setAuthed(true)} />
      ) : (
        <OutreachProvider>
        <Shell onLogout={noLogin ? null : logout}>
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/replies" element={<Replies />} />
            <Route path="/firms" element={<Firms />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/compose" element={<Compose />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/import" element={<Import />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
        </OutreachProvider>
      )}
    </>
  );
}
