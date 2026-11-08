import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, Download, Loader2, Mail, ShieldCheck } from "lucide-react";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { BACKGROUNDS, applyBackground, thumbOf } from "../lib/backgrounds.js";
import GoogleSetup from "../components/GoogleSetup.jsx";
import { LOOKS, setLook, useLook } from "../lib/look.js";
import { PALETTES, applyPalette } from "../lib/palettes.js";

const REASONS = {
  state: "The sign-in took too long or was opened in another tab. Try again.",
  access_denied: "You cancelled on Google's screen, so nothing was connected.",
  no_refresh_token: "Google didn't hand over lasting access. Remove the app at myaccount.google.com/permissions, then connect again.",
  token_error: "Google rejected the setup. Check GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and the redirect URI.",
};

export default function Settings() {
  const { gmail } = useOutreach();
  const { search } = useLocation();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const params = new URLSearchParams(typeof search === "string" ? search : window.location.search);
  const result = params.get("gmail");
  const reason = params.get("reason");

  useEffect(() => { api.gmailStatus().then(setS).catch((e) => setS({ error: e.message })); }, []);

  const disconnect = async () => { setBusy(true); try { setS(await api.gmailDisconnect()); } finally { setBusy(false); } };

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">Settings</h1>
        <p className="muted text-[12px]">Connections and preferences</p>
      </header>

      {result === "connected" && (
        <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="tile flex items-center gap-2 rounded-[16px] p-3 text-[13px]">
          <Check size={15} className="text-[var(--good)]" /> Gmail connected. <Link to="/import" className="underline">Import your past outreach</Link> or send from Compose.
        </motion.p>
      )}
      {result === "error" && (
        <p role="alert" className="tile flex items-start gap-2 rounded-[16px] p-3 text-[13px]">
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--warn)]" /> {REASONS[reason] || "Connecting Gmail didn't finish. Try again."}
        </p>
      )}

      <section className="tile flex flex-col gap-4 rounded-[20px] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#ea4335]"><Mail size={18} /></span>
            <div>
              <h2 className="text-[14px] font-medium">Gmail</h2>
              <p className="muted text-[12px]">
                {!s ? "Checking…" : s.connected ? <>Connected as <b>{s.email}</b></> : s.configured ? "Keys saved. Connect to finish." : "Needs Google keys first (steps below)"}
              </p>
            </div>
          </div>
          {s?.connected ? (
            <div className="flex gap-2">
              <button onClick={() => api.connectGmail()} className="tile rounded-full px-3.5 py-1.5 text-[12px] font-medium">Reconnect</button>
              <button onClick={disconnect} disabled={busy} className="tile rounded-full px-3.5 py-1.5 text-[12px] font-medium">
                {busy ? <Loader2 size={13} className="animate-spin" /> : "Disconnect"}
              </button>
            </div>
          ) : (
            <button onClick={() => api.connectGmail()} disabled={!s?.configured} className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-white transition hover:brightness-110 disabled:opacity-40">
              Connect Gmail
            </button>
          )}
        </div>

        <ul className="muted grid gap-2 text-[12px] sm:grid-cols-2">
          <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> Can send email as you and read your threads to spot replies. It can't delete anything.</li>
          <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> The access key is encrypted and stored only in your Netlify project.</li>
        </ul>

        {s?.connected && gmail && (!gmail.calendar || !gmail.drafts) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--edge)] p-3 text-[12px]">
            <span>New: Google Calendar and Gmail reply drafts. Reconnect once to allow them.</span>
            <button onClick={() => api.connectGmail()} className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white">Reconnect Google</button>
          </div>
        )}

        {s && !s.configured && s.redirectUri && (
          <GoogleSetup redirectUri={s.redirectUri} onSaved={() => api.gmailStatus().then(setS)} />
        )}
      </section>

      <Profile />

      <OtherConnections />

      <Preferences />

      <section className="tile flex flex-wrap items-center justify-between gap-3 rounded-[20px] p-5">
        <div className="flex items-center gap-3">
          <span className="tile grid h-10 w-10 place-items-center rounded-full"><Download size={16} /></span>
          <div>
            <h2 className="text-[14px] font-medium">Past outreach</h2>
            <p className="muted text-[12px]">Pull networking emails you've already sent from Gmail into the dashboard.</p>
          </div>
        </div>
        <Link to="/import" className={`rounded-full px-4 py-2 text-[12px] font-medium ${s?.connected ? "bg-accent text-white" : "tile pointer-events-none opacity-40"}`}>Import from Gmail</Link>
      </section>
    </div>
  );
}

function Preferences() {
  const { settings, save, ai } = useOutreach();
  const [goal, setGoal] = useState(settings.weeklyGoal);
  const [days, setDays] = useState(settings.followUpDays);
  useEffect(() => { setGoal(settings.weeklyGoal); setDays(settings.followUpDays); }, [settings.weeklyGoal, settings.followUpDays]);
  const dirty = Number(goal) !== settings.weeklyGoal || Number(days) !== settings.followUpDays;
  return (
    <section className="tile flex flex-col gap-4 rounded-[20px] p-5">
      <h2 className="text-[14px] font-medium">Outreach preferences</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor="goal" className="flex flex-col gap-1">
          <span className="faint text-[11px]">Weekly goal (emails)</span>
          <input id="goal" type="number" min="1" max="200" value={goal} onChange={(e) => setGoal(e.target.value)} className="tile rounded-xl px-3 py-2 text-[13px] outline-none" />
        </label>
        <label htmlFor="fudays" className="flex flex-col gap-1">
          <span className="faint text-[11px]">Follow up after this many days without a reply</span>
          <input id="fudays" type="number" min="1" max="30" value={days} onChange={(e) => setDays(e.target.value)} className="tile rounded-xl px-3 py-2 text-[13px] outline-none" />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="faint text-[12px]">AI email breakdowns: {ai ? "on" : "off. Connect an AI key above to turn them on."}</p>
        <button disabled={!dirty} onClick={() => save("settings", { settings: { weeklyGoal: goal, followUpDays: days } }, "Preferences saved").catch(() => {})}
          className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">Save</button>
      </div>
    </section>
  );
}

// Color themes for the Workspace look; clicking one recolors the whole app right away.
function PalettePicker({ save }) {
  const { settings } = useOutreach();
  const [picked, setPicked] = useState(() => { try { return localStorage.getItem("ws-palette") || settings.palette || "forest"; } catch { return "forest"; } });
  const pick = (id) => { setPicked(id); applyPalette(id); save("settings", { settings: { palette: id } }).catch(() => {}); };
  return (
    <div className="flex flex-col gap-2">
      <span className="faint text-[11px]">Colors</span>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {PALETTES.map((p) => (
          <button key={p.id} type="button" onClick={() => pick(p.id)} aria-pressed={picked === p.id} title={p.name}
            className={`flex flex-col items-center gap-1.5 rounded-[14px] border-2 p-2 transition ${picked === p.id ? "border-[var(--color-accent)]" : "border-[var(--edge)] hover:border-[var(--ink-faint)]"}`}>
            <span className="relative h-9 w-full overflow-hidden rounded-lg" style={{ background: p.base }}>
              <i className="absolute inset-y-1 left-1 w-2.5 rounded-full" style={{ background: p.deep }} />
              <i className="absolute left-5 right-1 top-1 h-3 rounded-[4px]" style={{ background: `linear-gradient(135deg, ${p.deep2}, ${p.deep})` }} />
              <i className="absolute bottom-1 left-5 h-2.5 w-4 rounded-full" style={{ background: p.soft }} />
              <i className="absolute bottom-1 left-10 h-2.5 w-3 rounded-full" style={{ background: p.warm }} />
              <i className="absolute bottom-1 right-1 h-2.5 w-3 rounded-full" style={{ background: p.strong }} />
            </span>
            <span className="text-[11px] font-medium">{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function LookPicker({ save }) {
  const look = useLook();
  const pick = (id) => { setLook(id); save("settings", { settings: { look: id } }).catch(() => {}); };
  return (
    <div className="flex flex-col gap-2">
      <span className="faint text-[11px]">Look</span>
      <div className="grid gap-2 sm:grid-cols-3">
        {LOOKS.map((l) => (
          <button key={l.id} type="button" onClick={() => pick(l.id)} aria-pressed={look === l.id}
            className={`flex items-center gap-3 rounded-[14px] border-2 p-2.5 text-left transition ${look === l.id ? "border-[var(--color-accent)]" : "border-[var(--edge)] hover:border-[var(--ink-faint)]"}`}>
            <span className="grid h-10 w-14 shrink-0 grid-cols-[14px_1fr] gap-0.5 overflow-hidden rounded-md p-1" style={l.id === "studio" ? { background: "#0b100d" } : l.id === "workspace" ? { background: "#e4f3ec" } : { background: "url(/backgrounds/thumbs/la-jolla.jpg) center/cover" }}>
              <i className={l.id === "workspace" ? "rounded-full" : "rounded-[3px]"} style={{ background: l.id === "studio" ? "#16201a" : l.id === "workspace" ? "#0f2a21" : "rgba(60,45,35,.6)" }} />
              <i className="rounded-[3px]" style={{ background: l.id === "studio" ? "#121915" : l.id === "workspace" ? "#fff" : "rgba(60,45,35,.45)", boxShadow: l.id === "studio" ? "inset 0 -6px 0 #4cc982" : l.id === "workspace" ? "inset 0 7px 0 #13392b" : "none" }} />
            </span>
            <span className="min-w-0"><span className="block text-[13px] font-medium">{l.name}</span><span className="faint block text-[11px] leading-snug">{l.note}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Profile() {
  const { settings, save } = useOutreach();
  const look = useLook();
  const [name, setName] = useState(settings.name || "");
  useEffect(() => setName(settings.name || ""), [settings.name]);
  const pickBackground = (id) => { applyBackground(id); save("settings", { settings: { background: id } }, "Background changed").catch(() => {}); };
  const rerun = async () => {
    await save("settings", { settings: { onboarded: false } }).catch(() => {});
    try { sessionStorage.removeItem("setupStep"); } catch {}
    window.location.assign("/");
  };
  return (
    <section className="tile flex flex-col gap-4 rounded-[20px] p-5">
      <h2 className="text-[14px] font-medium">You and your look</h2>
      <label htmlFor="pname" className="flex flex-col gap-1">
        <span className="faint text-[11px]">Your name (shown on the dashboard and on emails you send)</span>
        <div className="flex gap-2">
          <input id="pname" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="tile min-w-0 flex-1 rounded-xl px-3 py-2 text-[13px] outline-none" />
          <button disabled={!name.trim() || name.trim() === settings.name} onClick={() => save("settings", { settings: { name: name.trim() } }, "Name saved").catch(() => {})}
            className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">Save</button>
        </div>
      </label>
      <LookPicker save={save} />
      {look === "workspace" && <PalettePicker save={save} />}
      <div className="flex flex-col gap-2">
        <span className="faint text-[11px]">Background{look === "studio" ? " (shows in the Glass look)" : ""}</span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {BACKGROUNDS.map((b) => (
            <button key={b.id} type="button" onClick={() => pickBackground(b.id)} aria-pressed={settings.background === b.id} title={b.name}
              className={`overflow-hidden rounded-[12px] border-2 transition ${settings.background === b.id ? "border-white" : "border-transparent hover:border-white/40"}`}>
              <img src={thumbOf(b)} alt={b.name} className="aspect-[16/10] w-full object-cover" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <button onClick={rerun} className="tile rounded-full px-4 py-1.5 text-[12px] font-medium">Run setup again</button>
      </div>
    </section>
  );
}

const KEY_SERVICES = [
  { id: "apollo", name: "Apollo", what: "Finds work emails in Compose. Each lookup uses Apollo credits.", href: "https://developer.apollo.io/#/keys", where: "Apollo → Settings → Integrations → API Keys" },
  { id: "anthropic", name: "AI email breakdowns", what: "Plain-language summary of each email you write.", href: "https://console.anthropic.com/settings/keys", where: "console.anthropic.com → API keys" },
];

function OtherConnections() {
  const { reload } = useOutreach();
  const [c, setC] = useState(null);
  const [keys, setKeys] = useState({});
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState({});
  useEffect(() => { api.connections().then(setC).catch(() => setC(null)); }, []);
  const act = async (id, fn) => {
    setBusy(id); setErr((e) => ({ ...e, [id]: "" }));
    try { setC(await fn()); setKeys((k) => ({ ...k, [id]: "" })); reload(); }
    catch (e) { setErr((x) => ({ ...x, [id]: e.message })); }
    finally { setBusy(""); }
  };
  return (
    <section className="tile flex flex-col gap-3 rounded-[20px] p-5">
      <h2 className="text-[14px] font-medium">Other connections</h2>
      {KEY_SERVICES.map((svc, i) => {
        const info = c?.[svc.id];
        return (
          <div key={svc.id} className={`flex flex-col gap-2 ${i ? "border-t border-[var(--edge)] pt-3" : ""}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-medium">{svc.name}</p>
                <p className="muted text-[12px]">{info?.connected ? (info.viaSettings ? "On (set in Netlify)" : `Connected, key ending ${info.last4}`) : svc.what}</p>
              </div>
              {info?.connected && !info.viaSettings && (
                <button disabled={busy === svc.id} onClick={() => act(svc.id, () => api.disconnectKey(svc.id))} className="tile rounded-full px-3 py-1 text-[11px]">Disconnect</button>
              )}
            </div>
            {c && !info?.connected && (
              <p className="faint text-[11px]">Get a key at <a href={svc.href} target="_blank" rel="noreferrer" className="underline">{svc.href.replace(/^https:\/\//, "").replace(/\/$/, "")}</a>{svc.id === "apollo" ? ". Click Create new key and turn on Set as master key." : ""}</p>
            )}
            {c && !info?.connected && (
              <div className="flex gap-2">
                <input type="password" autoComplete="off" value={keys[svc.id] || ""} onChange={(e) => setKeys((k) => ({ ...k, [svc.id]: e.target.value }))}
                  placeholder={`Paste key from ${svc.where}`} className="tile min-w-0 flex-1 rounded-xl px-3 py-2 text-[12px] outline-none" />
                <button disabled={!keys[svc.id]?.trim() || busy === svc.id} onClick={() => act(svc.id, () => api.connectKey(svc.id, keys[svc.id]))}
                  className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">{busy === svc.id ? "Checking…" : "Connect"}</button>
              </div>
            )}
            {err[svc.id] && <p className="text-[12px] text-red-300">{err[svc.id]}</p>}
          </div>
        );
      })}
    </section>
  );
}
