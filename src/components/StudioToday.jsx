// Studio look's Today header: weekly ring, the contact "in focus" with its outreach steps, and the pipeline.
import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Handshake, MessageSquareReply, Phone, Send, Target } from "lucide-react";
import { composeLink } from "./ContactDrawer.jsx";
import { useOutreach } from "../lib/data.jsx";
import { STAGE_LABEL, timeAgo } from "../lib/stats.js";

const STAGES = [
  { id: "Sent", color: "#5b8def", icon: Send },
  { id: "Replied", color: "#f2c14e", icon: MessageSquareReply },
  { id: "Call Scheduled", color: "#f08a5d", icon: CalendarCheck },
  { id: "Call Done", color: "#5fd38d", icon: Phone },
  { id: "Referral", color: "#f27fb2", icon: Handshake },
];
const RANK = Object.fromEntries(STAGES.map((s, i) => [s.id, i]));

export function StudioHeader({ summary, right }) {
  const { settings } = useOutreach();
  const h = new Date().getHours();
  const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const first = settings?.name?.trim().split(/\s+/)[0];
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="faint text-[12px]">{hello}{first ? `, ${first}` : ""} <span className="px-1">/</span> Today</p>
        <h1 className="display mt-1 text-[30px] leading-tight sm:text-[34px]">
          {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </h1>
        <p className="muted mt-1 text-[13px]">{summary}</p>
      </div>
      {right}
    </header>
  );
}

function Ring({ counts, sent, goal }) {
  const total = STAGES.reduce((n, s) => n + counts[s.id], 0) || 1;
  const R = 72, C = 2 * Math.PI * R, GAP = 6;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-[176px] w-[176px]">
        <svg viewBox="0 0 176 176" className="h-full w-full -rotate-90">
          <circle cx="88" cy="88" r={R} fill="none" stroke="var(--track)" strokeWidth="12" />
          {STAGES.map((s) => {
            const len = (counts[s.id] / total) * C;
            const seg = Math.max(0, len - GAP);
            const el = len > 0 && (
              <circle key={s.id} className="ring-arc" cx="88" cy="88" r={R} fill="none" stroke={s.color} strokeWidth="12" strokeLinecap="round"
                strokeDasharray={`${seg} ${C - seg}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="display tabular text-[40px] leading-none">{sent}<span className="faint text-[14px] font-normal"> of {goal}</span></p>
            <p className="tile mx-auto mt-2 w-fit rounded-full px-2 py-0.5 text-[10px]">sent this week</p>
          </div>
        </div>
      </div>
      <div className="flex max-w-[200px] flex-wrap justify-center gap-x-2.5 gap-y-1">
        {STAGES.map((s) => (
          <span key={s.id} className="faint flex items-center gap-1 text-[10px]"><i className="h-1.5 w-1.5 rounded-[2px]" style={{ background: s.color }} />{STAGE_LABEL[s.id]}</span>
        ))}
      </div>
    </div>
  );
}

function Focus() {
  const { stats, contacts, openContact, openDraft, save } = useOutreach();
  const calls = stats.upcoming.filter((e) => e.source === "contact" && e.contact).map((e) => contacts.find((c) => c.email === e.contact)).filter(Boolean);
  const list = [
    ...stats.owe.map((c) => ({ c, why: "Reply needed", tone: "#f27f7f" })),
    ...calls.map((c) => ({ c, why: "Call coming up", tone: "#f08a5d" })),
    ...stats.followUps.map((c) => ({ c, why: "Follow-up due", tone: "#f2c14e" })),
  ].filter((x, i, a) => a.findIndex((y) => y.c.email === x.c.email) === i);
  const [i, setI] = useState(0);
  if (!list.length) {
    return <div className="faint grid h-full place-items-center p-6 text-center text-[12px]"><span><Check size={16} className="mx-auto mb-2 text-[var(--good)]" />Nobody needs you right now.</span></div>;
  }
  const { c, why, tone } = list[Math.min(i, list.length - 1)];
  const rank = RANK[c.stage] ?? 0;
  const steps = [
    { label: "Emailed", done: true },
    { label: "Got a reply", done: rank >= 1 || Boolean(c.repliedAt) },
    { label: "Call scheduled", done: rank >= 2 },
    { label: "Call done", done: rank >= 3 },
    { label: "Referral or interview", done: rank >= 4 },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const go = (d) => setI((x) => (x + d + list.length) % list.length);

  let action;
  if (why === "Reply needed" && c.lastThread?.threadId) action = <button onClick={() => openDraft(c.email)} className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium">Draft reply</button>;
  else if (why === "Call coming up") action = <button onClick={() => save("contact", { email: c.email, changes: { stage: "Call Done", nextStep: null } }, "Marked the call done")} className="inline-flex items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium"><Check size={13} /> Call done</button>;
  else action = <Link to={composeLink(c)} className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium">Follow up</Link>;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="faint flex items-center gap-1.5 text-[11px]"><Target size={12} /> In focus · {Math.min(i, list.length - 1) + 1} of {list.length}</span>
        <span className="flex gap-1">
          <button onClick={() => go(-1)} aria-label="Previous" className="tile grid h-7 w-7 place-items-center rounded-lg"><ChevronLeft size={14} /></button>
          <button onClick={() => go(1)} aria-label="Next" className="tile grid h-7 w-7 place-items-center rounded-lg"><ChevronRight size={14} /></button>
        </span>
      </div>
      <div>
        <button onClick={() => openContact(c.email)} className="display text-left text-[22px] leading-tight hover:underline">{c.name}</button>
        <p className="faint text-[12px]">{[c.role, c.firm].filter(Boolean).join(" · ") || c.email}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[12px]">
        <span><span className="faint block text-[10px]">Stage</span>{STAGE_LABEL[c.stage] || c.stage}</span>
        <span><span className="faint block text-[10px]">Last email</span>{timeAgo(c.lastSentAt)}</span>
        <span><span className="faint block text-[10px]">Relationship</span>{c.relationship || "Cold"}</span>
      </div>
      <span className="w-fit rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: `${tone}22`, color: tone }}>● {why}</span>
      <div className="tile rounded-xl">
        <p className="faint flex justify-between border-b border-[var(--edge)] px-3 py-2 text-[11px]"><span>Outreach steps</span><span>{Math.round((doneCount / steps.length) * 100)}% done</span></p>
        <ul>
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-2.5 border-b border-[var(--edge)] px-3 py-2 text-[12px] last:border-0">
              <span className={`grid h-4 w-4 place-items-center rounded-[5px] ${s.done ? "bg-accent" : "border border-[var(--edge)]"}`}>{s.done && <Check size={11} strokeWidth={3} />}</span>
              <span className={s.done ? "muted" : ""}>{s.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={() => openContact(c.email)} className="tile rounded-full px-3.5 py-1.5 text-[12px] font-medium">Open contact</button>
        {action}
      </div>
    </div>
  );
}

function Pipeline({ counts }) {
  const max = Math.max(1, ...STAGES.map((s) => counts[s.id]));
  const total = STAGES.reduce((n, s) => n + counts[s.id], 0) || 1;
  const talking = counts.Replied + counts["Call Scheduled"] + counts["Call Done"] + counts.Referral;
  return (
    <section className="tile flex flex-col rounded-[18px] p-5">
      <div className="mb-3 flex items-start justify-between">
        <div><h2 className="text-[14px] font-medium">Pipeline</h2><p className="faint text-[11px]">{total} people · {counts.Referral} referrals</p></div>
        <Link to="/pipeline" className="text-[12px] text-accent">Board</Link>
      </div>
      <ul className="flex flex-1 flex-col gap-1">
        {STAGES.map((s) => (
          <li key={s.id}>
            <Link to="/pipeline" className="flex items-center gap-3 rounded-xl px-1 py-2 hover:bg-[var(--tile-hover)]">
              <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: `${s.color}22`, color: s.color }}><s.icon size={14} /></span>
              <span className="w-[92px] leading-tight"><span className="block text-[12px] font-medium">{STAGE_LABEL[s.id]}</span><span className="faint text-[10px]">{counts[s.id]} {counts[s.id] === 1 ? "person" : "people"}</span></span>
              <span className="track h-1.5 flex-1 overflow-hidden rounded-full"><span className="block h-full rounded-full" style={{ width: `${(counts[s.id] / max) * 100}%`, background: s.color }} /></span>
              <ChevronRight size={13} className="faint" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex h-2 gap-1">
        {STAGES.map((s) => counts[s.id] > 0 && <span key={s.id} className="rounded-full" style={{ flex: counts[s.id], background: s.color }} />)}
      </div>
      <p className="faint mt-2 text-[11px]">{talking} in conversation · {counts.Sent} waiting on a reply</p>
    </section>
  );
}

export default function StudioHero() {
  const { contacts, stats } = useOutreach();
  const counts = Object.fromEntries(STAGES.map((s) => [s.id, 0]));
  for (const c of contacts) if (c.stage in counts) counts[c.stage]++;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <section className="tile grid gap-6 rounded-[18px] p-5 sm:grid-cols-[200px_minmax(0,1fr)]">
        <Ring counts={counts} sent={stats.thisWeek.sent} goal={stats.weeklyGoal} />
        <Focus />
      </section>
      <Pipeline counts={counts} />
    </div>
  );
}
