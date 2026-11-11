// Workspace look's home screen: welcome banner, people / response time / reply rate cards, the week,
// what's next on the calendar, automation, and a right column with the week strip, firms and "Up next".
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, Circle, Plus, Square, Users, Zap } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber.jsx";
import { Avatar } from "./Card.jsx";
import { composeLink } from "./ContactDrawer.jsx";
import { useOutreach } from "../lib/data.jsx";
import { fmtHours, timeAgo, todayYMD } from "../lib/stats.js";

const DAY = 864e5;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const card = "ws-card tile rounded-[22px] p-5";


function Banner() {
  const { stats, contacts, settings } = useOutreach();
  const h = new Date().getHours();
  const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const first = settings?.name?.trim().split(/\s+/)[0];
  const recent = contacts.filter((c) => c.repliedAt && Date.now() - new Date(c.repliedAt) < 30 * DAY).slice(0, 4);
  const replies = stats.owe.length;
  const followUps = stats.followUps.length;
  return (
    <section className="ws-card flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-6 text-white" style={{ background: "var(--ws-dark)", boxShadow: "var(--shadow)" }}>
      <div className="min-w-0">
        <p className="text-[12px] text-white/60">{hello}{first ? `, ${first}` : ""}</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em] sm:text-[30px]">Outreach overview</h1>
        {replies || followUps ? (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-white/90">
            {replies > 0 && <Link to="/replies" className="underline decoration-white/45 underline-offset-4 hover:text-white">{replies} {replies === 1 ? "reply" : "replies"} to answer</Link>}
            {followUps > 0 && <Link to="/pipeline?view=follow-ups" className="underline decoration-white/45 underline-offset-4 hover:text-white">{followUps} follow-up{followUps === 1 ? "" : "s"} due</Link>}
          </div>
        ) : (
          <p className="mt-1.5 text-[13px] text-white/70">You're all caught up. A good day to reach out to someone new.</p>
        )}
        <Link to="/compose" className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold text-white shadow-[0_8px_22px_-8px_var(--p-warm)] transition hover:brightness-110" style={{ background: "var(--ws-orange)" }}>
          <Plus size={14} /> New email
        </Link>
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center">
          {recent.length > 4 && <span className="mr-1 text-[11px] text-white/60">+{recent.length - 4}</span>}
          {recent.map((c, i) => <span key={c.email} className="rounded-full ring-2 ring-[var(--p-deep-2)]" style={{ marginLeft: i ? -10 : 0 }}><Avatar name={c.name} size={38} /></span>)}
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/80">
          <i className="h-1.5 w-1.5 rounded-full bg-[var(--p-strong-2)]" /> {stats.thisWeek.replies} {stats.thisWeek.replies === 1 ? "reply" : "replies"} this week
        </span>
      </div>
    </section>
  );
}

function People() {
  const { contacts, openContact } = useOutreach();
  const shown = contacts.slice(0, 6);
  const talking = contacts.filter((c) => c.repliedAt).length;
  return (
    <section className={card}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[14px] font-medium">People <span className="flex items-center gap-1 rounded-full bg-[var(--p-soft)]/60 px-2 py-0.5 text-[10px] font-semibold text-[var(--p-ink)] light:bg-[var(--p-soft-2)]"><i className="h-1.5 w-1.5 rounded-full bg-[var(--p-strong)]" />{talking}</span></h2>
        <Link to="/contacts" aria-label="All contacts" className="faint hover:text-[var(--ink)]"><Plus size={15} className="rounded-full border border-current p-[1px]" /></Link>
      </div>
      <div className="grid grid-cols-3 gap-x-2 gap-y-4">
        {shown.map((c) => (
          <button key={c.email} onClick={() => openContact(c.email)} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <span className={`rounded-full p-[2px] ${c.repliedAt ? "ring-2 ring-[var(--p-strong)]/70" : ""}`}><Avatar name={c.name} size={44} /></span>
            <span className="w-full truncate text-[11px] leading-tight">{c.name.split(" ")[0]}<span className="faint block truncate">{c.firm || " "}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function ResponseTime() {
  const { stats } = useOutreach();
  const total = stats.speed.reduce((n, s) => n + s.n, 0) || 1;
  const buckets = [
    { label: "Same day", n: stats.speed[0].n + stats.speed[1].n, color: "var(--p-strong)" },
    { label: "1–3 days", n: stats.speed[2].n, color: "var(--p-strong-2)" },
    { label: "Slower", n: stats.speed[3].n + stats.speed[4].n, color: "var(--p-strong-3)" },
  ];
  const med = stats.medianResponseHours;
  return (
    <section className={card}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="faint text-[12px]">Typical reply time</h2>
        <Link to="/analytics" aria-label="Analytics" className="faint hover:text-[var(--ink)]"><ArrowUpRight size={15} /></Link>
      </div>
      <p className="tabular text-[44px] font-light leading-none tracking-[-0.03em]">{med == null ? "—" : fmtHours(med)}</p>
      <p className="faint mt-1 text-[11px]">from your email to their reply</p>
      <div className="mt-5 flex items-end gap-1.5">
        {buckets.map((b) => (
          <div key={b.label} className="flex flex-col gap-1.5" style={{ flex: Math.max(b.n, 0.6) }}>
            <span className="h-2 rounded-full" style={{ background: b.color }} />
            <span className="text-[10px] leading-tight"><b className="tabular">{Math.round((b.n / total) * 100)}%</b><span className="faint block">{b.label}</span></span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ReplyRate() {
  const { stats } = useOutreach();
  const w = stats.thisWeek;
  const max = Math.max(1, w.sent, w.replies, w.calls);
  const bars = [
    { label: "Sent", v: w.sent, bg: "linear-gradient(180deg,var(--p-soft),var(--p-strong-3))" },
    { label: "Replies", v: w.replies, bg: "linear-gradient(180deg,var(--p-strong-2),var(--p-strong))" },
    { label: "Calls", v: w.calls, bg: "linear-gradient(180deg,var(--p-deep-2),var(--p-deep))" },
  ];
  return (
    <section className={card}>
      <div className="mb-2 flex items-center justify-between text-[12px]">
        <h2 className="faint">Reply rate</h2><span className="faint"><AnimatedNumber value={w.replyRate} suffix="%" /></span>
      </div>
      <div className="flex h-[118px] items-end justify-center gap-3">
        {bars.map((b) => (
          <div key={b.label} className="flex flex-col items-center gap-1.5">
            <span className="tabular text-[10px] font-semibold">{b.v}</span>
            <span className="chart-bar-in w-7 rounded-full" style={{ height: `${18 + (b.v / max) * 72}px`, background: b.bg }} title={`${b.label}: ${b.v}`} />
            <span className="faint text-[9.5px]">{b.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Statistics() {
  const { stats, emails = [] } = useOutreach();
  const [range, setRange] = useState("week");
  const month = useMemo(() => {
    const since = Date.now() - 30 * DAY;
    const es = emails.filter((e) => new Date(e.sentAt) >= since);
    return { sent: es.length, replies: emails.filter((e) => e.repliedAt && new Date(e.repliedAt) >= since).length, calls: stats.thisWeek.calls };
  }, [emails, stats.thisWeek.calls]);
  const s = range === "week" ? stats.thisWeek : month;
  const goal = range === "week" ? stats.weeklyGoal : stats.weeklyGoal * 4;
  const ticks = 34;
  const on = Math.round(Math.min(1, s.sent / Math.max(1, goal)) * ticks);
  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium">Statistics</h2>
        <div className="flex rounded-full bg-[var(--tile-hover)] p-0.5 text-[11px]">
          {[["week", "Weekly"], ["month", "Monthly"]].map(([k, l]) => (
            <button key={k} onClick={() => setRange(k)} className={`rounded-full px-2.5 py-1 ${range === k ? "bg-[var(--p-deep)] text-white" : "faint"}`}>{l}</button>
          ))}
        </div>
      </div>
      <p className="mt-3 flex items-baseline gap-2"><span className="tabular text-[34px] font-light tracking-[-0.03em]"><AnimatedNumber value={s.sent} digits={2} /></span><span className="faint text-[20px] font-light">|</span><span className="tabular text-[34px] font-light tracking-[-0.03em]">{String(goal).padStart(2, "0")}</span><span className="faint text-[11px]">emails sent of your goal</span></p>
      <div className="mt-2 flex h-6 items-end gap-[3px]" aria-label={`${s.sent} of ${goal}`}>
        {Array.from({ length: ticks }, (_, i) => <span key={i} className="flex-1 rounded-[2px]" style={{ height: i < on ? "100%" : "55%", background: i < on ? "var(--p-strong)" : "var(--track)" }} />)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[var(--tile-hover)] p-4 text-center">
          <Square size={18} className="faint mx-auto" />
          <p className="tabular mt-2 text-[22px] font-light"><AnimatedNumber value={s.replies} digits={2} /></p>
          <p className="faint text-[11px]">Replies</p>
        </div>
        <div className="rounded-2xl bg-[var(--tile-hover)] p-4 text-center">
          <Circle size={18} className="faint mx-auto" />
          <p className="tabular mt-2 text-[22px] font-light"><AnimatedNumber value={s.calls} digits={2} /></p>
          <p className="faint text-[11px]">Calls booked</p>
        </div>
      </div>
    </section>
  );
}

function NextEvent() {
  const { stats } = useOutreach();
  const e = stats.upcoming[0];
  return (
    <Link to="/calendar" className="ws-card flex items-center gap-3 rounded-[22px] p-3 text-white" style={{ background: "var(--ws-dark)", boxShadow: "var(--shadow)" }}>
      <span className="flex min-w-0 flex-1 items-center gap-3 rounded-full bg-white px-3 py-2 text-[var(--p-deep)]">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--p-soft-2)]"><CalendarDays size={14} /></span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[12.5px] font-medium">{e ? e.title : "Nothing on the calendar this week"}</span>
          <span className="block text-[10.5px] text-[var(--p-deep)]/55">{e ? new Date(`${e.date}T${e.time || "12:00"}`).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", ...(e.time ? { hour: "numeric", minute: "2-digit" } : {}) }) : "Add deadlines and calls in Calendar"}</span>
        </span>
      </span>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/25"><ArrowUpRight size={14} /></span>
    </Link>
  );
}

function AutomationCard() {
  const { scheduled = [] } = useOutreach();
  const queued = scheduled.filter((x) => x.email?.source === "automation" && x.status === "pending").length;
  return (
    <section className={`${card} flex gap-4`}>
      <div className="flex w-[42%] flex-col justify-between rounded-2xl p-3" style={{ background: "linear-gradient(160deg,var(--p-soft-2),var(--p-warm-tint))" }}>
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--p-deep)] text-white"><Zap size={14} /></span>
        <div className="mt-6 text-[var(--p-deep)]">
          <p className="text-[13px] font-semibold">Autopilot</p>
          <ul className="mt-1 space-y-0.5 text-[10px] text-[var(--p-deep)]/60">
            <li>✓ Finds people near you</li><li>✓ Looks up emails</li><li>✓ Sends on your schedule</li>
          </ul>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-[17px] font-semibold leading-tight tracking-[-0.01em]">Put outreach on <span className="serif-accent">autopilot</span></p>
        <p className="faint mt-1.5 text-[11.5px] leading-snug">{queued ? `${queued} email${queued === 1 ? "" : "s"} queued to go out.` : "Approve one email and it reaches new people every day."}</p>
        <Link to="/automation" className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--p-soft)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--p-ink)]">
          <Zap size={12} /> {queued ? "Open automation" : "Set up automation"}
        </Link>
      </div>
    </section>
  );
}

/* ───────────── right column ───────────── */

function Week() {
  const { calendar } = useOutreach();
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState(todayYMD());
  const start = new Date(); start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => new Date(+start + i * DAY));
  const byDay = (d) => calendar.filter((e) => e.date === d);
  const list = byDay(picked);
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{days[3].toLocaleDateString("en-US", { month: "long" })}, {days[3].getFullYear()}</h2>
        <span className="flex gap-1">
          <button onClick={() => setOffset(offset - 1)} aria-label="Previous week" className="tile grid h-7 w-7 place-items-center rounded-full"><ChevronLeft size={14} /></button>
          <button onClick={() => setOffset(offset + 1)} aria-label="Next week" className="tile grid h-7 w-7 place-items-center rounded-full"><ChevronRight size={14} /></button>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {days.map((d) => {
          const k = ymd(d), on = k === picked, n = byDay(k).length;
          return (
            <button key={k} onClick={() => setPicked(k)} className={`flex flex-col items-center gap-1 rounded-2xl py-2 text-[11px] transition ${on ? "bg-[var(--p-deep)] text-white" : "hover:bg-[var(--tile-hover)]"}`}>
              <span className={on ? "text-white/70" : "faint"}>{d.toLocaleDateString("en-US", { weekday: "short" })}</span>
              <span className="text-[14px] font-medium">{d.getDate()}</span>
              <span className="flex h-1 gap-0.5">{Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} className={`h-1 w-1 rounded-full ${on ? "bg-white" : "bg-[var(--p-strong)]"}`} />)}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-2 space-y-1">
        {list.length ? list.slice(0, 3).map((e) => (
          <li key={e.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px]">
            <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--p-strong)]" /><span className="min-w-0 flex-1 truncate">{e.title}</span><span className="faint shrink-0">{e.time}</span>
          </li>
        )) : <li className="faint px-2 py-1.5 text-[12px]">Nothing on this day.</li>}
      </ul>
    </div>
  );
}

const SWATCH = ["linear-gradient(150deg,var(--p-strong),var(--p-strong-3))", "linear-gradient(150deg,var(--p-deep),var(--p-deep-2))", "linear-gradient(150deg,var(--p-strong-2),var(--p-soft))", "linear-gradient(150deg,var(--p-deep-2),var(--p-strong))"];

function Firms() {
  const { firmList } = useOutreach();
  const firms = [...firmList].filter((f) => f.name !== "No firm listed").sort((a, b) => b.lastActivity - a.lastActivity).slice(0, 8);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[14px] font-medium">Firms in play</h2>
        <Link to="/firms" aria-label="All firms" className="faint hover:text-[var(--ink)]"><ArrowUpRight size={15} /></Link>
      </div>
      <div className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1">
        {firms.map((f, i) => (
          <Link key={f.name} to="/firms" className="ws-card tile w-[118px] shrink-0 snap-start overflow-hidden rounded-2xl">
            <span className="relative grid h-[62px] place-items-center text-[18px] font-semibold text-white" style={{ background: SWATCH[i % SWATCH.length] }}>
              {f.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3)}
              <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/35 px-1.5 text-[9px] font-medium">{f.contacts} {f.contacts === 1 ? "person" : "people"}</span>
            </span>
            <span className="block p-2 text-[11px] leading-tight">
              <span className="line-clamp-2 font-medium">{f.name}</span>
              <span className="faint mt-1 block text-[10px]">{f.replied} replied · {timeAgo(new Date(f.lastActivity).toISOString())}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function UpNext() {
  const { stats, contacts, openContact, openDraft, save } = useOutreach();
  const [tab, setTab] = useState("replies");
  const calls = stats.upcoming.filter((e) => e.source === "contact" && e.contact).map((e) => ({ e, c: contacts.find((c) => c.email === e.contact) })).filter((x) => x.c);
  const tabs = [["replies", "Replies", stats.owe.length], ["follow", "Follow-ups", stats.followUps.length], ["calls", "Calls", calls.length]];
  let rows = [];
  if (tab === "replies") rows = stats.owe.map((c) => ({ c, text: <><b className="font-medium">{c.name}</b> replied{c.firm ? ` from ${c.firm}` : ""}: “{(c.lastThread?.snippet || "").slice(0, 70)}”</>, when: timeAgo(c.lastThread?.at), action: c.lastThread?.threadId ? <button onClick={() => openDraft(c.email)} className="ws-pill">Reply</button> : null }));
  if (tab === "follow") rows = stats.followUps.map((c) => ({ c, text: <><b className="font-medium">{c.name}</b>{c.firm ? ` at ${c.firm}` : ""} hasn't replied yet</>, when: timeAgo(c.lastSentAt), action: <Link to={composeLink(c)} className="ws-pill">Follow up</Link> }));
  if (tab === "calls") rows = calls.map(({ e, c }) => ({ c, text: <><b className="font-medium">{e.title}</b>{e.time ? ` at ${e.time}` : ""}</>, when: e.date, action: <button onClick={() => save("contact", { email: c.email, changes: { stage: "Call Done", nextStep: null } }, "Marked the call done")} className="ws-pill"><Check size={11} /> Done</button> }));
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium">Up next</h2>
        <Link to="/replies" aria-label="All replies" className="faint hover:text-[var(--ink)]"><Users size={15} /></Link>
      </div>
      <div className="mt-2 flex gap-4 border-b border-[var(--edge)] text-[11.5px]">
        {tabs.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 pb-1.5 ${tab === k ? "border-[var(--p-strong)] font-medium" : "faint border-transparent"}`}>{l}{n ? ` · ${n}` : ""}</button>
        ))}
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {rows.slice(0, 4).map(({ c, text, when, action }) => (
          <li key={c.email} className="ws-card tile flex items-center gap-3 rounded-2xl px-3 py-2.5">
            <button onClick={() => openContact(c.email)} aria-label={`Open ${c.name}`}><Avatar name={c.name} size={32} /></button>
            <span className="min-w-0 flex-1 text-[11.5px] leading-snug"><span className="line-clamp-2">{text}</span><span className="faint text-[10px]">{when}</span></span>
            {action}
          </li>
        ))}
        {!rows.length && <li className="faint py-6 text-center text-[12px]">Nothing here right now.</li>}
        {rows.length > 4 && <li className="faint text-center text-[11px]">+{rows.length - 4} more · <Link to={tab === "replies" ? "/replies" : "/pipeline"} className="underline">See all</Link></li>}
      </ul>
    </div>
  );
}

export default function WorkspaceToday() {
  const { loading, contacts, error } = useOutreach();
  if (loading) return <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"><div className="tile h-72 animate-pulse rounded-[22px]" /><div className="tile h-72 animate-pulse rounded-[22px]" /></div>;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-4">
        {error && <p role="alert" className="tile rounded-[16px] p-3 text-[12px] text-[var(--warn)]">Couldn't load your data: {error}</p>}
        <Banner />
        {contacts.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-[1.25fr_1fr_0.8fr]">
              <People /><ResponseTime /><ReplyRate />
            </div>
            <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
              <Statistics />
              <div className="flex min-w-0 flex-col gap-4"><NextEvent /><AutomationCard /></div>
            </div>
          </>
        )}
      </div>
      <aside className="tile flex min-w-0 flex-col gap-6 rounded-[24px] p-5 xl:sticky xl:top-[5.6rem]">
        <Week />
        {contacts.length > 0 && <Firms />}
        <UpNext />
      </aside>
    </div>
  );
}
