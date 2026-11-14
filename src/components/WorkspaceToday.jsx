import Skeleton from "./Skeleton.jsx";
// Workspace look's home screen. It answers one question first: who is waiting on you today?
// Layout is a 12-column grid whose rows share column lines (12, then 4/4/4, then 8/4), beside a right column.
// Panels are flat: one white surface, no shadow, figures at regular weight, colour only on the data.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber.jsx";
import { Avatar } from "./Card.jsx";
import { composeLink } from "./ContactDrawer.jsx";
import { useOutreach } from "../lib/data.jsx";
import { fmtDate, fmtHours, timeAgo, todayYMD } from "../lib/stats.js";

const DAY = 864e5;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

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
    <section className="ov-panel">
      <header className="ov-head">
        <h2>People</h2>
        <Link to="/contacts">All {contacts.length}</Link>
      </header>
      <p className="ov-note">{count(talking, "person has", "people have")} written back</p>
      <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-4">
        {shown.map((c) => (
          <button key={c.email} onClick={() => openContact(c.email)} className="ov-person">
            <span className={c.repliedAt ? "is-talking" : ""}><Avatar name={c.name} size={40} /></span>
            <b>{c.name.split(" ")[0]}</b>
            <i>{c.firm || "\u00a0"}</i>
          </button>
        ))}
      </div>
    </section>
  );
}

function ResponseTime() {
  const { stats } = useOutreach();
  const total = stats.speed.reduce((n, s) => n + s.n, 0);
  const buckets = [
    { label: "Same day", n: stats.speed[0].n + stats.speed[1].n },
    { label: "1 to 3 days", n: stats.speed[2].n },
    { label: "Slower", n: stats.speed[3].n + stats.speed[4].n },
  ];
  const med = stats.medianResponseHours;
  return (
    <section className="ov-panel">
      <header className="ov-head"><h2>Typical reply time</h2><Link to="/analytics">Analytics</Link></header>
      <p className="ov-figure">{med == null ? "—" : fmtHours(med)}</p>
      <p className="ov-note">from your email to their reply</p>
      {total > 0 ? (
        <dl className="ov-bars">
          {buckets.map((b) => {
            const pct = Math.round((b.n / total) * 100);
            return (
              <div key={b.label}>
                <dt>{b.label}</dt>
                <dd><span><i style={{ width: `${pct}%` }} /></span><b className="tabular">{pct}%</b></dd>
              </div>
            );
          })}
        </dl>
      ) : <p className="ov-note mt-4">Reply times show here once someone writes back.</p>}
    </section>
  );
}

function ThisWeek() {
  const { stats } = useOutreach();
  const w = stats.thisWeek;
  const max = Math.max(1, w.sent, w.replies, w.calls);
  // The replies bar is the answer, so it alone takes the blue; the rest stay neutral.
  const rows = [["Emails sent", w.sent, false], ["Replies", w.replies, true], ["Calls booked", w.calls, false]];
  return (
    <section className="ov-panel">
      <header className="ov-head"><h2>Last 7 days</h2></header>
      <p className="ov-figure"><AnimatedNumber value={w.replyRate} suffix="%" /></p>
      <p className="ov-note">of this week's emails got a reply</p>
      <dl className="ov-bars">
        {rows.map(([label, v, main]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><span><i className={main ? "is-main" : "is-quiet"} style={{ width: `${(v / max) * 100}%` }} /></span><b className="tabular">{v}</b></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Goal() {
  const { stats, emails = [] } = useOutreach();
  const [range, setRange] = useState("week");
  const month = useMemo(() => {
    const since = Date.now() - 30 * DAY;
    const es = emails.filter((e) => new Date(e.sentAt) >= since);
    return { sent: es.length, replies: emails.filter((e) => e.repliedAt && new Date(e.repliedAt) >= since).length, calls: stats.thisWeek.calls };
  }, [emails, stats.thisWeek.calls]);
  const s = range === "week" ? stats.thisWeek : month;
  const goal = range === "week" ? stats.weeklyGoal : stats.weeklyGoal * 4;
  const ticks = goal <= 40 ? goal : 40;
  const on = Math.round(Math.min(1, s.sent / Math.max(1, goal)) * ticks);
  const left = Math.max(0, goal - s.sent);
  return (
    <section className="ov-panel">
      <header className="ov-head">
        <h2>Emails sent against your goal</h2>
        <div className="ov-switch" role="group" aria-label="Period">
          {[["week", "Week"], ["month", "Month"]].map(([k, l]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}
        </div>
      </header>
      <p className="ov-figure"><AnimatedNumber value={s.sent} /> <small>of {goal}</small></p>
      <p className="ov-note">{left ? `${left} to go this ${range}` : `Goal met this ${range}`}</p>
      <div className="ov-ticks" role="img" aria-label={`${s.sent} of ${goal} emails sent`}>
        {Array.from({ length: ticks }, (_, i) => <i key={i} className={i < on ? "is-on" : ""} />)}
      </div>
      <dl className="ov-split">
        <div><dt>Replies</dt><dd className="tabular"><AnimatedNumber value={s.replies} /></dd></div>
        <div><dt>Calls booked</dt><dd className="tabular"><AnimatedNumber value={s.calls} /></dd></div>
      </dl>
    </section>
  );
}

function NextEvent() {
  const { stats } = useOutreach();
  const e = stats.upcoming.find((x) => x.date >= todayYMD()) || stats.upcoming[0];
  const [, m, d] = e ? e.date.split("-").map(Number) : [];
  return (
    <Link to="/calendar" className="ov-panel ov-event">
      {e ? <span className="ov-date"><b className="tabular">{d}</b><i>{new Date(2000, m - 1, 1).toLocaleString("en-US", { month: "short" })}</i></span> : null}
      <span className="min-w-0">
        <span className="ov-note block">Next on your calendar</span>
        <b>{e ? e.title : "Nothing this week"}</b>
        <span className="ov-note block">{e ? [fmtDate(e.date, { weekday: "long" }), e.time && new Date(`2000-01-01T${e.time}`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })].filter(Boolean).join(" at ") : "Add deadlines and calls in Calendar"}</span>
      </span>
    </Link>
  );
}

function AutomationCard() {
  const { scheduled = [] } = useOutreach();
  const queued = scheduled.filter((x) => x.email?.source === "automation" && x.status === "pending").length;
  return (
    <section className="ov-panel flex flex-1 flex-col">
      <header className="ov-head"><h2>Automation</h2></header>
      <p className="ov-figure">{queued}</p>
      <p className="ov-note">{queued ? `${queued === 1 ? "email is" : "emails are"} queued to go out` : "emails queued. Approve one and it reaches new people every day."}</p>
      <Link to="/automation" className="ws-pill mt-auto w-fit">{queued ? "Review the queue" : "Set up automation"}</Link>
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
        <h2 className="ov-h2">{days[3].toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
        <span className="flex gap-1">
          <button onClick={() => setOffset(offset - 1)} aria-label="Previous week" className="ov-icon"><ChevronLeft size={14} /></button>
          <button onClick={() => setOffset(offset + 1)} aria-label="Next week" className="ov-icon"><ChevronRight size={14} /></button>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {days.map((d) => {
          const k = ymd(d), on = k === picked, n = byDay(k).length;
          return (
            <button key={k} onClick={() => setPicked(k)} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[12px] transition ${on ? "bg-[var(--p-deep)] text-white" : "hover:bg-[var(--tile-hover)]"}`}>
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

function Firms() {
  const { firmList } = useOutreach();
  const firms = [...firmList].filter((f) => f.name !== "No firm listed").sort((a, b) => b.lastActivity - a.lastActivity).slice(0, 5);
  return (
    <div>
      <header className="ov-head"><h2>Firms in play</h2><Link to="/firms">All {firmList.length}</Link></header>
      <table className="ov-table">
        <thead><tr><th scope="col">Firm</th><th scope="col" className="num">People</th><th scope="col" className="num">Replied</th><th scope="col" className="num">Last</th></tr></thead>
        <tbody>
          {firms.map((f) => (
            <tr key={f.name}>
              <th scope="row"><Link to="/firms">{f.name}</Link></th>
              <td className="num tabular">{f.contacts}</td>
              <td className={`num tabular ${f.replied ? "" : "is-zero"}`}>{f.replied}</td>
              <td className="num is-zero">{timeAgo(new Date(f.lastActivity).toISOString())}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UpNext() {
  const { stats, contacts, openContact, openDraft, save } = useOutreach();
  const [tab, setTab] = useState("replies");
  const calls = stats.upcoming.filter((e) => e.source === "contact" && e.contact).map((e) => ({ e, c: contacts.find((c) => c.email === e.contact) })).filter((x) => x.c);
  const tabs = [["replies", "Replies", stats.owe.length], ["follow", "Follow-ups", stats.followUps.length], ["calls", "Calls", calls.length]];
  let rows = [];
  if (tab === "replies") rows = stats.owe.map((c) => ({ c, text: <><b className="font-medium">{c.name}</b>{c.firm ? `, ${c.firm}` : ""}: “{(c.lastThread?.snippet || "").slice(0, 70)}”</>, when: timeAgo(c.lastThread?.at), action: c.lastThread?.threadId ? <button onClick={() => openDraft(c.email)} className="ws-pill">Reply</button> : null }));
  if (tab === "follow") rows = stats.followUps.map((c) => ({ c, text: <><b className="font-medium">{c.name}</b>{c.firm ? ` at ${c.firm}` : ""} hasn't replied yet</>, when: timeAgo(c.lastSentAt), action: <Link to={composeLink(c)} className="ws-pill">Follow up</Link> }));
  if (tab === "calls") rows = calls.map(({ e, c }) => ({ c, text: <><b className="font-medium">{e.title}</b>{e.time ? ` at ${e.time}` : ""}</>, when: e.date, action: <button onClick={() => save("contact", { email: c.email, changes: { stage: "Call Done", nextStep: null } }, "Marked the call done")} className="ws-pill"><Check size={11} /> Done</button> }));
  return (
    <div>
      <header className="ov-head"><h2>Who needs you</h2></header>
      <div className="ov-tabs" role="tablist" aria-label="Who needs you">
        {tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{n ? <span className="tabular"> {n}</span> : null}</button>)}
      </div>
      <ul className="ov-list">
        {rows.slice(0, 4).map(({ c, text, when, action }) => (
          <li key={c.email}>
            <button onClick={() => openContact(c.email)} aria-label={`Open ${c.name}`}><Avatar name={c.name} size={32} /></button>
            <span className="min-w-0 flex-1"><span className="line-clamp-2">{text}</span><span className="ov-note block">{when}</span></span>
            {action}
          </li>
        ))}
        {!rows.length && <li className="ov-note justify-center py-6">Nobody is waiting here.</li>}
      </ul>
      {rows.length > 4 && <p className="ov-note mt-2"><Link to={tab === "replies" ? "/replies" : "/pipeline"} className="underline underline-offset-2">View all {rows.length}</Link></p>}
    </div>
  );
}

export default function WorkspaceToday() {
  const { loading, contacts, error } = useOutreach();
  if (loading) return <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>;
  return (
    <div className="ov grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_376px]">
      <div className="grid min-w-0 gap-4 md:grid-cols-12">
        {error && <p role="alert" className="ov-panel md:col-span-12">Couldn't load your data: {error}</p>}
        <div className="md:col-span-12"><Banner /></div>
        {contacts.length > 0 && (
          <>
            <div className="md:col-span-4 grid"><People /></div>
            <div className="md:col-span-4 grid"><ResponseTime /></div>
            <div className="md:col-span-4 grid"><ThisWeek /></div>
            <div className="md:col-span-8 grid"><Goal /></div>
            <div className="md:col-span-4 flex flex-col gap-4"><NextEvent /><AutomationCard /></div>
          </>
        )}
      </div>
      <aside className="ov-panel ov-aside xl:sticky xl:top-[4.4rem]">
        <UpNext />
        <Week />
        {contacts.length > 0 && <Firms />}
      </aside>
    </div>
  );
}
