// Writes a reply to someone's latest message, lets you edit it, then saves it as a draft in that Gmail thread.
import { useEffect, useState } from "react";
import { CalendarDays, Check, ExternalLink, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { gmailThreadUrl } from "../lib/stats.js";
import { openSlots, slotsText } from "../lib/slots.js";

export default function ReplyDraft() {
  const { draftFor, closeDraft, contacts, gmail, ai, setToast } = useOutreach();
  const c = contacts.find((x) => x.email === draftFor);
  useEffect(() => {
    if (!draftFor) return;
    const onKey = (e) => e.key === "Escape" && closeDraft();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draftFor, closeDraft]);
  if (!c) return null;
  return (
    <>
      <div className="fixed inset-0 z-[55] bg-black/35" onClick={closeDraft} />
      <div role="dialog" aria-label={`Reply to ${c.name}`} className="panel fixed left-1/2 top-1/2 z-[56] flex max-h-[calc(100vh-32px)] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[24px]">
        <Body key={c.email} c={c} gmail={gmail} ai={ai} close={closeDraft} toast={setToast} />
      </div>
    </>
  );
}

function Body({ c, gmail, ai, close, toast }) {
  const threadId = c.lastThread?.threadId;
  const [withTimes, setWithTimes] = useState(Boolean(gmail?.calendar));
  const [state, setState] = useState({ loading: true, error: "", text: "", quoted: "", subject: "" });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const write = async () => {
    setState((s) => ({ ...s, loading: true, error: "" })); setSaved(false);
    try {
      let times = "";
      if (withTimes && gmail?.calendar) {
        const { busy } = await api.busy(10);
        times = slotsText(openSlots(busy, { days: 10 }));
      }
      const r = await api.writeReply(threadId, times);
      setState({ loading: false, error: "", text: r.text, quoted: r.quoted, subject: r.subject, ai: r.ai });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message, code: e.code }));
    }
  };
  useEffect(() => { if (threadId) write(); else setState({ loading: false, error: "There's no Gmail conversation for this person yet." }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const saveDraft = async () => {
    setSaving(true);
    try { await api.saveReplyDraft(threadId, state.text); setSaved(true); toast({ text: `Draft saved in Gmail for ${c.first_name || c.name}` }); }
    catch (e) { setState((s) => ({ ...s, error: e.message, code: e.code })); }
    finally { setSaving(false); }
  };

  const needsScope = state.code === "needs_scope" || (gmail && !gmail.drafts);

  return (
    <>
      <header className="flex items-start gap-3 border-b border-[var(--edge)] p-5">
        <div className="min-w-0 flex-1">
          <h2 className="display text-[24px] leading-tight">Reply to {c.first_name || c.name}</h2>
          <p className="faint truncate text-[12px]">{state.subject || c.lastSubject}</p>
        </div>
        <button onClick={close} aria-label="Close" className="tile grid h-8 w-8 shrink-0 place-items-center rounded-full"><X size={14} /></button>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        {state.quoted && (
          <blockquote className="tile mb-4 rounded-2xl px-4 py-3 text-[12px] leading-relaxed">
            <span className="faint mb-1 block text-[10px] font-semibold uppercase tracking-wider">{c.first_name || c.name} wrote</span>
            <span className="whitespace-pre-wrap">{state.quoted}</span>
          </blockquote>
        )}

        {needsScope && (
          <div className="mb-4 rounded-2xl border border-dashed border-[var(--edge)] p-3 text-[12px]">
            Saving drafts needs one more Google permission.{" "}
            <button onClick={() => api.connectGmail()} className="font-semibold underline underline-offset-2">Reconnect Google</button> and approve it.
          </div>
        )}

        {state.loading ? (
          <div className="muted flex h-48 items-center justify-center gap-2 text-[13px]"><Loader2 size={15} className="animate-spin" /> Writing a reply…</div>
        ) : (
          <>
            <label htmlFor="reply-text" className="sr-only">Your reply</label>
            <textarea id="reply-text" rows={11} value={state.text} onChange={(e) => { setState({ ...state, text: e.target.value }); setSaved(false); }}
              className="tile w-full resize-y rounded-2xl px-4 py-3 text-[13px] leading-relaxed outline-none" />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
              <span className="faint inline-flex items-center gap-1">{state.ai ? <><Sparkles size={12} /> Written by AI. Read it over before sending.</> : ai ? "" : "A starting point. Connect an AI key in Settings for replies written to their message."}</span>
              {gmail?.calendar && (
                <label className="faint ml-auto inline-flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={withTimes} onChange={(e) => setWithTimes(e.target.checked)} />
                  <CalendarDays size={12} /> Offer my open times
                </label>
              )}
            </div>
          </>
        )}
        {state.error && <p className="mt-3 text-[12px] text-red-300">{state.error}</p>}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--edge)] px-5 py-3">
        <button onClick={write} disabled={state.loading || !threadId} className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium disabled:opacity-40">
          <RefreshCw size={13} /> Write again
        </button>
        <div className="flex items-center gap-2">
          {saved && threadId && (
            <a href={gmailThreadUrl(threadId, gmail?.email)} target="_blank" rel="noreferrer" className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium">
              <ExternalLink size={13} /> Open in Gmail
            </a>
          )}
          <button onClick={saveDraft} disabled={saving || state.loading || !state.text.trim() || saved || needsScope}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
            {saving ? <Loader2 size={13} className="animate-spin" /> : saved ? <Check size={13} /> : null}
            {saved ? "Saved to Gmail drafts" : "Save to Gmail drafts"}
          </button>
        </div>
      </footer>
    </>
  );
}
