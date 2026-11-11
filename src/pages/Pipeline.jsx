import Skeleton from "../components/Skeleton.jsx";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import { Avatar, StatusPill } from "../components/Card.jsx";
import { composeLink } from "../components/ContactDrawer.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { STAGES, STAGE_LABEL, daysIn } from "../lib/stats.js";

// How long a card can sit in a stage before it's flagged as stuck.
const STUCK_DAYS = { Sent: null, Replied: 4, "Call Scheduled": 10, "Call Done": 7, Referral: 21, Closed: null };

export default function Pipeline() {
  const { contacts, stats, loading, save, notify, openContact } = useOutreach();
  const [params] = useSearchParams();
  const followUpsOnly = params.get("view") === "follow-ups";
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const [pending, setPending] = useState({});
  const locked = useRef(new Set());
  const reduced = useReducedMotion();
  const due = new Set(stats.followUps.map((c) => c.email));
  const shown = followUpsOnly ? stats.followUps : contacts;

  const move = async (email, stage) => {
    const contact = contacts.find((item) => item.email === email);
    if (!contact || contact.stage === stage || locked.current.has(email)) return;
    locked.current.add(email);
    setCelebration(null);
    setPending((current) => ({ ...current, [email]: stage }));
    try {
      const result = await save("contact", { email, changes: { stage } });
      const revision = result.contact?.stageHistory?.at(-1);
      notify(`${contact.name} moved to ${STAGE_LABEL[stage]}`, {
        undo: revision ? () => save("contact", {
          email,
          changes: { stage: contact.manualStage ? contact.stage : null, undoStage: revision },
        }) : undefined,
      });
      if (stage === "Replied" || stage === "Call Scheduled") setCelebration(email);
    } catch {
      // The shared save helper reports the error. Restore the original column.
    } finally {
      locked.current.delete(email);
      setPending((current) => {
        const next = { ...current };
        delete next[email];
        return next;
      });
    }
  };

  const endDrag = () => {
    setDragging(null);
    setOver(null);
  };

  const startDrag = (event, contact) => {
    event.dataTransfer.setData("text/plain", contact.email);
    event.dataTransfer.effectAllowed = "move";
    if (!reduced) {
      const preview = document.createElement("div");
      preview.className = "pipeline-ghost panel rounded-xl px-4 py-3 text-sm font-semibold";
      preview.textContent = contact.name;
      document.body.append(preview);
      event.dataTransfer.setDragImage(preview, 20, 20);
      requestAnimationFrame(() => preview.remove());
    }
    setDragging(contact.email);
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">{followUpsOnly ? "Follow-ups due" : "Pipeline"}</h1>
          <p className="muted text-[12px]">{followUpsOnly ? "People who haven't replied and are due for a follow-up." : "Drag a card or use its stage menu. Replies are detected automatically, and opens are marked manually."}</p>
        </div>
        {followUpsOnly
          ? <Link to="/pipeline" className="tile rounded-full px-3 py-1.5 text-[11px] hover:underline">View full pipeline</Link>
          : <span className="tile rounded-full px-3 py-1.5 text-[11px]">Follow up after {stats.followUpDays} days without a reply</span>}
      </header>

      {loading ? <Skeleton className="h-64" /> : !shown.length ? (
        followUpsOnly ? <Empty title="No follow-ups due" note="You're all caught up." compact /> : <Empty />
      ) : (
        <div className="relative flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-2">
          {STAGES.map((stage, si) => {
            const cards = shown.filter((c) => (pending[c.email] || c.stage) === stage);
            if (followUpsOnly && !cards.length) return null;
            return (
              <section key={stage}
                onDragOver={(e) => { if (dragging) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(stage); } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver((s) => s === stage ? null : s); }}
                onDrop={(e) => { e.preventDefault(); if (dragging) move(dragging, stage); endDrag(); }}
                className={`tile flex w-[min(240px,75vw)] shrink-0 snap-start flex-col rounded-[20px] p-2.5 transition ${over === stage && dragging ? "ring-2 ring-inset ring-accent bg-accent/10" : ""}`}>
                <header className="mb-2.5 flex items-center justify-between px-1.5 pt-1">
                  <StatusPill status={stage} />
                  <span className="faint tabular text-[11px]"><AnimatedNumber value={cards.length} /></span>
                </header>
                <ul className="flex min-h-[80px] flex-col gap-2">
                  {cards.slice(0, 60).map((c, i) => {
                    const days = daysIn(c.stageSince);
                    const stuck = STUCK_DAYS[stage] != null && days >= STUCK_DAYS[stage];
                    return (
                      <motion.li key={c.email} layout={!reduced && "position"} initial={reduced ? false : { opacity: 0.65, y: 4 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(si * 0.04 + i * 0.02, 0.5) }}
                        draggable={!pending[c.email]} onDragStart={(e) => startDrag(e, c)} onDragEnd={endDrag}
                        className={`panel cursor-grab rounded-2xl p-3 active:cursor-grabbing ${dragging === c.email ? "pipeline-dragging opacity-45" : ""} ${celebration === c.email ? "pipeline-celebrate" : ""} ${stuck ? "ring-1 ring-[var(--warn)]" : ""}`}>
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
                        <select id={`stage-${c.email}`} value={stage} disabled={Boolean(pending[c.email])} onChange={(e) => move(c.email, e.target.value)}
                          className="tile mt-2 w-full rounded-full px-2 py-1 text-[11px] outline-none">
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
