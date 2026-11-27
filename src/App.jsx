import Skeleton from "./components/Skeleton.jsx";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useMatch, useNavigate } from "react-router-dom";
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
import { Features, Homepage, Pricing, SiteLayout } from "./pages/Site.jsx";
import { OutreachProvider, useOutreach } from "./lib/data.jsx";
import { applyBackground } from "./lib/backgrounds.js";
import { setLook, useLook } from "./lib/look.js";
import Intro from "./components/Intro.jsx";


function Loading() {
  return <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-6" aria-label="Loading dashboard"><Skeleton rows={1} /><Skeleton className="min-h-64" rows={5} /></div>;
}

function Gate({ children }) {
  const { loading, error, settings, reload } = useOutreach();
  const navigate = useNavigate();
  const { state, pathname, search, hash } = useLocation();
  const setup = Boolean(useMatch("/setup"));
  const look = useLook();

  useEffect(() => {
    if (!loading && !setup && settings.background) applyBackground(settings.background);
    if (!loading && !setup && settings.ui) setLook(settings.ui);
  }, [loading, settings.background, settings.ui, setup]);

  if (loading) return <Loading />;
  if (setup) return (
    <Setup settings={settings} onDone={async () => {
      await reload();
      navigate(state?.returnTo || "/dashboard", { replace: true, state: { finishedSetup: true } });
    }} />
  );
  if (!DEMO && !error && !settings.onboardedAt) {
    return <Navigate to="/setup" replace state={{ returnTo: pathname + search + hash }} />;
  }

  if (look === "workspace") return <Intro force={Boolean(state?.finishedSetup)} skip={DEMO && !state?.finishedSetup}>{children}</Intro>;
  return <div className={state?.finishedSetup ? "dash-in" : undefined}>{children}</div>;
}

function DashboardApp() {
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
        <Loading />
      ) : !authed ? (
        <Login onSuccess={() => setAuthed(true)} />
      ) : (
        <OutreachProvider>
        <Gate>
        <Shell onLogout={noLogin ? null : logout}>
          <Routes>
            <Route path="/dashboard" element={<Today />} />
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
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Shell>
        </Gate>
        </OutreachProvider>
      )}
    </>
  );
}

export default function App() {
  const { search } = useLocation();
  // Gmail still returns setup connections to the old homepage URL.
  const gmailCallback = new URLSearchParams(search).has("gmail");

  return (
    <Routes>
      <Route element={<SiteLayout />}>
        {/* The sample build is for showing the dashboard itself, so its front page opens the dashboard. */}
        <Route index element={DEMO ? <Navigate to="/dashboard" replace /> : gmailCallback ? <Navigate to={{ pathname: "/setup", search }} replace /> : <Homepage />} />
        <Route path="features" element={<Features />} />
        <Route path="pricing" element={<Pricing />} />
      </Route>
      <Route path="*" element={<DashboardApp />} />
    </Routes>
  );
}
