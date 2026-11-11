import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Avatar, StatusPill } from "../components/Card.jsx";
import { composeLink } from "../components/ContactDrawer.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { STAGES, STAGE_LABEL, daysIn } from "../lib/stats.js";

// How long a card can sit in a stage before it's flagged as stuck.
const STUCK_DAYS = { Sent: null, Replied: 4, "Call Scheduled": 10, "Call Done": 7, Referral: 21, Closed: null };

export default function Pipeline() {
  const { contacts, stats, loading, save, openContact } = useOutreach();
  const [params] = useSearchParams();
  const followUpsOnly = params.get("view") === "follow-ups";
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const due = new Set(stats.followUps.map((c) => c.email));
  const shown = followUpsOnly ? stats.followUps : contacts;

  const move = (email, stage) => {
    const c = contacts.find((x) => x.email === email);
    if (!c || c.stage === stage) return;
    save("contact", { email, changes: { stage } }, `${c.name} → ${STAGE_LABEL[stage]}`).catch(() => {});
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">{followUpsOnly ? "Follow-ups due" : "Pipeline"}</h1>
          <p className="muted text-[12px]">{followUpsOnly ? "People who haven't replied and are due for a follow-up." : "Drag people between stages. Replies move them forward automatically; cards that sit too long are flagged."}</p>
        </div>
        {followUpsOnly
          ? <Link to="/pipeline" className="tile rounded-full px-3 py-1.5 text-[11px] hover:underline">View full pipeline</Link>
          : <span className="tile rounded-full px-3 py-1.5 text-[11px]">Follow up after {stats.followUpDays} days without a reply</span>}
      </header>

      {loading ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : !shown.length ? (
        followUpsOnly ? <Empty title="No follow-ups due" note="You're all caught up." compact /> : <Empty />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {STAGES.map((stage, si) => {
            const cards = shown.filter((c) => c.stage === stage);
            if (followUpsOnly && !cards.length) return null;
            return (
              <section key={stage}
                onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
                onDragLeave={() => setOver((s) => (s === stage ? null : s))}
                onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain"), stage); }}
                className={`tile flex w-60 shrink-0 flex-col rounded-[20px] p-2.5 transition ${over === stage && dragging ? "ring-2 ring-accent" : ""}`}>
                <header className="mb-2.5 flex items-center justify-between px-1.5 pt-1">
                  <StatusPill status={stage} />
                  <span className="faint tabular text-[11px]">{cards.length}</span>
                </header>
                <ul className="flex min-h-[80px] flex-col gap-2">
                  {cards.slice(0, 60).map((c, i) => {
                    const days = daysIn(c.stageSince);
                    const stuck = STUCK_DAYS[stage] != null && days >= STUCK_DAYS[stage];
                    return (
                      <motion.li key={c.email} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(si * 0.04 + i * 0.02, 0.5) }}
                        draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.email); setDragging(c.email); }}
                        onDragEnd={() => { setDragging(null); setOver(null); }}
                        className={`panel cursor-grab rounded-2xl p-3 active:cursor-grabbing ${dragging === c.email ? "opacity-40" : ""} ${stuck ? "ring-1 ring-[var(--warn)]" : ""}`}>
                        <button onClick={() => openContact(c.email)} className="flex w-full items-center gap-2.5 text-left">
                          <Avatar name={c.name} size={26} />
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-medium">{c.name}</span>
                            <span className="faint block truncate text-[11px]">{c.firm || c.email}</span>
                          </span>
                        </button>
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                          <span className={stuck ? "text-[var(--warn)]" : "faint"}>{c.bounced ? "Bounced" : `${days}d in stage${stuck ? " · stuck" : ""}`}</span>
                          {due.has(c.email) && <Link to={composeLink(c)} className="rounded-full bg-accent px-2 py-0.5 font-medium text-white">Follow up</Link>}
                          {c.owe && <span className="rounded-full bg-[#f87171]/25 px-2 py-0.5">Owe reply</span>}
                        </div>
                        {/* Keyboard / touch alternative to dragging */}
                        <label className="sr-only" htmlFor={`stage-${c.email}`}>Move {c.name}</label>
                        <select id={`stage-${c.email}`} value={c.stage} onChange={(e) => move(c.email, e.target.value)}
                          className="tile mt-2 w-full rounded-full px-2 py-1 text-[11px] outline-none lg:hidden">
                          {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                        </select>
                      </motion.li>
                    );
                  })}
                  {cards.length > 60 && <li className="faint px-2 py-2 text-center text-[11px]">+{cards.length - 60} more in Contacts</li>}
                  {!cards.length && <li className="faint grid flex-1 place-items-center rounded-2xl border border-dashed border-[var(--edge)] px-2 py-6 text-center text-[11px]">Drop here</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
