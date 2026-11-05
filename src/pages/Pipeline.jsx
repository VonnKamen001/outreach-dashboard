import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Avatar, StatusPill } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { FOLLOW_UP_DAYS, STAGES, timeAgo } from "../lib/stats.js";
import { composeLink } from "./Contacts.jsx";

export default function Pipeline() {
  const { contacts, stats, loading, reload } = useOutreach();
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState("");
  const due = new Set(stats.followUps.map((c) => c.email));

  const move = async (c, stage) => {
    setSaving(c.email);
    setError("");
    try {
      await api.setContact(c.email, { stage: stage === "auto" ? null : stage });
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Pipeline</h1>
          <p className="muted text-[12px]">Replies move people forward automatically. Move them to Call set or Closed yourself.</p>
        </div>
        <span className="tile rounded-full px-3 py-1.5 text-[11px]">Follow-up after {FOLLOW_UP_DAYS} days without a reply</span>
      </header>
      {error && <p role="alert" className="text-[12px] text-[var(--warn)]">{error}</p>}

      {loading ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : !contacts.length ? <Empty /> : (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {STAGES.map((stage, si) => {
            const cards = contacts.filter((c) => c.stage === stage);
            return (
              <section key={stage} className="tile flex w-60 shrink-0 flex-col rounded-[20px] p-2.5">
                <header className="mb-2.5 flex items-center justify-between px-1.5 pt-1">
                  <StatusPill status={stage} />
                  <span className="faint tabular text-[11px]">{cards.length}</span>
                </header>
                <ul className="flex flex-col gap-2">
                  {cards.slice(0, 60).map((c, i) => (
                    <motion.li key={c.email} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(si * 0.05 + i * 0.03, 0.6) }}
                      className={`panel rounded-2xl p-3 ${saving === c.email ? "opacity-50" : ""}`}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.name} size={26} />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-medium">{c.name}</p>
                          <p className="faint truncate text-[11px]">{c.firm || c.email}</p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                        <span className="faint">{c.bounced ? "Bounced" : timeAgo(c.lastSentAt)}</span>
                        {due.has(c.email) && <Link to={composeLink(c)} className="rounded-full bg-accent px-2 py-0.5 font-medium text-white">Follow up</Link>}
                      </div>
                      <label className="sr-only" htmlFor={`stage-${c.email}`}>Move {c.name}</label>
                      <select id={`stage-${c.email}`} value={c.manualStage ? c.stage : "auto"} disabled={saving === c.email}
                        onChange={(e) => move(c, e.target.value)}
                        className="tile mt-2 w-full rounded-full px-2 py-1 text-[11px] outline-none">
                        <option value="auto">Automatic ({c.repliedAt ? "Replied" : "Sent"})</option>
                        <option value="Call Scheduled">Call set</option>
                        <option value="Closed">Closed</option>
                        <option value="Replied">Replied</option>
                        <option value="Sent">Sent</option>
                      </select>
                    </motion.li>
                  ))}
                  {cards.length > 60 && <li className="faint px-2 py-2 text-center text-[11px]">+{cards.length - 60} more in Contacts</li>}
                  {!cards.length && (
                    <li className="faint px-2 py-6 text-center text-[11px]">
                      {stage === "Opened" ? "Open tracking isn't on yet" : "Nobody here yet"}
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
