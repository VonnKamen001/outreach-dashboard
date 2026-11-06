// First-run setup: Engage set up → your name → connections → background → Engage Dashboard.
// Shown once (until settings.onboardedAt is saved). The test site sets VITE_ONBOARDING_ALWAYS=true to replay it.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ExternalLink, Loader2, Mail, Search, Sparkles } from "lucide-react";
import { api } from "../lib/api.js";
import { BACKGROUNDS, applyBackground, thumbOf } from "../lib/backgrounds.js";
import GoogleSetup from "../components/GoogleSetup.jsx";

const STEPS = ["intro", "name", "connections", "background", "engage"];
const RESUME_KEY = "setupStep";

const remember = (step) => { try { sessionStorage.setItem(RESUME_KEY, step); } catch {} };
const resumeStep = () => {
  try {
    const s = sessionStorage.getItem(RESUME_KEY);
    return STEPS.includes(s) ? s : "intro";
  } catch { return "intro"; }
};
const currentBackground = () => { try { return localStorage.getItem("background") || "la-jolla"; } catch { return "la-jolla"; } };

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
        <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 1 of 3</p>
        <h2 className="display mt-3 text-[34px] leading-tight">What is your name?</h2>
        <p className="muted mt-2 text-[14px]">It goes on your dashboard and on the emails you send.</p>
        <input ref={ref} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name"
          placeholder="First and last name"
          className="tile mt-6 w-full rounded-[16px] px-4 py-3.5 text-[17px] outline-none placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)]" />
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
  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[12px] font-semibold text-emerald-300">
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
      <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 2 of 3</p>
      <h2 className="display mt-3 text-[34px] leading-tight">Connections</h2>
      <p className="muted mt-2 text-[14px]">Connect what you use. You can do any of this later in Settings.</p>
      {gmailResult === "error" && <p className="mt-3 text-[13px] text-red-300">Gmail didn't connect. Try again, or skip it for now.</p>}
      {error && <p className="mt-3 text-[13px] text-red-300">{error}</p>}

      {!c && !error ? (
        <div className="muted mt-8 flex items-center gap-2 text-[13px]"><Loader2 size={14} className="animate-spin" /> Checking what's connected…</div>
      ) : c ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Row icon={<Mail size={18} />} name="Gmail" wide={!gmail.configured && open === "gmail"}
            detail={gmail.connected ? gmail.email : gmail.configured ? "Keys saved. Sign in with Google to finish." : "Send emails and track replies"}
            status={gmail.connected ? <Connected /> : gmail.configured ? <SmallButton onClick={connectGmail}>Connect</SmallButton> : open !== "gmail" && <SmallButton onClick={() => setOpen("gmail")}>Set up</SmallButton>}>
            {!gmail.configured && open === "gmail" && (
              <GoogleSetup redirectUri={gmail.redirectUri} onSaved={(next) => { setC(next); setOpen(null); }} />
            )}
          </Row>

          <Row icon={<Mail size={18} />} name="Outlook" detail="Microsoft 365 and Outlook.com"
            status={<span className="faint rounded-full border border-[var(--edge)] px-3 py-1.5 text-[12px]">Coming soon</span>} />

          <Row icon={<Search size={18} />} name="Apollo" detail={c.apollo.connected ? `Key ending ${c.apollo.last4}` : "Find work emails for people you want to reach"}
            status={c.apollo.connected ? <Connected /> : open !== "apollo" && <SmallButton onClick={() => setOpen("apollo")}>Connect</SmallButton>}>
            {!c.apollo.connected && open === "apollo" && (
              <KeyField service="apollo" placeholder="Paste your Apollo API key" href="https://app.apollo.io/#/settings/integrations/api"
                help="In Apollo: Settings → Integrations → API. Each email lookup uses Apollo credits."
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
        <Primary onClick={onNext}>Continue <ArrowRight size={15} /></Primary>
      </div>
    </GlassBox>
  );
}

function BackgroundStep({ onNext }) {
  const original = useRef(currentBackground());
  const [picked, setPicked] = useState(original.current);
  const [busy, setBusy] = useState(false);

  const pick = (id) => { setPicked(id); applyBackground(id); };
  const skip = () => { applyBackground(original.current); onNext(); };
  const use = async () => {
    setBusy(true);
    try { await api.save("settings", { settings: { background: picked } }); } catch {}
    onNext();
  };

  return (
    <GlassBox wide>
      <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 3 of 3 · optional</p>
      <h2 className="display mt-3 text-[34px] leading-tight">Pick a background</h2>
      <p className="muted mt-2 text-[14px]">Tap one to try it behind this window. You can change it anytime in Settings.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} type="button" onClick={() => pick(b.id)} aria-pressed={picked === b.id}
            className={`group relative overflow-hidden rounded-[18px] border-2 text-left transition ${picked === b.id ? "border-white shadow-[0_0_0_4px_rgb(255_255_255/0.18)]" : "border-transparent hover:border-white/40"}`}>
            <img src={thumbOf(b)} alt="" className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2 pt-6 text-[12px] font-semibold text-white">{b.name}</span>
            {picked === b.id && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white text-black"><Check size={14} /></span>}
          </button>
        ))}
      </div>
      <div className="mt-7 flex items-center justify-end gap-2">
        <Quiet onClick={skip}>Skip</Quiet>
        <Primary busy={busy} onClick={use}>Use this background <ArrowRight size={15} /></Primary>
      </div>
    </GlassBox>
  );
}

/* ───────────── the final button: dissolves slowly into dust ───────────── */

const DISSOLVE_MS = 2600;

function EngageButton({ onGone }) {
  const btn = useRef(null);
  const fn = useRef(null);
  const disp = useRef(null);
  const [going, setGoing] = useState(false);
  const [dust, setDust] = useState([]);

  const go = () => {
    if (going) return;
    setGoing(true);
    const r = btn.current.getBoundingClientRect();
    setDust(Array.from({ length: 90 }, (_, i) => {
      const fx = Math.random();
      return {
        id: i,
        x: r.left + fx * r.width, y: r.top + Math.random() * r.height,
        dx: 40 + Math.random() * 140, dy: -(30 + Math.random() * 120),
        size: 1.5 + Math.random() * 3,
        delay: Math.random() * DISSOLVE_MS * 0.75,
        dur: 1100 + Math.random() * 900,
      };
    }));
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / DISSOLVE_MS);
      const e = p * p * (3 - 2 * p); // ease in and out
      fn.current?.setAttribute("intercept", String(1 - e * 9));
      disp.current?.setAttribute("scale", String(e * 70));
      if (p < 1) requestAnimationFrame(tick);
      else setTimeout(onGone, 500);
    };
    requestAnimationFrame(tick);
  };

  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="engage-dissolve" x="-30%" y="-80%" width="160%" height="260%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="4" result="noise" />
          {/* noise → alpha mask; lowering the intercept eats the button away grain by grain */}
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="grain" />
          <feComponentTransfer in="grain" result="mask"><feFuncA ref={fn} type="linear" slope="8" intercept="1" /></feComponentTransfer>
          <feComposite in="SourceGraphic" in2="mask" operator="in" result="cut" />
          <feDisplacementMap ref={disp} in="cut" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <button ref={btn} type="button" onClick={go} disabled={going}
        style={going ? { filter: "url(#engage-dissolve)" } : undefined}
        className={`engage-pill ${going ? "is-going" : ""}`}>
        Engage Dashboard <ArrowRight size={18} className="engage-arrow" />
      </button>
      {dust.map((d) => (
        <span key={d.id} className="engage-dust" aria-hidden
          style={{ left: d.x, top: d.y, width: d.size, height: d.size, "--dx": `${d.dx}px`, "--dy": `${d.dy}px`, animationDelay: `${d.delay}ms`, animationDuration: `${d.dur}ms` }} />
      ))}
    </>
  );
}

/* ───────────── the flow ───────────── */

export default function Setup({ settings, onDone }) {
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

  const first = name.trim().split(/\s+/)[0];

  return (
    <div className="setup-root fixed inset-0 z-40 grid place-items-center overflow-y-auto px-4 py-10">
      <div key={step} className={`setup-step flex w-full justify-center ${leaving ? (step === "intro" ? "is-fading-far" : "is-leaving") : ""}`}>
        {step === "intro" && (
          <div className="flex flex-col items-center gap-6 text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-white/80 [text-shadow:0_1px_12px_rgb(0_0_0/0.5)]">Outreach Dashboard</p>
            <button type="button" onClick={() => next("name", 900)} className="engage-pill engage-pill--intro">
              Engage set up
            </button>
            <p className="max-w-xs text-[13px] text-white/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.55)]">Takes about a minute. Connect your email, pick a look, and you're in.</p>
          </div>
        )}
        {step === "name" && <NameStep initial={name} onNext={(n) => { setName(n); next("connections"); }} />}
        {step === "connections" && <ConnectionsStep gmailResult={gmailResult} onNext={() => next("background")} />}
        {step === "background" && <BackgroundStep onNext={() => next("engage", 750)} />}
        {step === "engage" && (
          <div className="flex flex-col items-center gap-7 text-center">
            <p className="display text-[22px] text-white/90 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">{first ? `You're all set, ${first}.` : "You're all set."}</p>
            <EngageButton onGone={finish} />
          </div>
        )}
      </div>
    </div>
  );
}
