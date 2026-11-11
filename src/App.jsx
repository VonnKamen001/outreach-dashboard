import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api, DEMO } from "./lib/api.js";
import Shell from "./components/Shell.jsx";
import Login from "./pages/Login.jsx";
import Today from "./pages/Today.jsx";
import Replies from "./pages/Replies.jsx";
import Firms from "./pages/Firms.jsx";
import Analytics from "./pages/Analytics.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Hobbies, { HobbyPage } from "./pages/Hobbies.jsx";
import Templates from "./pages/Templates.jsx";
import Calendar from "./pages/Calendar.jsx";
import Pipeline from "./pages/Pipeline.jsx";
import Contacts from "./pages/Contacts.jsx";
import Compose from "./pages/Compose.jsx";
import Settings from "./pages/Settings.jsx";
import Import from "./pages/Import.jsx";
import Automation from "./pages/Automation.jsx";
import Setup from "./pages/Setup.jsx";
import { OutreachProvider, useOutreach } from "./lib/data.jsx";
import { applyBackground } from "./lib/backgrounds.js";
import { setLook, useLook } from "./lib/look.js";
import Intro from "./components/Intro.jsx";


// The test site sets this so setup plays on every visit.
const ALWAYS_SETUP = import.meta.env?.VITE_ONBOARDING_ALWAYS === "true";

// Shows first-run setup until it has been finished once, then the dashboard.
function Gate({ children }) {
  const { loading, error, settings, reload } = useOutreach();
  const navigate = useNavigate();
  const [setup, setSetup] = useState(null); // null = deciding
  const [entered, setEntered] = useState(false);
  const [exploringDemo, setExploringDemo] = useState(false);
  const look = useLook();

  useEffect(() => {
    if (loading || setup !== null) return;
    const forced = new URLSearchParams(window.location.search).has("gmail") && sessionStorage.getItem("setupStep");
    setSetup(!error && (ALWAYS_SETUP || !settings.onboardedAt || Boolean(forced)));
  }, [loading, error, settings, setup]);

  // Use the background saved on the server (so it follows you between devices).
  useEffect(() => { if (!loading && settings.background && !setup) applyBackground(settings.background); }, [loading, settings.background, setup]);
  useEffect(() => { if (!loading && settings.ui && !setup) setLook(settings.ui); }, [loading, settings.ui, setup]);

  if (setup === null) return <div className="grid min-h-screen place-items-center muted">Loading…</div>;
  if (setup) return (
    <Setup
      settings={settings}
      onDone={async () => { await reload(); setEntered(true); setSetup(false); }}
      onExplore={DEMO ? () => {
        navigate("/", { replace: true });
        setExploringDemo(true);
        setSetup(false);
      } : undefined}
    />
  );
  if (exploringDemo) return children;
  // Finishing setup always plays the opening animation into the dashboard.
  if (look === "workspace") return <Intro force={entered}>{children}</Intro>;
  return <div className={entered ? "dash-in" : undefined}>{children}</div>;
}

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
        <Gate>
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
            <Route path="/automation" element={<Automation />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/hobbies" element={<Hobbies />} />
            <Route path="/hobbies/:id" element={<HobbyPage />} />
            <Route path="/deck" element={<Navigate to="/hobbies/stocks" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
        </Gate>
        </OutreachProvider>
      )}
    </>
  );
}
