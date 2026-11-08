// Automation: who to reach, when to send, what to say. You approve a sample email, then it runs on its own.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, Clock, Loader2, Pause, Play, Plus, Search, Sparkles, X, Zap } from "lucide-react";
import { api, localZone } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { fill } from "../lib/templates.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fmtTime = (hm) => { const [h, m] = hm.split(":").map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
const when = (iso) => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const dayList = (days) => {
  const s = [...days].sort().join(",");
  if (s === "1,2,3,4,5") return "weekdays";
  if (s === "0,1,2,3,4,5,6") return "every day";
  return days.map((d) => DAYS[d]).join(", ");
};

export default function Automation() {
  const { reload: reloadAll, settings } = useOutreach();
  const [s, setS] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState(null);      // {subject, body} being edited
  const [sample, setSample] = useState(null);    // {people, note, ai}
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const r = await api.automation();
    setS(r);
    setCfg((c) => (c && dirty ? c : r.config));
    setDraft((d) => d || r.config.template);
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => { setCfg({ ...cfg, [k]: v }); setDirty(true); };
  const run = async (key, fn) => {
    setBusy(key); setError("");
    try { return await fn(); } catch (e) { setError(e.message); return null; } finally { setBusy(""); }
  };
  const payload = () => ({ ...cfg, timeZone: localZone() });

  const save = () => run("save", async () => { setS(await api.automationAction("save", { config: payload() })); setDirty(false); });
  const generate = () => run("sample", async () => {
    const r = await api.automationAction("sample", { config: payload() });
    setDirty(false); setDraft(r.template); setSample(r);
    load();
  });
  const approve = () => run("approve", async () => {
    if (dirty) await api.automationAction("save", { config: payload() });
    const r = await api.automationAction("approve", { template: draft });
    setS(r); setCfg(r.config); setDirty(false);
  });
  const pause = () => run("pause", async () => { const r = await api.automationAction("pause"); setS(r); setCfg(r.config); });
  const runNow = () => run("runNow", async () => { const r = await api.automationAction("runNow"); setS(r); reloadAll(); });
  const cancel = (id) => run(id, async () => { await api.scheduledAction("cancel", id); await load(); reloadAll(); });

  const person = sample?.people?.[0] || { first_name: "Jordan", firm: "Houlihan Lokey", title: cfg?.titles?.[0] || "Analyst" };
  const fields = { first_name: person.first_name, firm: person.firm, role: person.title || cfg?.titles?.[0] || "", school: cfg?.school || "{school}" };
  const preview = useMemo(() => draft && { subject: fill(draft.subject, fields), body: fill(draft.body, fields) }, [draft, fields.first_name, fields.firm, fields.role, fields.school]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s || !cfg) {
    return <div className="muted flex h-64 items-center justify-center gap-2 text-[13px]">{error || <><Loader2 size={15} className="animate-spin" /> Loading…</>}</div>;
  }

  const on = s.config.enabled;
  const locs = cfg.locations?.length ? cfg.locations : cfg.location ? [cfg.location] : [];
  const changedSinceApproval = on && draft && s.config.template && (draft.subject !== s.config.template.subject || draft.body !== s.config.template.body);
  const canFind = s.keys.apollo || s.keys.brave;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Automation</h1>
          <p className="muted text-[12px]">Pick who to reach and when. Approve the email once, and it sends on its own from your Gmail.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold ${on ? "bg-[var(--p-strong-2)]/15 text-[var(--p-strong-2)]" : "tile"}`}>
            <i className={`h-1.5 w-1.5 rounded-full ${on ? "bg-[var(--p-strong-2)]" : "bg-[var(--ink-faint)]"}`} /> {on ? "On" : "Off"}
          </span>
          {on && <button onClick={runNow} disabled={!!busy} className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium">{busy === "runNow" ? <Loader2 size={13} className="animate-spin" /> : <Zap size={13} />} Run today's batch now</button>}
          {on && <button onClick={pause} disabled={!!busy} className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"><Pause size={13} /> Pause</button>}
        </div>
      </header>

      {s.config.pausedReason && !on && (
        <p className="tile flex items-center gap-2 rounded-[16px] px-4 py-3 text-[12px]"><AlertTriangle size={14} className="shrink-0 text-[var(--warn)]" /> {s.config.pausedReason}</p>
      )}
      {on && (
        <p className="tile flex items-center gap-2 rounded-[16px] px-4 py-3 text-[12px]">
          <Clock size={14} className="shrink-0" />
          <span>Sending up to <b>{s.config.perDay}</b> emails a day at <b>{fmtTime(s.config.time)}</b> on <b>{dayList(s.config.days)}</b> to {s.config.titles.join(" / ")} near <b>{(s.config.locations?.length ? s.config.locations : [s.config.location].filter(Boolean)).join(" / ")}</b>.
          {s.state?.date && ` Today: ${s.state.queued || 0} queued.`}</span>
        </p>
      )}
      {error && <p role="alert" className="text-[12px] text-[var(--warn)]">{error}</p>}

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Who and when */}
        <section className="tile flex min-w-0 flex-col gap-4 rounded-[20px] p-5">
          <h2 className="text-[14px] font-medium">Who and when</h2>

          <label className="flex flex-col gap-1.5">
            <span className="faint flex justify-between text-[11px]"><span>Emails per day</span><b className="text-[var(--ink)]">{cfg.perDay}</b></span>
            <input type="range" min="1" max="30" value={cfg.perDay} onChange={(e) => set("perDay", Number(e.target.value))} className="accent-[var(--color-accent)]" />
            <span className="faint text-[11px]">Up to 30. Fewer, better emails get more replies and keep your Gmail in good standing.</span>
          </label>

          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="faint text-[11px]">Send time</span>
              <input type="time" value={cfg.time} onChange={(e) => set("time", e.target.value)} className="tile rounded-xl px-3 py-2 text-[13px] outline-none" />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="faint text-[11px]">Days</span>
              <div className="flex flex-wrap gap-1">
                {DAYS.map((d, i) => {
                  const active = cfg.days.includes(i);
                  return (
                    <button key={d} type="button" aria-pressed={active} onClick={() => set("days", active ? cfg.days.filter((x) => x !== i) : [...cfg.days, i].sort())}
                      className={`h-9 w-11 rounded-xl text-[12px] font-medium transition ${active ? "bg-accent text-white" : "tile"}`}>{d}</button>
                  );
                })}
              </div>
            </div>
          </div>

          <ChipList label="Locations (up to 5)" items={locs} max={5} placeholder="e.g. San Diego, California" wide onChange={(l) => set("locations", l)} />

          <ChipList label="Job titles to reach" items={cfg.titles} max={6} placeholder="Add a title" onChange={(t) => set("titles", t)} />

          <label className="flex flex-col gap-1.5">
            <span className="faint text-[11px]">Your school (optional, for the {"{school}"} field)</span>
            <input value={cfg.school} onChange={(e) => set("school", e.target.value)} placeholder="UC San Diego"
              className="tile rounded-xl px-3 py-2 text-[13px] outline-none placeholder:text-[var(--ink-faint)]" />
          </label>

          <FindingEmails keys={s.keys} onChange={load} />

          {dirty && (
            <div className="flex justify-end">
              <button onClick={save} disabled={!!busy} className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white">{busy === "save" ? "Saving…" : "Save changes"}</button>
            </div>
          )}
        </section>

        {/* What to say */}
        <section className="panel flex min-w-0 flex-col gap-4 rounded-[20px] p-5">
          <h2 className="text-[14px] font-medium">What to say</h2>
          <label className="flex flex-col gap-1.5">
            <span className="faint text-[11px]">Describe the email you want</span>
            <textarea rows={3} value={cfg.description} onChange={(e) => set("description", e.target.value)}
              placeholder="e.g. I'm a first-year at UCSD interested in IB. Ask for a 15-minute call about how they broke in and what they'd do in my position."
              className="tile resize-y rounded-2xl px-3 py-2.5 text-[13px] leading-relaxed outline-none placeholder:text-[var(--ink-faint)]" />
          </label>
          <button onClick={generate} disabled={!!busy || !locs.length}
            className="tile inline-flex w-fit items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-medium disabled:opacity-40">
            {busy === "sample" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} {draft ? "Write a new sample" : "Write a sample email"}
          </button>
          {!locs.length && <p className="faint -mt-2 text-[11px]">Add a location first.</p>}

          {sample && (
            <div className="faint text-[12px]">
              {sample.people?.length ? <>People it would reach: {sample.people.map((p) => `${p.first_name} (${p.title || "?"}, ${p.firm})`).join(" · ")}</> : sample.note}
              {!sample.ai && " · Connect an AI key in Settings for an email written from your description."}
            </div>
          )}

          {draft && (
            <>
              <div className="flex flex-col gap-2">
                <span className="faint text-[11px]">Your email · {"{first_name}"}, {"{firm}"}, {"{role}"} and {"{school}"} fill in for each person</span>
                <input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} aria-label="Subject"
                  className="tile rounded-xl px-3 py-2 text-[13px] font-medium outline-none" />
                <textarea rows={9} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} aria-label="Message"
                  className="tile resize-y rounded-2xl px-3 py-2.5 text-[13px] leading-relaxed outline-none" />
              </div>
              <div className="rounded-2xl border border-[var(--edge)] p-4">
                <p className="faint mb-2 text-[10px] font-semibold uppercase tracking-wider">Sample for {person.first_name} at {person.firm}</p>
                <p className="text-[13px] font-medium">{preview.subject}</p>
                <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed">{preview.body}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="faint max-w-sm text-[11px]">
                  {canFind ? `Sends up to ${cfg.perDay} a day at ${fmtTime(cfg.time)} on ${dayList(cfg.days) || "no days yet"}, ${4} minutes apart. Nobody gets it twice.` : "Connect Apollo or add a Brave Search key so it can find people."}
                </p>
                {(!on || changedSinceApproval || dirty) && (
                  <button onClick={approve} disabled={!!busy || !canFind || !cfg.days.length || !locs.length}
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-[13px] font-semibold text-white shadow-[0_8px_24px_rgb(61_124_245/0.35)] disabled:opacity-40">
                    {busy === "approve" ? <Loader2 size={14} className="animate-spin" /> : on ? <Check size={14} /> : <Play size={14} />}
                    {on ? "Approve changes" : "Approve and start"}
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {s.queued.length > 0 && (
        <section className="tile rounded-[20px] p-4">
          <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium"><Clock size={13} /> Queued · {s.queued.length}</h2>
          <ul className="divide-y divide-[var(--edge)]">
            {s.queued.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[12px]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{x.email.fields?.first_name} {x.email.fields?.last_name} · {x.email.fields?.firm}</span>
                  <span className="faint block truncate text-[11px]">{x.email.to} · found with {x.email.via || "Apollo"} · {x.status === "failed" ? <span className="text-[var(--warn)]">didn't send: {x.error}</span> : when(x.sendAt)}</span>
                </span>
                <button onClick={() => cancel(x.id)} disabled={!!busy} className="tile inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"><X size={11} /> Don't send</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tile rounded-[20px] p-4">
        <h2 className="mb-2 text-[13px] font-medium">Recent runs</h2>
        {!s.log.length ? <p className="faint py-4 text-center text-[12px]">Nothing yet. After you approve, the first run happens at your next send time.</p> : (
          <ul className="divide-y divide-[var(--edge)]">
            {s.log.map((l, i) => (
              <li key={i} className="py-2.5 text-[12px]">
                <span className="font-medium">{new Date(l.at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                <span className="muted"> · queued {l.queued}{l.wanted ? ` of ${l.wanted}` : ""}</span>
                {l.notes?.length > 0 && <span className="faint block text-[11px]">{l.notes.join(" ")}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {!settings?.name && <p className="faint text-[11px]">Tip: add your name in <Link to="/settings" className="underline">Settings</Link> so emails sign off correctly.</p>}
    </div>
  );
}

// A short list you add to by typing and pressing Enter (or clicking +).
function ChipList({ label, items, onChange, max, placeholder, wide }) {
  const [v, setV] = useState("");
  const add = () => { const t = v.trim(); if (t && !items.includes(t) && items.length < max) onChange([...items, t]); setV(""); };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="faint text-[11px]">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((t) => (
          <span key={t} className="tile inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1.5 text-[12px]">
            {t}
            <button type="button" onClick={() => onChange(items.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-white/10"><X size={11} /></button>
          </span>
        ))}
        {items.length < max && (
          <span className="inline-flex items-center gap-1">
            <input value={v} onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={placeholder} aria-label={label}
              className={`tile rounded-full px-3 py-1 text-[12px] outline-none placeholder:text-[var(--ink-faint)] ${wide ? "w-52" : "w-36"}`} />
            <button type="button" onClick={add} disabled={!v.trim()} aria-label={`Add to ${label}`} className="tile grid h-7 w-7 place-items-center rounded-full disabled:opacity-40"><Plus size={12} /></button>
          </span>
        )}
      </div>
    </div>
  );
}

function FindingEmails({ keys, onChange }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const connect = async () => {
    setBusy(true); setError("");
    try { await api.connectKey("brave", key); setKey(""); onChange(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[var(--edge)] p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-medium"><Search size={13} /> How it finds emails</span>
      <p className="text-[12px]">
        <b>1. Apollo</b> <span className="faint">· {keys.apollo ? "connected, used first. Each email found uses a credit." : <>not connected. Make a master key at <a href="https://developer.apollo.io/#/keys" target="_blank" rel="noreferrer" className="underline">developer.apollo.io/#/keys</a>, then paste it in <Link to="/settings" className="underline">Settings</Link>.</>}</span>
      </p>
      <p className="text-[12px]">
        <b>2. Web search</b> <span className="faint">· when Apollo is out of credits or not connected. Finds public LinkedIn profiles through Brave Search, then the person's email or their firm's email format.</span>
      </p>
      {keys.brave ? (
        <p className="faint text-[12px]"><Check size={12} className="mr-1 inline text-[var(--p-strong-2)]" />Brave Search key saved.</p>
      ) : (
        <>
          <div className="flex gap-2">
            <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste a Brave Search API key"
              className="tile min-w-0 flex-1 rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            <button onClick={connect} disabled={busy || !key.trim()} className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">{busy ? "Checking…" : "Save"}</button>
          </div>
          <p className="faint text-[11px]">Get one at <a href="https://api-dashboard.search.brave.com/" target="_blank" rel="noreferrer" className="underline">api-dashboard.search.brave.com</a> (needs a card on file).</p>
        </>
      )}
      <p className="faint text-[11px]">Emails guessed from a firm's format can bounce. If more than a quarter of recent automated emails bounce, it pauses itself.</p>
      {error && <p className="text-[12px] text-red-300">{error}</p>}
    </div>
  );
}
