import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, Clock, Inbox, Mail, MessageSquareReply, Phone, RefreshCw, Send } from "lucide-react";
import { Avatar, Tile } from "../components/Card.jsx";
import { composeLink } from "../components/ContactDrawer.jsx";
import Empty from "../components/Empty.jsx";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { daysIn, fmtDate, gmailThreadUrl, timeAgo, todayYMD } from "../lib/stats.js";
import { useLook } from "../lib/look.js";
import StudioHero, { StudioHeader } from "../components/StudioToday.jsx";
import WorkspaceToday from "../components/WorkspaceToday.jsx";

const rise = (i) => ({ initial: { opacity: 0.4, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] } });

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
const plural = (n, word) => `${n} ${n === 1 ? word : word === "reply" ? "replies" : `${word}s`}`;

export default function Today() {
  const { stats, contacts, meta, gmail, loading, error, reload, settings } = useOutreach();
  const [syncing, setSyncing] = useState(false);
  const look = useLook();
  const studio = look === "studio";

  const sync = async () => {
    setSyncing(true);
    try { await api.syncReplies(); await reload(); } finally { setSyncing(false); }
  };

  const calls = stats.upcoming.filter((e) => e.source === "contact");
  const parts = [
    stats.owe.length && plural(stats.owe.length, "reply") + (stats.owe.length === 1 ? " needs" : " need") + " an answer",
    stats.followUps.length && plural(stats.followUps.length, "follow-up") + " due",
    calls.length && plural(calls.length, "call") + " this week",
  ].filter(Boolean);

  const summary = loading ? "Loading…" : parts.length ? parts.join(" · ") : contacts.length ? "You're all caught up." : "Let's get your outreach going.";
  const syncButton = gmail?.connected && (
    <button onClick={sync} disabled={syncing} className="tile flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3 text-left text-[11px] leading-tight">
      <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
      <span><span className="block font-medium">{syncing ? "Checking Gmail…" : "Check replies"}</span><span className="faint">last {timeAgo(meta?.lastSync)}</span></span>
    </button>
  );

  if (look === "workspace") return <WorkspaceToday />;

  if (studio) {
    return (
      <div className="flex flex-col gap-4">
        <motion.div {...rise(0)}><StudioHeader summary={summary} right={syncButton} /></motion.div>
        {error && <p role="alert" className="tile rounded-[16px] p-3 text-[12px] text-[var(--warn)]">Couldn't load your data: {error}</p>}
        {loading ? <div className="tile h-64 animate-pulse rounded-[18px]" /> : !contacts.length ? <Empty /> : (
          <>
            <motion.div {...rise(1)}><StudioHero /></motion.div>
            <motion.div {...rise(2)}><NeedsYou /></motion.div>
            <motion.div {...rise(3)}><WeekCompare /></motion.div>
            <motion.div {...rise(4)}><Activity /></motion.div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <motion.header {...rise(0)} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">{greeting()}{settings?.name ? `, ${settings.name.trim().split(/\s+/)[0]}` : ""}</h1>
          <p className="muted text-[13px]">{loading ? "Loading…" : parts.length ? parts.join(" · ") : contacts.length ? "You're all caught up." : "Let's get your outreach going."}</p>
        </div>
        {gmail?.connected && (
          <button onClick={sync} disabled={syncing} className="tile flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3 text-left text-[11px] leading-tight">
            <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
            <span><span className="block font-medium">{syncing ? "Checking Gmail…" : "Check replies"}</span><span className="faint">last {timeAgo(meta?.lastSync)}</span></span>
          </button>
        )}
      </motion.header>

      {error && <p role="alert" className="tile rounded-[16px] p-3 text-[12px] text-[var(--warn)]">Couldn't load your data: {error}</p>}

      {loading ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : !contacts.length ? <Empty /> : (
        <>
          <motion.div {...rise(1)}><NeedsYou limit={5} title="Up next" /></motion.div>
        </>
      )}
    </div>
  );
}

function NeedsYou({ limit = 12, title = "Needs you" }) {
  const { stats, save, openContact, gmail } = useOutreach();
  const [done, setDone] = useState(new Set());
  const today = todayYMD();

  const items = [
    ...stats.owe.map((c) => ({ kind: "owe", c, at: c.lastThread.at })),
    ...stats.upcoming.filter((e) => e.source === "contact").map((e) => ({ kind: "call", e, c: null, at: e.date })),
    ...stats.followUps.map((c) => ({ kind: "follow", c, at: c.lastSentAt })),
  ].filter((x) => !done.has(x.c?.email || x.e?.id));

  const markCallDone = async (e) => {
    setDone((s) => new Set(s).add(e.id));
    await save("contact", { email: e.contact, changes: { nextStep: null, stage: "Call Done" } }, "Marked as done").catch(() => {});
  };
  const { contacts } = useOutreach();

  return (
    <Tile title={<span className="flex items-center gap-2">{title} <span className="tile rounded-full px-2 text-[11px]">{items.length}</span></span>} right={<span />} lift={false}>
      {!items.length ? (
        <p className="faint flex items-center gap-2 py-6 text-[12px]"><Check size={14} className="text-[var(--good)]" /> Nothing waiting on you. A good time to send a few new emails.</p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {items.slice(0, limit).map((x) => {
            if (x.kind === "call") {
              const c = contacts.find((p) => p.email === x.e.contact);
              const overdue = x.e.date < today;
              return (
                <Row key={`call-${x.e.id}`} icon={Phone} tone="bg-accent" name={x.e.title} who={c} onOpen={() => c && openContact(c.email)}
                  meta={`${overdue ? "Was " : ""}${fmtDate(x.e.date)}${x.e.time ? ` · ${x.e.time}` : ""}`} metaWarn={overdue}
                  action={<button onClick={() => markCallDone(x.e)} className="tile rounded-full px-3 py-1 text-[11px] font-medium">Mark done</button>} />
              );
            }
            if (x.kind === "owe") {
              return (
                <Row key={`owe-${x.c.email}`} icon={MessageSquareReply} tone="bg-[#f87171]" name={`${x.c.name} replied`} who={x.c} onOpen={() => openContact(x.c.email)}
                  meta={`“${x.c.lastThread.snippet || "New message"}” · ${timeAgo(x.c.lastThread.at)}`} metaWarn={daysIn(x.c.lastThread.at) >= 2}
                  action={<a href={gmailThreadUrl(x.c.lastThread.threadId, gmail?.email)} target="_blank" rel="noreferrer" className="rounded-full bg-accent px-3 py-1 text-[11px] font-medium text-white">Reply</a>} />
              );
            }
            return (
              <Row key={`fu-${x.c.email}`} icon={Clock} tone="bg-[var(--warn)]" name={`Follow up with ${x.c.name}`} who={x.c} onOpen={() => openContact(x.c.email)}
                meta={`No reply in ${daysIn(x.c.lastSentAt)} days · “${x.c.lastSubject}”`}
                action={<Link to={composeLink(x.c)} className="tile rounded-full px-3 py-1 text-[11px] font-medium">Follow up</Link>} />
            );
          })}
          {items.length > limit && (
            <li className="flex gap-2 px-2 pt-3 text-[12px]">
              <span className="faint">+{items.length - limit} more ·</span>
              <Link className="font-medium underline-offset-2 hover:underline" to="/replies">See replies</Link>
              <span className="faint">·</span>
              <Link className="font-medium underline-offset-2 hover:underline" to="/pipeline">See follow-ups</Link>
            </li>
          )}
        </ul>
      )}
    </Tile>
  );
}

function Row({ icon: Icon, tone, name, meta, metaWarn, who, action, onOpen }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-[var(--tile)]">
      <button onClick={onOpen} className="relative shrink-0" aria-label={`Open ${who?.name || name}`}>
        <Avatar name={who?.name || name} size={34} />
        <span className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full ${tone} text-white ring-2 ring-[var(--panel)]`}><Icon size={9} /></span>
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13px] font-medium">{name}{who?.firm ? <span className="faint font-normal"> · {who.firm}</span> : null}</span>
        <span className={`block truncate text-[11px] ${metaWarn ? "text-[var(--warn)]" : "faint"}`}>{meta}</span>
      </button>
      <span className="shrink-0">{action}</span>
    </li>
  );
}

function WeekCompare() {
  const { stats } = useOutreach();
  const a = stats.thisWeek, b = stats.lastWeek;
  const cards = [
    { label: "Emails sent", icon: Send, now: a.sent, before: b.sent },
    { label: "Replies received", icon: Inbox, now: a.replies, before: b.replies },
    { label: "Reply rate", icon: Mail, now: a.replyRate, before: b.replyRate, suffix: "%" },
    { label: "Calls booked", icon: Phone, now: a.calls, before: b.calls },
  ];
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[13px] font-medium">This week</h2>
        <span className="faint text-[11px]">vs. the 7 days before</span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => {
          const diff = c.now - c.before;
          const Icon = diff >= 0 ? ArrowUpRight : ArrowDownRight;
          return (
            <motion.div key={c.label} whileHover={{ y: -3 }} className="tile rounded-[18px] p-3.5">
              <span className="tile grid h-7 w-7 place-items-center rounded-full"><c.icon size={13} /></span>
              <p className="faint mt-3 text-[11px]">{c.label}</p>
              <p className="display tabular text-[28px] leading-tight">{c.now}{c.suffix}</p>
              <p className={`tabular flex items-center gap-0.5 text-[11px] ${diff > 0 ? "text-[var(--good)]" : diff < 0 ? "text-[var(--warn)]" : "faint"}`}>
                {diff !== 0 && <Icon size={11} />}{diff === 0 ? "Same as last week" : `${Math.abs(diff)}${c.suffix || ""} vs. last week`}
              </p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

const ACT = {
  sent: { icon: Send, text: (a) => <>You emailed <b className="font-medium">{a.name}</b></>, tone: "faint" },
  replied: { icon: MessageSquareReply, text: (a) => <><b className="font-medium">{a.name}</b> replied</>, tone: "text-[var(--good)]" },
  bounced: { icon: AlertTriangle, text: (a) => <>Bounced: <b className="font-medium">{a.email}</b></>, tone: "text-[var(--warn)]" },
  stage: { icon: ArrowUpRight, text: (a) => <><b className="font-medium">{a.name}</b> moved to {a.stage === "auto" ? "automatic" : a.stage}</>, tone: "text-accent" },
};

export function Activity() {
  const { stats, openContact } = useOutreach();
  return (
    <Tile title="Recent activity" right={<span />} lift={false}>
      <ul className="flex flex-col gap-0.5">
        {stats.activity.slice(0, 10).map((a, i) => {
          const k = ACT[a.kind];
          return (
            <li key={`${a.kind}-${a.at}-${i}`}>
              <button onClick={() => openContact(a.email)} className="flex w-full items-center gap-3 rounded-xl px-1 py-1.5 text-left text-[12px] hover:bg-[var(--tile)]">
                <k.icon size={13} className={`shrink-0 ${k.tone}`} />
                <span className="min-w-0 flex-1 truncate">{k.text(a)}{a.subject && a.kind !== "stage" ? <span className="faint"> · {a.subject}</span> : null}</span>
                <span className="faint tabular shrink-0 text-[11px]">{timeAgo(a.at)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}
