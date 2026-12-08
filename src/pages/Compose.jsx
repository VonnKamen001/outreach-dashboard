import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CalendarDays, Check, Clock, FlaskConical, Loader2, Mail, RefreshCw, Search, Send, X } from "lucide-react";
import { Chip, StatusPill } from "../components/Card.jsx";
import Explainer from "../components/Explainer.jsx";
import { api, DEMO } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { FIELDS, fill, missingFields, previewParts } from "../lib/templates.js";
import { openSlots, slotsText } from "../lib/slots.js";

const LABELS = { first_name: "First name", firm: "Firm", role: "Role", school: "School" };
// The owner's school is filled in for them; everyone else types their own.
const blankFor = (owner) => ({ to: "", first_name: "", firm: "", role: "", school: owner ? "UC San Diego" : "" });

export default function Compose() {
  const { emails: log, reload, notify, templates, gmail, ai, scheduled = [], owner } = useOutreach();
  const blank = blankFor(owner);
  const [linkedin, setLinkedin] = useState("");
  const [receipt, setReceipt] = useState(null);
  const inFlight = useRef(false);
  const [timesBusy, setTimesBusy] = useState(false);
  const [tplId, setTplId] = useState(null);
  const [variant, setVariant] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [breakdown, setBreakdown] = useState(null);
  const [v, setV] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    const pre = Object.fromEntries(["to", ...FIELDS].map((k) => [k, p.get(k) || ""]).filter(([, x]) => x));
    return { ...blank, ...pre };
  });
  const [phase, setPhase] = useState("edit"); // edit | confirm | sending | sent
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const tpl = templates.find((t) => t.id === tplId);

  // For A/B templates, use whichever version has been sent less so far.
  const pickVariant = (t) => {
    if (!t.abTest || !t.b?.subject) return "A";
    const mine = log.filter((e) => e.templateId === t.id);
    return mine.filter((e) => e.variant === "B").length < mine.filter((e) => e.variant !== "B").length ? "B" : "A";
  };
  const load = (t, which) => {
    const w = which || pickVariant(t);
    setTplId(t.id); setVariant(t.abTest ? w : null);
    setSubject(w === "B" ? t.b.subject : t.subject); setBody(w === "B" ? t.b.body : t.body);
    setBreakdown(null); setPhase("edit");
  };
  useEffect(() => {
    if (tplId || !templates.length) return;
    const want = new URLSearchParams(window.location.search).get("template");
    load(templates.find((t) => t.id === want) || templates[0]);
  }, [templates]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (t) => load(t);
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setPhase("edit"); setError(""); };

  const preview = useMemo(() => ({ subject: fill(subject, v), body: fill(body, v) }), [subject, body, v]);
  const draftKey = JSON.stringify([preview.subject, preview.body]);
  const explanation = breakdown?.key === draftKey ? breakdown.value : null;
  const missing = missingFields(subject + "\n" + body, v);
  const validTo = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v.to.trim());
  const ready = gmail?.connected && validTo && !missing.length && preview.subject.trim() && preview.body.trim();

  const send = async (at = null) => {
    if (inFlight.current || !ready) return;
    inFlight.current = true;
    const recipient = v.to.trim();
    setPhase("sending");
    setError("");
    try {
      const result = await api.send({
        to: recipient, subject: preview.subject, body: preview.body,
        template: tpl?.name || "Custom", templateId: tpl?.id || null, variant, explanation,
        fields: { first_name: v.first_name, firm: v.firm, role: v.role, school: v.school },
        linkedin, ...(at ? { sendAt: at.toISOString() } : {}),
      });
      setBreakdown(null);
      setReceipt({ at, recipient, scheduledId: result.scheduled?.id });
      notify(at ? "Email scheduled" : DEMO ? "Demo email sent" : "Email sent", {
        undo: result.scheduled?.id ? async () => {
          await api.scheduledAction("cancel", result.scheduled.id);
          setReceipt((current) => current?.scheduledId === result.scheduled.id ? { ...current, canceled: true } : current);
          await reload();
        } : undefined,
      });
      reload();
      setPhase("sent");
    } catch (err) {
      setError(err.message);
      setPhase("edit");
    } finally {
      inFlight.current = false;
    }
  };

  const next = () => { setV({ ...blank, school: v.school }); setLinkedin(""); setReceipt(null); setPhase("edit"); };

  // Adds a few open times from your Google Calendar to the end of the message.
  const addTimes = async () => {
    setTimesBusy(true); setError("");
    try {
      const { busy } = await api.busy(10);
      const slots = openSlots(busy, { days: 10 });
      if (!slots.length) { setError("No open weekday times in the next 10 days."); return; }
      setBody((b) => `${b.replace(/\s+$/, "")}\n\nWould any of these times work for a quick call?\n${slotsText(slots)}\n`);
      setPhase("edit");
    } catch (e) { setError(e.message); }
    finally { setTimesBusy(false); }
  };

  const sync = async () => {
    setSyncing(true);
    try { await api.syncReplies(); await reload(); } catch (err) { setError(err.message); }
    setSyncing(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Compose</h1>
          <p className="muted text-[12px]">Pick a template, fill in the person, check the preview, send from your Gmail</p>
        </div>
        {gmail?.connected && (
          <span className="tile flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px]">
            <i className="h-1.5 w-1.5 rounded-full bg-[var(--good)]" /> Sending as {gmail.email}
          </span>
        )}
      </header>

      {gmail && !gmail.connected && (
        <div className="tile flex flex-wrap items-center justify-between gap-3 rounded-[18px] p-4">
          <p className="flex items-center gap-2 text-[13px]"><AlertTriangle size={15} className="text-[var(--warn)]" /> Gmail isn't connected yet, so emails can't be sent.</p>
          <Link to="/settings" className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white">Connect Gmail</Link>
        </div>
      )}

      <div className="flex flex-wrap gap-1">
        {templates.map((t) => <Chip key={t.id} active={tplId === t.id} onClick={() => pick(t)}>{t.name}</Chip>)}
        <Link to="/templates" className="faint px-2 py-1 text-[11px] hover:text-[var(--ink)]">Edit templates</Link>
      </div>
      {tpl?.abTest && tpl.b?.subject && (
        <p className="flex flex-wrap items-center gap-2 text-[11px]">
          <FlaskConical size={12} className="text-accent" /> A/B test: using version <b>{variant}</b>
          <button onClick={() => load(tpl, variant === "A" ? "B" : "A")} className="tile rounded-full px-2 py-0.5">Switch to {variant === "A" ? "B" : "A"}</button>
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Editor */}
        <section className="tile flex min-w-0 flex-col gap-3 rounded-[20px] p-4">
          <Field id="to" label="To" value={v.to} onChange={set("to")} placeholder="name@firm.com" type="email" invalid={v.to && !validTo} />
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            {FIELDS.map((f) => (
              <Field key={f} id={f} label={LABELS[f]} value={v[f]} onChange={set(f)} placeholder={`{${f}}`} invalid={missing.includes(f)} />
            ))}
          </div>
          <FindEmail first={v.first_name} firm={v.firm} onFound={(r) => { setLinkedin(r.linkedin || ""); setV((cur) => ({ ...cur, to: r.email, first_name: cur.first_name || r.first_name, firm: cur.firm || r.firm, role: cur.role || r.title })); setPhase("edit"); }} />
          <Field id="subject" label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setBreakdown(null); setPhase("edit"); }} />
          <label htmlFor="body" className="flex flex-col gap-1.5">
            <span className="faint flex items-center justify-between gap-2 text-[11px]">
              <span>Message · personalization like {"{name}"} fills in automatically</span>
              {gmail?.calendar && (
                <button type="button" onClick={addTimes} disabled={timesBusy} className="tile inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--ink)]">
                  {timesBusy ? <Loader2 size={12} className="animate-spin" /> : <CalendarDays size={12} />} Add my open times
                </button>
              )}
            </span>
            <textarea
              id="body" value={body} onChange={(e) => { setBody(e.target.value); setBreakdown(null); setPhase("edit"); }} rows={12}
              className="tile resize-y rounded-2xl px-3.5 py-3 text-[13px] leading-relaxed outline-none"
            />
          </label>
        </section>

        {/* Preview + send */}
        <section className="panel flex min-w-0 flex-col rounded-[20px] p-4">
          <div className="flex items-center justify-between">
            <h2 id="email-preview" className="scroll-mt-4 text-[13px] font-medium">Live preview</h2>
            <Mail size={14} className="faint" />
          </div>
          <dl className="mt-3 grid grid-cols-[52px_1fr] gap-y-1.5 border-b border-[var(--edge)] pb-3 text-[12px]">
            <dt className="faint">From</dt><dd className="truncate">{gmail?.email || "your Gmail"}</dd>
            <dt className="faint">To</dt><dd className="truncate">{v.to || "—"}</dd>
            <dt className="faint">Subject</dt><dd className="min-w-0 break-words font-medium">{highlight(subject, v)}</dd>
          </dl>
          <div className="mt-3 flex-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed">{highlight(body, v)}</div>

          <div className="mt-3 border-t border-[var(--edge)] pt-3">
            {ai || explanation ? (
              <Explainer key={draftKey} subject={preview.subject} body={preview.body} initial={explanation} onResult={(value) => setBreakdown({ key: draftKey, value })} compact />
            ) : (
              <p className="faint text-[11px]">Connect an AI key in Settings to get a plain-language breakdown of each email before you send it.</p>
            )}
          </div>

          {missing.length > 0 && (
            <p className="mt-3 text-[12px] text-[var(--warn)]">Still empty: {missing.map((m) => LABELS[m]).join(", ")}</p>
          )}
          {error && <p role="alert" className="mt-3 text-[12px] text-[var(--warn)]">{error}</p>}

          <div className="mt-4">
            <AnimatePresence initial={false}>
              {phase === "edit" && (
                <motion.button key="a" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  disabled={!ready} onClick={() => setPhase("confirm")}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-accent py-2.5 text-[13px] font-medium text-white transition hover:brightness-110 disabled:opacity-40">
                  <Send size={14} /> Review and send
                </motion.button>
              )}
              {phase === "confirm" && (
                <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-2">
                  <p className="text-center text-[12px]">Send this to <b>{v.to}</b> from <b>{gmail?.email}</b>?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setPhase("edit")} className="tile rounded-full py-2.5 text-[13px] font-medium">Keep editing</button>
                    <button onClick={() => send()} className="rounded-full bg-accent py-2.5 text-[13px] font-medium text-white">Send now</button>
                  </div>
                  <SchedulePicker onPick={send} />
                </motion.div>
              )}
              {phase === "sending" && (
                <motion.p key="c" className="flex items-center justify-center gap-2 py-2.5 text-[13px]"><Loader2 size={14} className="animate-spin" /> Sending…</motion.p>
              )}
              {phase === "sent" && receipt && (
                <div key="d" className="sent-receipt flex flex-col items-center gap-2">
                  <p className="flex items-center gap-2 text-center text-[13px]" role="status">
                    <span className="sent-check grid size-7 shrink-0 place-items-center rounded-full bg-[var(--good)]/15 text-[var(--good)]"><Check size={15} aria-hidden="true" /></span>
                    {receipt.canceled ? "Scheduled email canceled." : receipt.at ? `Scheduled for ${whenLabel(receipt.at)}.` : DEMO ? `Demo email sent to ${receipt.recipient}.` : `Sent to ${receipt.recipient}. It’s in your Gmail Sent folder.`}
                  </p>
                  <button onClick={next} className="tile rounded-full px-4 py-2 text-[12px] font-medium">Write the next one</button>
                </div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      {scheduled.length > 0 && <ScheduledList items={scheduled} reload={reload} />}

      {/* Sent log */}
      <section className="tile rounded-[20px] p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[13px] font-medium">Recent emails</h2>
          <button onClick={sync} disabled={syncing || !gmail?.connected} className="tile flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium disabled:opacity-40">
            <RefreshCw size={12} className={syncing ? "animate-spin" : ""} /> Check for replies
          </button>
        </div>
        {log.length === 0 ? (
          <p className="faint py-6 text-center text-[12px]">Nothing sent yet. Your first email will show up here, and replies are checked every hour.</p>
        ) : (
          <ul className="divide-y divide-[var(--edge)]">
            {log.slice(0, 12).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[12px]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.subject}</span>
                  <span className="faint block truncate text-[11px]">{e.to} · {e.template}</span>
                </span>
                <span className="faint tabular text-[11px]">{new Date(e.sentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                <StatusPill status={e.bounced ? "Bounced" : e.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ───────────── scheduled send ───────────── */

const at8 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 0);
const whenLabel = (d) => new Date(d).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const localInput = (d) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

// Morning emails get read: offer tomorrow 8am and the next weekday 8am, or any time you pick.
function presets(now = new Date()) {
  const out = [];
  const tomorrow = at8(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  out.push({ label: `Tomorrow, 8 AM`, at: tomorrow });
  const wk = new Date(tomorrow);
  while (wk.getDay() === 0 || wk.getDay() === 6 || +wk === +tomorrow) wk.setDate(wk.getDate() + 1);
  out.push({ label: `${wk.toLocaleDateString("en-US", { weekday: "long" })}, 8 AM`, at: wk });
  return out;
}

function SchedulePicker({ onPick }) {
  const [custom, setCustom] = useState(false);
  const [value, setValue] = useState(() => localInput(at8(new Date(Date.now() + 864e5))));
  return (
    <div className="flex flex-col items-center gap-2 pt-1">
      <span className="faint flex items-center gap-1 text-[11px]"><Clock size={12} /> Or schedule it</span>
      <div className="flex flex-wrap justify-center gap-1.5">
        {presets().map((p) => (
          <button key={p.label} onClick={() => onPick(p.at)} className="tile rounded-full px-3 py-1.5 text-[12px] font-medium">{p.label}</button>
        ))}
        <button onClick={() => setCustom(!custom)} className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${custom ? "bg-accent/25" : "tile"}`}>Pick a time</button>
      </div>
      {custom && (
        <div className="flex items-center gap-2">
          <input type="datetime-local" aria-label="Send at" value={value} min={localInput(new Date())} onChange={(e) => setValue(e.target.value)}
            className="tile rounded-full px-3 py-1.5 text-[12px] outline-none" />
          <button onClick={() => onPick(new Date(value))} disabled={!value || new Date(value) < new Date(Date.now() + 60e3)}
            className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">Schedule</button>
        </div>
      )}
    </div>
  );
}

function ScheduledList({ items, reload }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const act = async (action, id) => {
    setBusy(id + action); setError("");
    try { await api.scheduledAction(action, id); } catch (e) { setError(e.message); }
    await reload(); setBusy("");
  };
  return (
    <section className="tile rounded-[20px] p-4">
      <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium"><Clock size={13} /> Scheduled · {items.length}</h2>
      <ul className="divide-y divide-[var(--edge)]">
        {items.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[12px]">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{x.email.subject}</span>
              <span className="faint block truncate text-[11px]">{x.email.to} · {x.status === "failed" ? <span className="text-[var(--warn)]">Didn't send: {x.error}</span> : whenLabel(x.sendAt)}</span>
            </span>
            {x.status === "failed" && <button onClick={() => act("retry", x.id)} disabled={!!busy} className="tile rounded-full px-2.5 py-1 text-[11px]">Try again</button>}
            <button onClick={() => act("sendNow", x.id)} disabled={!!busy} className="tile inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]">
              {busy === x.id + "sendNow" ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />} Send now
            </button>
            <button onClick={() => act("cancel", x.id)} disabled={!!busy} aria-label={`Cancel email to ${x.email.to}`} className="tile inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"><X size={11} /> Cancel</button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[12px] text-[var(--warn)]">{error}</p>}
    </section>
  );
}

// Looks up a work email with Apollo from the first name and firm above.
function FindEmail({ first, firm, onFound }) {
  const [last, setLast] = useState("");
  const [state, setState] = useState({ busy: false, msg: "", link: false });
  const find = async () => {
    setState({ busy: true, msg: "", link: false });
    try {
      const r = await api.findEmail({ first_name: first, last_name: last, firm });
      if (r.found) { onFound(r); setState({ busy: false, msg: `Found ${r.name}${r.title ? `, ${r.title}` : ""}${r.emailStatus === "verified" ? " (verified)" : ""}.`, link: false }); }
      else setState({ busy: false, msg: r.message, link: false });
    } catch (e) {
      setState({ busy: false, msg: e.message, link: e.code === "not_connected" || e.code === "reconnect" });
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor="last_name" className="flex min-w-[140px] flex-1 flex-col gap-1.5">
          <span className="faint text-[11px]">Last name (helps Apollo find them)</span>
          <input id="last_name" value={last} onChange={(e) => setLast(e.target.value)} placeholder="Optional"
            className="tile rounded-full px-3.5 py-2 text-[13px] outline-none placeholder:text-[var(--ink-faint)]" />
        </label>
        <button type="button" onClick={find} disabled={state.busy || !first.trim() || !firm.trim()}
          className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium disabled:opacity-40">
          {state.busy ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />} Find email with Apollo
        </button>
      </div>
      {state.msg && (
        <p className="faint text-[11px]">{state.msg} {state.link && <Link to="/settings" className="underline">Open Settings</Link>}</p>
      )}
    </div>
  );
}

function Field({ id, label, invalid, ...props }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5">
      <span className="faint text-[11px]">{label}</span>
      <input id={id} {...props}
        className={`tile rounded-full px-3.5 py-2 text-[13px] outline-none placeholder:text-[var(--ink-faint)] ${invalid ? "ring-1 ring-[var(--warn)]" : ""}`} />
    </label>
  );
}

function highlight(text, values) {
  return previewParts(text, values).map((part, index) => part.field ? (
    <mark key={index} title={LABELS[part.field]} className={`rounded-md px-1.5 py-0.5 text-[var(--ink)] ${part.missing ? "bg-[var(--warn)]/25" : "bg-accent/12"}`}>
      {part.text}
    </mark>
  ) : part.text);
}
