// Side panel for one person: details you keep, every email both ways, AI breakdowns, notes.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Loader2, Mail, X } from "lucide-react";
import { useOutreach } from "../lib/data.jsx";
import { api } from "../lib/api.js";
import { RELATIONSHIPS, STAGES, STAGE_LABEL, fmtHours, gmailThreadUrl, timeAgo } from "../lib/stats.js";
import { Avatar, StatusPill } from "./Card.jsx";
import Explainer from "./Explainer.jsx";

export const composeLink = (c) =>
  `/compose?${new URLSearchParams({ to: c.email, first_name: c.first_name || "", firm: c.firm || "", role: c.role || "", school: c.school || "" })}`;

export default function ContactDrawer() {
  const { drawer, closeContact, contacts } = useOutreach();
  const c = contacts.find((x) => x.email === drawer);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => e.key === "Escape" && closeContact();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, closeContact]);

  return (
    <AnimatePresence>
      {c && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeContact} />
          <motion.aside role="dialog" aria-label={c.name}
            initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="panel fixed bottom-3 right-3 top-3 z-50 flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-[24px]">
            <Body key={c.email} c={c} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Body({ c }) {
  const { closeContact, save, gmail } = useOutreach();
  const [form, setForm] = useState(() => ({
    firm: c.firm, role: c.role, school: c.school, group: c.group, relationship: c.relationship,
    tags: c.tags.join(", "), notes: c.notes,
    nextLabel: c.nextStep?.label || "", nextAt: c.nextStep?.at || "", nextTime: c.nextStep?.time || "",
  }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setDirty(true); };

  const saveAll = async () => {
    setBusy(true);
    try {
      await save("contact", {
        email: c.email,
        changes: {
          firm: form.firm, role: form.role, school: form.school, group: form.group, relationship: form.relationship,
          tags: form.tags, notes: form.notes,
          nextStep: form.nextAt ? { label: form.nextLabel || `Next step with ${c.first_name || c.name}`, at: form.nextAt, time: form.nextTime } : null,
        },
      }, "Saved");
      setDirty(false);
    } catch {} finally { setBusy(false); }
  };
  const setStage = (stage) => save("contact", { email: c.email, changes: { stage: stage === "auto" ? null : stage } }, "Stage updated").catch(() => {});

  return (
    <>
      <header className="flex items-start gap-3 border-b border-[var(--edge)] p-5">
        <Avatar name={c.name} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="display truncate text-[24px] leading-tight">{c.name}</h2>
          <p className="faint truncate text-[12px]">{[c.role, c.firm].filter(Boolean).join(" · ") || "Add their role and firm below"}</p>
          <p className="muted mt-0.5 truncate text-[12px] select-all">{c.email}</p>
        </div>
        <button onClick={closeContact} aria-label="Close" className="tile grid h-8 w-8 shrink-0 place-items-center rounded-full"><X size={14} /></button>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={c.bounced ? "Bounced" : c.stage} />
          {c.owe && <StatusPill status="Owe" />}
          <span className="faint text-[11px]">{c.count} email{c.count === 1 ? "" : "s"} · reply time {fmtHours(c.responseHours)}</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={composeLink(c)} onClick={closeContact} className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[12px] font-medium text-white"><Mail size={13} /> Email {c.first_name || ""}</Link>
          {c.lastThread?.threadId && (
            <a href={gmailThreadUrl(c.lastThread.threadId, gmail?.email)} target="_blank" rel="noreferrer" className="tile flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium"><ExternalLink size={13} /> Open in Gmail</a>
          )}
          <label className="sr-only" htmlFor="drawer-stage">Stage</label>
          <select id="drawer-stage" value={c.manualStage ? c.stage : "auto"} onChange={(e) => setStage(e.target.value)} className="tile rounded-full px-3 py-1.5 text-[12px] outline-none">
            <option value="auto">Stage: automatic ({c.repliedAt ? "Replied" : "Sent"})</option>
            {STAGES.map((s) => <option key={s} value={s}>Stage: {STAGE_LABEL[s]}</option>)}
          </select>
        </div>

        <Section title="Details">
          <div className="grid grid-cols-2 gap-2.5">
            <Field id="d-firm" label="Firm" value={form.firm} onChange={set("firm")} />
            <Field id="d-role" label="Role" value={form.role} onChange={set("role")} placeholder="Analyst, Associate…" />
            <Field id="d-group" label="Group" value={form.group} onChange={set("group")} placeholder="M&A, ECM, TMT…" />
            <Field id="d-school" label="School" value={form.school} onChange={set("school")} />
            <label htmlFor="d-rel" className="flex flex-col gap-1">
              <span className="faint text-[11px]">How you know them</span>
              <select id="d-rel" value={form.relationship} onChange={set("relationship")} className="tile rounded-xl px-3 py-2 text-[12px] outline-none">
                <option value="">Not set</option>
                {RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <Field id="d-tags" label="Tags" value={form.tags} onChange={set("tags")} placeholder="comma, separated" />
          </div>
        </Section>

        <Section title="Next step">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2">
            <Field id="d-next" label="What" value={form.nextLabel} onChange={set("nextLabel")} placeholder="Call, send resume…" />
            <Field id="d-next-at" label="Date" type="date" value={form.nextAt} onChange={set("nextAt")} />
            <Field id="d-next-time" label="Time" type="time" value={form.nextTime} onChange={set("nextTime")} />
          </div>
        </Section>

        <Section title="Notes">
          <label htmlFor="d-notes" className="sr-only">Notes</label>
          <textarea id="d-notes" rows={4} value={form.notes} onChange={set("notes")} placeholder="What you talked about, who they introduced you to…"
            className="tile w-full resize-y rounded-2xl px-3 py-2.5 text-[12px] leading-relaxed outline-none placeholder:text-[var(--ink-faint)]" />
        </Section>

        <Section title="Timeline">
          <Timeline c={c} />
        </Section>
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-[var(--edge)] px-5 py-3">
        <span className="faint text-[11px]">{dirty ? "Unsaved changes" : `Last email ${timeAgo(c.lastSentAt)}`}</span>
        <button onClick={saveAll} disabled={!dirty || busy} className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">
          {busy ? "Saving…" : "Save"}
        </button>
      </footer>
    </>
  );
}

function Timeline({ c }) {
  const [threads, setThreads] = useState({});
  const [error, setError] = useState("");
  const ids = [...new Set(c.emails.map((e) => e.threadId).filter(Boolean))];

  useEffect(() => {
    let live = true;
    Promise.all(ids.map((id) => api.thread(id).then((r) => [id, r.messages]).catch((err) => { setError(err.message); return [id, null]; })))
      .then((pairs) => live && setThreads(Object.fromEntries(pairs)));
    return () => { live = false; };
  }, [c.email]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ol className="relative ml-1.5 flex flex-col gap-4 border-l border-[var(--edge)] pl-4">
      {[...c.emails].reverse().map((e) => {
        const msgs = threads[e.threadId];
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-[var(--panel)]" />
            <p className="text-[12px] font-medium">{e.subject}</p>
            <p className="faint text-[11px]">{new Date(e.sentAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {e.template}{e.variant ? ` (${e.variant})` : ""}{e.bounced ? " · bounced" : ""}</p>
            {msgs === undefined ? (
              <p className="faint mt-2 flex items-center gap-1.5 text-[11px]"><Loader2 size={11} className="animate-spin" /> Loading conversation…</p>
            ) : msgs ? (
              <ul className="mt-2 flex flex-col gap-1.5">
                {msgs.filter((m) => !m.bounce).map((m) => (
                  <li key={m.id} className={`rounded-xl px-3 py-2 text-[12px] ${m.fromMe ? "tile ml-6" : "mr-6 border border-[var(--edge)]"}`}>
                    <p className="faint mb-0.5 text-[10px]">{m.fromMe ? "You" : m.from} · {timeAgo(m.at)}</p>
                    <p className="leading-snug">{m.snippet || "(no preview)"}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-2"><Explainer emailId={e.id} initial={e.explanation} compact /></div>
          </li>
        );
      })}
      {error && <li className="text-[11px] text-[var(--warn)]">Couldn't load some conversations: {error}</li>}
    </ol>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-6">
      <h3 className="faint mb-2 text-[10px] font-semibold uppercase tracking-[0.12em]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ id, label, ...props }) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
      <span className="faint text-[11px]">{label}</span>
      <input id={id} {...props} className="tile w-full min-w-0 rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
    </label>
  );
}
