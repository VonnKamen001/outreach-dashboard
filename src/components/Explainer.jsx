// AI breakdown of an email: purpose, tone, the ask, and when to follow up.
import { Fragment, useEffect, useRef, useState } from "react";
import { CalendarClock, Loader2, RefreshCw, Sparkles } from "lucide-react";
import Skeleton from "./Skeleton.jsx";
import { api } from "../lib/api.js";
import { fmtDate } from "../lib/stats.js";

export default function Explainer({ emailId, subject, body, initial, onResult, compact }) {
  const [x, setX] = useState(initial || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const run = async (refresh = false) => {
    setBusy(true); setError("");
    try {
      const r = await api.explain(emailId ? { emailId, refresh } : { subject, body });
      if (!mounted.current) return;
      setX(r.explanation);
      onResult?.(r.explanation);
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  if (!x && busy) return <Skeleton rows={2} label="Reading the email" />;

  if (!x) {
    return (
      <div className="flex flex-col gap-1.5">
        <button onClick={() => run()} disabled={busy || (!emailId && !(subject?.trim() && body?.trim()))}
          className="tile flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium disabled:opacity-40">
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} {busy ? "Reading the email…" : "Explain this email"}
        </button>
        {error && <p className="text-[11px] text-[var(--warn)]">{error}</p>}
      </div>
    );
  }

  const rows = [["Purpose", x.purpose], ["Tone", x.tone], ["The ask", x.ask]];
  return (
    <div className={`explanation-in rounded-2xl border border-[var(--edge)] ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] font-medium"><Sparkles size={13} className="text-accent" /> {x.summary}</p>
        {emailId && (
          <button onClick={() => run(true)} disabled={busy} aria-label="Explain again" className="faint shrink-0 hover:text-[var(--ink)]">
            <RefreshCw size={12} className={busy ? "animate-spin" : ""} />
          </button>
        )}
      </div>
      <dl className="mt-2.5 grid grid-cols-[72px_1fr] gap-x-3 gap-y-1.5 text-[12px]">
        {rows.map(([k, v]) => v && <Fragment key={k}><dt className="faint">{k}</dt><dd>{v}</dd></Fragment>)}
        {x.followUpDate && (
          <>
            <dt className="faint">Follow up</dt>
            <dd className="flex items-start gap-1.5"><CalendarClock size={12} className="mt-0.5 shrink-0" /> <span><b className="font-medium">{fmtDate(x.followUpDate)}</b>{x.followUpNote ? ` · ${x.followUpNote}` : ""}</span></dd>
          </>
        )}
      </dl>
      {(x.strengths?.length > 0 || x.improve?.length > 0) && (
        <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
          {x.strengths?.length > 0 && <div><p className="faint mb-1">Working</p><ul className="list-disc pl-4">{x.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>}
          {x.improve?.length > 0 && <div><p className="faint mb-1">Could be better</p><ul className="list-disc pl-4">{x.improve.map((s) => <li key={s}>{s}</li>)}</ul></div>}
        </div>
      )}
      {error && <p className="mt-2 text-[11px] text-[var(--warn)]">{error}</p>}
    </div>
  );
}
