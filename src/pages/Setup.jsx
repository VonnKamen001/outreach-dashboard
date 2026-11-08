// First-run setup: Engage set up → your name → connections → background → Engage Dashboard.
// Shown once (until settings.onboardedAt is saved). The test site sets VITE_ONBOARDING_ALWAYS=true to replay it.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CalendarDays, Check, ExternalLink, Loader2, Mail, Search, Sparkles } from "lucide-react";
import { LinkedInMark } from "../components/ContactDrawer.jsx";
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
      <p className="faint text-[11px] font-semibold uppercase tracking-[0.16em]">Step 2 of 3</p>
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

/* ───────────── the final button: pixelates, then breaks apart into drifting pixels ───────────── */

const PIXEL = 6;          // size of each pixel block, in CSS px
const MOSAIC_MS = 650;    // button turns blocky
const SWEEP_MS = 1700;    // pixels start breaking off, left to right
const FLY_MS = 1100;      // how long each pixel drifts before it's gone

// Redraw the pill on a canvas so it can be cut into pixels.
function paintPill(btn) {
  const r = btn.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const c = document.createElement("canvas");
  c.width = Math.ceil(r.width * dpr); c.height = Math.ceil(r.height * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  const h = r.height, w = r.width, rad = h / 2;
  const pill = new Path2D();
  pill.moveTo(rad, 0); pill.arcTo(w, 0, w, h, rad); pill.arcTo(w, h, 0, h, rad); pill.arcTo(0, h, 0, 0, rad); pill.arcTo(0, 0, w, 0, rad); pill.closePath();
  // colors come from the button's CSS (--pill-top/--pill-bottom/--pill-edge), so the pixels match what you see
  const cs = getComputedStyle(btn);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  const dark = Boolean(cs.getPropertyValue("--pill-top").trim());
  const fill = g.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, v("--pill-top", "rgba(255,255,255,0.34)")); fill.addColorStop(1, v("--pill-bottom", "rgba(255,255,255,0.16)"));
  if (!dark) { g.fillStyle = "rgba(40,30,25,0.18)"; g.fill(pill); }
  g.fillStyle = fill; g.fill(pill);
  g.strokeStyle = v("--pill-edge", "rgba(255,255,255,0.55)"); g.lineWidth = 1.2; g.stroke(pill);
  // label + arrow where the real ones sit
  const label = btn.querySelector("[data-label]").getBoundingClientRect();
  g.fillStyle = "#fff"; g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textBaseline = "middle";
  g.fillText("Engage Dashboard", label.left - r.left, h / 2 + 0.5);
  const arrow = btn.querySelector("svg")?.getBoundingClientRect();
  if (arrow) {
    const ax = arrow.left - r.left, ay = arrow.top - r.top, s = arrow.width / 24;
    g.strokeStyle = "#fff"; g.lineWidth = 2 * s; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(ax + 5 * s, ay + 12 * s); g.lineTo(ax + 19 * s, ay + 12 * s);
    g.moveTo(ax + 12 * s, ay + 5 * s); g.lineTo(ax + 19 * s, ay + 12 * s); g.lineTo(ax + 12 * s, ay + 19 * s); g.stroke();
  }
  return { canvas: c, rect: r, dpr };
}

// Average each PIXEL×PIXEL block into one colored square.
function toBlocks({ canvas, rect, dpr }) {
  const g = canvas.getContext("2d");
  const { data, width } = g.getImageData(0, 0, canvas.width, canvas.height);
  const blocks = [];
  const step = PIXEL * dpr;
  for (let by = 0; by < canvas.height; by += step) {
    for (let bx = 0; bx < canvas.width; bx += step) {
      let R = 0, G = 0, B = 0, A = 0, n = 0;
      for (let y = by; y < Math.min(by + step, canvas.height); y += 2) {
        for (let x = bx; x < Math.min(bx + step, canvas.width); x += 2) {
          const i = (y * width + x) * 4, a = data[i + 3] / 255;
          R += data[i] * a; G += data[i + 1] * a; B += data[i + 2] * a; A += a; n++;
        }
      }
      if (A / n < 0.04) continue;
      const x = rect.left + bx / dpr, y = rect.top + by / dpr;
      const along = (bx / canvas.width);
      blocks.push({
        x, y, ox: x, oy: y,
        color: `rgb(${R / A | 0},${G / A | 0},${B / A | 0})`, alpha: Math.min(1, A / n),
        // break off left to right, with a ragged edge
        at: MOSAIC_MS + along * SWEEP_MS + (Math.random() - 0.5) * 380,
        vx: 18 + Math.random() * 70, vy: -(14 + Math.random() * 60), spin: Math.random() < 0.5,
      });
    }
  }
  return blocks;
}

function EngageButton({ onGone }) {
  const btn = useRef(null);
  const stage = useRef(null);
  const [going, setGoing] = useState(false);

  const go = () => {
    if (going) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setGoing(true); setTimeout(onGone, 300); return; }
    const pill = paintPill(btn.current);
    const blocks = toBlocks(pill);
    setGoing(true);

    const cv = stage.current, dpr = pill.dpr;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    const small = document.createElement("canvas");
    const { rect } = pill;
    const end = MOSAIC_MS + SWEEP_MS + FLY_MS + 400;
    const start = performance.now();

    const frame = (now) => {
      const t = Math.max(0, now - start);
      g.clearRect(0, 0, innerWidth, innerHeight);
      if (t < MOSAIC_MS) {
        // step 1: the button gets blockier, in a few hard steps
        const k = Math.min(1, t / MOSAIC_MS);
        const size = [1.5, 2.5, 3.5, 5, PIXEL][Math.min(4, Math.floor(k * 5))];
        small.width = Math.max(1, Math.round(rect.width / size)); small.height = Math.max(1, Math.round(rect.height / size));
        const sg = small.getContext("2d"); sg.imageSmoothingEnabled = true;
        sg.clearRect(0, 0, small.width, small.height); sg.drawImage(pill.canvas, 0, 0, small.width, small.height);
        g.drawImage(small, rect.left, rect.top, rect.width, rect.height);
      } else {
        // step 2: pixels break off and drift up and away
        for (const b of blocks) {
          const life = (t - b.at) / FLY_MS;
          if (life >= 1) continue;
          let size = PIXEL, alpha = b.alpha;
          if (life > 0) {
            const e = life * life;
            b.x = b.ox + b.vx * life * 1.6 + Math.sin(life * 9 + b.oy) * 3;
            b.y = b.oy + b.vy * life * 1.6 - e * 30;
            size = PIXEL * (1 - life * 0.65);
            alpha = b.alpha * (1 - e) * (Math.random() < 0.12 ? 0.45 : 1); // a little flicker
          } else if (life > -0.12) {
            alpha = b.alpha * (Math.random() < 0.5 ? 1 : 0.6); // shimmer just before letting go
          }
          g.globalAlpha = Math.max(0, alpha);
          g.fillStyle = b.color;
          g.fillRect(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(size)), Math.max(1, Math.round(size)));
        }
        g.globalAlpha = 1;
      }
      if (t < end) requestAnimationFrame(frame);
      else { g.clearRect(0, 0, innerWidth, innerHeight); onGone(); }
    };
    requestAnimationFrame(frame);
  };

  return (
    <>
      <button ref={btn} type="button" onClick={go} disabled={going}
        className={`engage-pill ${going ? "is-going" : ""}`}>
        <span data-label>Engage Dashboard</span> <ArrowRight size={18} className="engage-arrow" />
      </button>
      {/* on <body> so the animated setup box above can't clip or shift it */}
      {createPortal(<canvas ref={stage} aria-hidden style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", zIndex: 60, pointerEvents: "none" }} />, document.body)}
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
            <p className="setup-ink text-[12px] font-semibold uppercase tracking-[0.22em] text-white/80 [text-shadow:0_1px_12px_rgb(0_0_0/0.5)]">Outreach Dashboard</p>
            <button type="button" onClick={() => next("name", 900)} className="engage-pill engage-pill--intro">
              Engage set up
            </button>
            <p className="setup-ink max-w-xs text-[13px] text-white/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.55)]">Takes about a minute. Connect your email, pick a look, and you're in.</p>
          </div>
        )}
        {step === "name" && <NameStep initial={name} onNext={(n) => { setName(n); next("connections"); }} />}
        {step === "connections" && <ConnectionsStep gmailResult={gmailResult} onNext={() => next("background")} />}
        {step === "background" && <BackgroundStep onNext={() => next("engage", 750)} />}
        {step === "engage" && (
          <div className="engage-wrap flex flex-col items-center gap-7 text-center">
            <p className="setup-ink engage-title display text-[22px] text-white/90 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">{first ? `You're all set, ${first}.` : "You're all set."}</p>
            <EngageButton onGone={finish} />
          </div>
        )}
      </div>
    </div>
  );
}
