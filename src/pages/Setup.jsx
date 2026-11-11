// First-run setup: Engage set up → your name → connections → hobbies → the opening animation into the dashboard.
// Shown once (until settings.onboardedAt is saved). The test site sets VITE_ONBOARDING_ALWAYS=true to replay it.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, Check, Clock, ExternalLink, Loader2, Mail, Search, Sparkles } from "lucide-react";
import { Avatar } from "../components/Card.jsx";
import { LinkedInMark } from "../components/ContactDrawer.jsx";
import { HOBBIES } from "../lib/hobbies.js";
import { api, DEMO } from "../lib/api.js";
import GoogleSetup from "../components/GoogleSetup.jsx";

const STEPS = ["intro", "name", "connections", "hobbies"];
const RESUME_KEY = "setupStep";

const remember = (step) => { try { sessionStorage.setItem(RESUME_KEY, step); } catch {} };
const resumeStep = () => {
  try {
    const s = sessionStorage.getItem(RESUME_KEY);
    if (DEMO && s === "hobbies") return "connections";
    return STEPS.includes(s) ? s : "intro";
  } catch { return "intro"; }
};

/* ───────────── shared pieces ───────────── */

function GlassBox({ children, wide }) {
  return (
    <div className={`setup-box panel w-full rounded-[30px] p-7 sm:p-9 ${wide ? "max-w-[760px]" : "max-w-[520px]"}`}>
      {children}
    </div>
  );
}

function Primary({ children, disabled, onClick, busy }) {
  return (
    <button type="button" disabled={disabled || busy} onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_8px_24px_rgb(61_124_245/0.35)] transition hover:brightness-110 disabled:opacity-40">
      {busy ? <Loader2 size={15} className="animate-spin" /> : null}
      {children}
    </button>
  );
}

function Quiet({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="muted rounded-full px-4 py-2.5 text-[14px] transition hover:text-[var(--ink)]">
      {children}
    </button>
  );
}

/* ───────────── steps ───────────── */

function DemoWelcome({ onExplore, onSetup }) {
  return (
    <main className="grid w-full max-w-[1000px] items-center gap-8 px-2 sm:px-5 md:grid-cols-[1.25fr_1fr] md:gap-14">
      <div>
        <p className="setup-ink text-[12px] font-semibold uppercase tracking-[0.2em] text-white/85">Outreach Dashboard</p>
        <h1 className="setup-ink mt-4 max-w-[12em] text-[38px] font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-[52px] lg:text-[62px]">
          Manage your internship outreach in one place
        </h1>
        <p className="setup-ink mt-4 max-w-[34em] text-[16px] leading-relaxed text-white/85 sm:text-[17px]">
          Send networking emails from Gmail, track who replies, and see who needs a follow-up.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={onExplore} className="engage-pill">
            Explore the demo <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={onSetup} className="setup-ink rounded-sm py-2 text-[14px] font-semibold text-white/85 underline underline-offset-4 hover:text-white">
            Start setup
          </button>
        </div>
        <p className="setup-ink mt-4 text-[13px] text-white/80">Uses sample data. No email is sent.</p>
      </div>
      <section aria-labelledby="sample-contact" className="panel w-full max-w-[390px] rounded-[26px] p-5 sm:p-6">
        <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Sample contact</p>
        <div className="mt-4 flex items-center gap-3">
          <Avatar name="Ava Chen" size={44} />
          <div>
            <h2 id="sample-contact" className="text-[17px] font-semibold leading-tight">Ava Chen</h2>
            <p className="muted text-[13px]">Analyst at Moelis</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 border-t border-[var(--edge)] pt-4">
          <p className="muted flex items-center gap-2.5 text-[13px]"><Mail size={16} aria-hidden="true" /> Email sent Monday</p>
          <p className="tile flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold"><Clock size={16} aria-hidden="true" /> Follow up Thursday</p>
        </div>
      </section>
    </main>
  );
}

function NameStep({ initial, onNext }) {
  const [name, setName] = useState(initial || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 450); return () => clearTimeout(t); }, []);

  const submit = async (e) => {
    e?.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setBusy(true); setError("");
    try {
      await api.save("settings", { settings: { name: clean } });
      onNext(clean);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <GlassBox>
      <form onSubmit={submit}>
        <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 1 of {DEMO ? 2 : 3}</p>
        <h2 className="display mt-3 text-[34px] leading-tight">What is your name?</h2>
        <p className="muted mt-2 text-[14px]">It goes on your dashboard and on the emails you send.</p>
        <input ref={ref} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name"
          placeholder="First and last name"
          className="tile mt-6 w-full rounded-[16px] px-4 py-3.5 text-[17px] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--color-accent)]" />
        {error && <p className="mt-3 text-[13px] text-red-300">{error}</p>}
        <div className="mt-6 flex justify-end">
          <Primary disabled={!name.trim()} busy={busy} onClick={submit}>Continue <ArrowRight size={15} /></Primary>
        </div>
      </form>
    </GlassBox>
  );
}

function KeyField({ service, placeholder, help, href, onConnected }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setBusy(true); setError("");
    try { onConnected(await api.connectKey(service, key)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex gap-2">
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder={placeholder} type="password" autoComplete="off" spellCheck={false}
          className="tile min-w-0 flex-1 rounded-[12px] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--ink-faint)]" />
        <button type="button" disabled={!key.trim() || busy} onClick={submit}
          className="inline-flex items-center gap-1.5 rounded-[12px] bg-accent px-3.5 text-[13px] font-semibold text-white disabled:opacity-40">
          {busy ? <Loader2 size={13} className="animate-spin" /> : null} Save
        </button>
      </div>
      <p className="faint text-[12px]">
        {help} <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2">Get a key <ExternalLink size={11} /></a>
      </p>
      {error && <p className="text-[12px] text-red-300">{error}</p>}
    </div>
  );
}

function Row({ icon, name, detail, children, status, wide }) {
  return (
    <div className={`tile rounded-[18px] p-4 ${wide ? "sm:col-span-2" : ""}`}>
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-white/10">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{name}</p>
          <p className="muted truncate text-[12px]">{detail}</p>
        </div>
        {status}
      </div>
      {children}
    </div>
  );
}

const Connected = ({ label = "Connected" }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--p-strong-2)]/15 px-3 py-1.5 text-[12px] font-semibold text-[var(--p-strong-2)]">
    <Check size={13} /> {label}
  </span>
);
const SmallButton = ({ children, onClick }) => (
  <button type="button" onClick={onClick} className="rounded-full border border-[var(--edge)] bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold transition hover:bg-white/20">
    {children}
  </button>
);

function ConnectionsStep({ gmailResult, onNext }) {
  const [c, setC] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { api.connections().then(setC).catch((e) => setError(e.message)); }, []);

  const gmail = c?.gmail;
  const connectGmail = () => { remember("connections"); api.connectGmail("setup"); };

  return (
    <GlassBox wide>
      <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 2 of {DEMO ? 2 : 3}</p>
      <h2 className="display mt-3 text-[34px] leading-tight">Connections</h2>
      <p className="muted mt-2 text-[14px]">Connect what you use. You can do any of this later in Settings.</p>
      {gmailResult === "error" && <p className="mt-3 text-[13px] text-red-300">Gmail didn't connect. Try again, or skip it for now.</p>}
      {error && <p className="mt-3 text-[13px] text-red-300">{error}</p>}

      {!c && !error ? (
        <div className="muted mt-8 flex items-center gap-2 text-[13px]"><Loader2 size={14} className="animate-spin" /> Checking what's connected…</div>
      ) : c ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Row icon={<Mail size={18} />} name="Gmail" wide
            detail={gmail.connected ? gmail.email : gmail.configured ? "Keys saved. Sign in with Google to finish." : "Send emails, track replies, save reply drafts"}
            status={gmail.connected ? <Connected /> : gmail.configured ? <SmallButton onClick={connectGmail}>Connect</SmallButton> : open !== "gmail" && <SmallButton onClick={() => setOpen("gmail")}>Set up</SmallButton>}>
            {!gmail.configured && open === "gmail" && (
              <GoogleSetup redirectUri={gmail.redirectUri} onSaved={(next) => { setC(next); setOpen(null); }} />
            )}
          </Row>

          <Row icon={<CalendarDays size={18} />} name="Google Calendar"
            detail={gmail.connected && gmail.calendar ? "Your events, call invites and open times" : gmail.connected ? "Reconnect Google to allow Calendar" : "Connects when you sign in with Google"}
            status={gmail.connected && gmail.calendar ? <Connected /> : gmail.connected ? <SmallButton onClick={connectGmail}>Reconnect</SmallButton> : <span className="faint text-[12px]">With Gmail</span>} />

          <Row icon={<LinkedInMark size={18} />} name="LinkedIn"
            detail="Profile links on your contacts. Apollo fills them in."
            status={<span className="faint text-[12px]">{c.apollo.connected ? "On" : "Built in"}</span>} />

          <Row icon={<Search size={18} />} name="Apollo" detail={c.apollo.connected ? `Key ending ${c.apollo.last4}` : "Find work emails for people you want to reach"}
            status={c.apollo.connected ? <Connected /> : open !== "apollo" && <SmallButton onClick={() => setOpen("apollo")}>Connect</SmallButton>}>
            {!c.apollo.connected && open === "apollo" && (
              <KeyField service="apollo" placeholder="Paste your Apollo API key" href="https://developer.apollo.io/#/keys"
                help={<>Click <b>Create new key</b> and turn on <b>Set as master key</b> (Automation needs it). Each email lookup uses Apollo credits.</>}
                onConnected={(next) => { setC(next); setOpen(null); }} />
            )}
          </Row>

          <Row icon={<Sparkles size={18} />} name="AI email breakdowns"
            detail={c.anthropic.connected ? (c.anthropic.viaSettings ? "Turned on in site settings" : `Key ending ${c.anthropic.last4}`) : "Plain-language summary of each email"}
            status={c.anthropic.connected ? <Connected label="On" /> : open !== "anthropic" && <SmallButton onClick={() => setOpen("anthropic")}>Connect</SmallButton>}>
            {!c.anthropic.connected && open === "anthropic" && (
              <KeyField service="anthropic" placeholder="Paste your Anthropic API key" href="https://console.anthropic.com/settings/keys"
                help="Create one at console.anthropic.com. Breakdowns cost a fraction of a cent each."
                onConnected={(next) => { setC(next); setOpen(null); }} />
            )}
          </Row>
        </div>
      ) : null}

      <div className="mt-7 flex items-center justify-end gap-2">
        <Quiet onClick={onNext}>Skip for now</Quiet>
        <Primary onClick={onNext}>{DEMO ? "Open dashboard" : "Continue"} <ArrowRight size={15} /></Primary>
      </div>
    </GlassBox>
  );
}

/* ───────────── step 3: hobbies ───────────── */

export function HobbyPicker({ value, onChange }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {HOBBIES.map((h) => {
        const on = value.includes(h.id);
        return (
          <li key={h.id}>
            <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(h.id)}
              className={`flex w-full items-center gap-3 rounded-[16px] border px-3 py-2.5 text-left transition ${on ? "border-[var(--p-strong)] bg-[color-mix(in_srgb,var(--p-strong)_14%,transparent)]" : "border-[var(--edge)] hover:bg-[var(--tile-hover)]"}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${on ? "bg-[var(--p-deep)] text-white" : "tile"}`}><h.icon size={16} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold">{h.label}</span>
                <span className="faint block truncate text-[11px]">{h.blurb}</span>
              </span>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${on ? "border-transparent bg-[var(--p-deep)] text-white" : "border-[var(--edge)]"}`}>{on && <Check size={12} strokeWidth={3} />}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function HobbiesStep({ initial, onNext }) {
  const [picked, setPicked] = useState(() => (Array.isArray(initial) ? initial : []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setBusy(true); setError("");
    try { await api.save("settings", { settings: { hobbies: picked } }); onNext(); }
    catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <GlassBox wide>
      <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 3 of 3</p>
      <h2 className="display mt-3 text-[34px] leading-tight">What are you into?</h2>
      <p className="muted mt-2 text-[14px]">Pick any. They show up under Hobbies in the left bar, and you can change them in Settings.</p>
      <div className="mt-5"><HobbyPicker value={picked} onChange={setPicked} /></div>
      {error && <p className="mt-3 text-[13px] text-red-300">{error}</p>}
      <div className="mt-6 flex items-center justify-between gap-3">
        <span className="faint text-[12px]">{picked.length ? `${picked.length} picked` : "You can skip this"}</span>
        <Primary busy={busy} onClick={submit}>{picked.length ? "Finish" : "Skip and finish"} <ArrowRight size={15} /></Primary>
      </div>
    </GlassBox>
  );
}

/* ───────────── the flow ───────────── */

export default function Setup({ settings, onDone, onExplore }) {
  const params = new URLSearchParams(window.location.search);
  const gmailResult = params.get("gmail");
  const [step, setStep] = useState(() => (gmailResult ? "connections" : resumeStep()));
  const [leaving, setLeaving] = useState(false);
  const [name, setName] = useState(settings?.name || "");

  useEffect(() => {
    if (gmailResult) window.history.replaceState(null, "", window.location.pathname);
  }, [gmailResult]);

  const next = (to, delay = 550) => {
    setLeaving(true);
    setTimeout(() => { setStep(to); remember(to); setLeaving(false); }, delay);
  };

  const finish = async () => {
    try { sessionStorage.removeItem(RESUME_KEY); } catch {}
    try { await api.save("settings", { settings: { onboarded: true } }); } catch {}
    await onDone();
  };

  const finishWithTransition = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(finish, 550);
  };

  return (
    <div className="setup-root fixed inset-0 z-40 grid place-items-center overflow-y-auto px-4 py-10">
      <div key={step} className={`setup-step flex w-full justify-center ${leaving ? (step === "intro" ? "is-fading-far" : "is-leaving") : ""}`}>
        {step === "intro" && (onExplore ? (
          <DemoWelcome onExplore={() => { if (!leaving) onExplore(); }} onSetup={() => { if (!leaving) next("name", 900); }} />
        ) : (
          <div className="flex flex-col items-center gap-6 text-center">
            <p className="setup-ink text-[12px] font-semibold uppercase tracking-[0.22em] text-white/80 [text-shadow:0_1px_12px_rgb(0_0_0/0.5)]">Outreach Dashboard</p>
            <button type="button" onClick={() => next("name", 900)} className="engage-pill engage-pill--intro">
              Engage set up
            </button>
            <p className="setup-ink max-w-xs text-[13px] text-white/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.55)]">Takes about a minute. Add your name, connect your email, pick your hobbies, and you're in.</p>
          </div>
        ))}
        {step === "name" && <NameStep initial={name} onNext={(n) => { setName(n); next("connections"); }} />}
        {step === "connections" && <ConnectionsStep gmailResult={gmailResult} onNext={DEMO ? finishWithTransition : () => next("hobbies")} />}
        {step === "hobbies" && <HobbiesStep initial={settings?.hobbies} onNext={finishWithTransition} />}
      </div>
    </div>
  );
}
