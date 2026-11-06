import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, PenLine } from "lucide-react";
import { Avatar, Chip, StatusPill } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { fmtHours, gmailThreadUrl, timeAgo } from "../lib/stats.js";

const OUTCOMES = [
  { stage: "Call Scheduled", label: "Call booked" },
  { stage: "Referral", label: "Referral / interview" },
  { stage: "Closed", label: "Dead end" },
];

export default function Replies() {
  const { contacts, loading, gmail, save, openContact, openDraft } = useOutreach();
  const [view, setView] = useState("owe");

  const replied = useMemo(() => contacts.filter((c) => c.repliedAt)
    .sort((a, b) => (b.owe - a.owe) || new Date(b.lastThread?.at) - new Date(a.lastThread?.at)), [contacts]);
  const shown = replied.filter((c) => view === "all" || (view === "owe" ? c.owe : !c.owe));
  const oweCount = replied.filter((c) => c.owe).length;

  const outcome = (c, stage) => save("contact", { email: c.email, changes: { stage } }, `${c.name}: ${OUTCOMES.find((o) => o.stage === stage).label}`).catch(() => {});

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">Replies</h1>
        <p className="muted text-[12px]">Everyone who wrote back. Answer the red ones first; log how each conversation turned out.</p>
      </header>

      {loading ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : !replied.length ? (
        <Empty title="No replies yet" note="When someone answers one of your emails, the conversation shows up here. Replies are checked every hour." compact />
      ) : (
        <>
          <div className="flex flex-wrap gap-1">
            <Chip active={view === "owe"} onClick={() => setView("owe")}>You owe a reply · {oweCount}</Chip>
            <Chip active={view === "waiting"} onClick={() => setView("waiting")}>Waiting on them · {replied.length - oweCount}</Chip>
            <Chip active={view === "all"} onClick={() => setView("all")}>All · {replied.length}</Chip>
          </div>

          <ul className="flex flex-col gap-2">
            {shown.map((c, i) => (
              <motion.li key={c.email} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}
                className={`tile rounded-[20px] p-4 ${c.owe ? "border-l-2 border-l-[#f87171]" : ""}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <button onClick={() => openContact(c.email)} aria-label={`Open ${c.name}`}><Avatar name={c.name} size={36} /></button>
                  <div className="min-w-0 flex-1">
                    <button onClick={() => openContact(c.email)} className="text-left">
                      <span className="text-[13px] font-medium">{c.name}</span>
                      <span className="faint text-[12px]">{c.firm ? ` · ${c.firm}` : ""}</span>
                    </button>
                    <p className="faint text-[11px]">Re: {c.lastSubject} · replied in {fmtHours(c.responseHours)}</p>
                    {c.lastThread?.snippet && (
                      <p className={`mt-2 rounded-xl px-3 py-2 text-[12px] leading-snug ${c.lastThread.fromMe ? "tile" : "border border-[var(--edge)]"}`}>
                        <span className="faint mr-1 text-[10px]">{c.lastThread.fromMe ? "You" : c.first_name || c.name}, {timeAgo(c.lastThread.at)}:</span>
                        {c.lastThread.snippet}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusPill status={c.owe ? "Owe" : "Waiting"} />
                    <StatusPill status={c.stage} />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 pl-[48px]">
                  {c.lastThread?.threadId && (
                    <a href={gmailThreadUrl(c.lastThread.threadId, gmail?.email)} target="_blank" rel="noreferrer"
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${c.owe ? "bg-accent text-white" : "tile"}`}>
                      <ExternalLink size={12} /> {c.owe ? "Reply in Gmail" : "Open in Gmail"}
                    </a>
                  )}
                  {c.lastThread?.threadId && (
                    <button onClick={() => openDraft(c.email)} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${c.owe ? "bg-white/90 text-black" : "tile"}`}>
                      <PenLine size={12} /> Draft reply
                    </button>
                  )}
                  <span className="faint text-[11px]">Outcome:</span>
                  {OUTCOMES.map((o) => (
                    <button key={o.stage} onClick={() => outcome(c, o.stage)}
                      className={`rounded-full px-2.5 py-1 text-[11px] ${c.stage === o.stage ? "bg-accent/25 font-medium" : "tile"}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </motion.li>
            ))}
            {!shown.length && <li className="faint tile rounded-[20px] p-8 text-center text-[12px]">{view === "owe" ? "You're caught up on replies." : "Nothing here."}</li>}
          </ul>
        </>
      )}
    </div>
  );
}
