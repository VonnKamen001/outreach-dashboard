import Skeleton from "./Skeleton.jsx";
// The floating widgets on the right. What they show depends on the page.
import AnimatedNumber from "./AnimatedNumber.jsx";
import Disclosure from "./Disclosure.jsx";
import { ArrowRight, BellRing, CalendarDays, Target, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useOutreach } from "../lib/data.jsx";
import { fmtDate } from "../lib/stats.js";

export default function WidgetRail({ route }) {
  const { stats, loading } = useOutreach();
  if (loading) return <aside className="w-full lg:w-48 lg:shrink-0 xl:w-64"><Skeleton rows={3} /></aside>;
  const today = route === "/dashboard";
  return (
    <aside className="shell-rail grid w-full content-start gap-3 sm:grid-cols-2 lg:w-48 lg:shrink-0 lg:grid-cols-1 xl:sticky xl:top-6 xl:w-64" aria-label="Dashboard widgets">
      {today ? <Goal /> : <Contacts />}
      {!today && <FollowUps />}
      <Upcoming />
    </aside>
  );
}

function Goal() {
  const { stats } = useOutreach();
  const n = stats.thisWeek.sent, goal = stats.weeklyGoal, pct = Math.min(n / goal, 1);
  return (
    <section className="card-lift widget-blue rounded-[24px] p-4">
      <div className="flex items-center justify-between text-[12px] font-medium text-white/85">
        <span className="flex items-center gap-1.5"><Target size={13} /> Weekly goal</span>
        <Link to="/settings" className="text-[10px] text-white/70 hover:text-white">Change</Link>
      </div>
      <p className="display tabular mt-1 text-[34px] leading-none"><AnimatedNumber value={n} /><span className="text-[18px] text-white/70"> / {goal}</span></p>
      <p className="mt-1.5 text-[11px] text-white/75">{n >= goal ? "Goal hit. Nice work." : `${goal - n} more emails this week`}</p>
      <div className="mt-4 flex h-3 gap-[3px]" role="img" aria-label={`${n} of ${goal} emails`}>
        {Array.from({ length: 24 }, (_, k) => (
          <span key={k} className={`flex-1 rounded-full ${k < Math.round(pct * 24) ? "bg-white" : "bg-white/20"}`} />
        ))}
      </div>
      <Disclosure label="Weekly breakdown" className="mt-3" buttonClassName="bg-white/10 px-2 py-2 text-[11px] font-medium">
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] text-white/75">
        {[["Replies", stats.thisWeek.replies], ["Reply rate", `${stats.thisWeek.replyRate}%`], ["Calls", stats.thisWeek.calls]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/10 py-1.5"><p className="tabular text-[15px] font-medium text-white">{v}</p>{k}</div>
        ))}
      </div>
      </Disclosure>
    </section>
  );
}

function Contacts() {
  const { stats } = useOutreach();
  const months = stats.months, max = Math.max(1, ...months.map((d) => d.contacts));
  return (
    <section className="card-lift widget-blue rounded-[24px] p-4">
      <div className="flex items-center justify-between text-[12px] font-medium text-white/85">
        <span className="flex items-center gap-1.5"><Users size={13} /> Contacts</span>
        <Link to="/contacts" aria-label="Open contacts" className="text-white/70 hover:text-white"><ArrowRight size={14} /></Link>
      </div>
      <p className="display tabular mt-1 text-[34px] leading-none"><AnimatedNumber value={stats.contacts} /></p>
      <p className="mt-1.5 text-[11px] text-white/75">{stats.newThisWeek} new in the last 7 days</p>
      <Disclosure label="Contact history" className="mt-3" buttonClassName="bg-white/10 px-2 py-2 text-[11px] font-medium">
      <div className="mt-4 flex h-24 items-end gap-2">
        {months.map((d, k) => {
          const last = k === months.length - 1;
          return (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center gap-1.5" title={`${d.contacts} contacts by end of ${d.m}`}>
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  className={`chart-bar-in w-full max-w-[22px] rounded-full ${last ? "border border-white/80 bg-white/15" : d.contacts ? "bg-white" : "bg-white/25"}`}
                  style={{ height: `${Math.max(d.contacts / max * 100, 6)}%`, backgroundImage: last ? "repeating-linear-gradient(135deg, rgb(255 255 255 / .5) 0 2px, transparent 2px 6px)" : undefined }} />
              </div>
              <span className="text-[10px] text-white/70">{d.m[0]}</span>
            </div>
          );
        })}
      </div>
      </Disclosure>
    </section>
  );
}

function FollowUps() {
  const { stats } = useOutreach();
  return (
    <section className="card-lift panel rounded-[24px] p-4">
      <div className="muted flex items-center gap-1.5 text-[12px] font-medium"><BellRing size={13} /> Needs you</div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/replies" className="tile rounded-2xl p-2.5"><p className="display tabular text-[26px] leading-none">{stats.owe.length}</p><p className="faint mt-1 text-[10px]">replies to answer</p></Link>
        <Link to="/pipeline?view=follow-ups" className="tile rounded-2xl p-2.5"><p className="display tabular text-[26px] leading-none">{stats.followUps.length}</p><p className="faint mt-1 text-[10px]">follow-ups due</p></Link>
      </div>
      {stats.followUps.length > 0 && <Disclosure label="Who needs a follow-up" className="mt-3" buttonClassName="tile px-2 py-2 text-[11px] font-medium">
        <ul className="grid gap-1 px-2 pt-2 text-[11px]">
          {stats.followUps.slice(0, 4).map((contact) => <li key={contact.email}>{contact.name}</li>)}
        </ul>
      </Disclosure>}
    </section>
  );
}

function Upcoming() {
  const { calendar } = useOutreach();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = calendar.filter((e) => new Date(`${e.date}T00:00`) >= today).slice(0, 4);
  return (
    <section className="card-lift panel rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <span className="muted flex items-center gap-1.5 text-[12px] font-medium"><CalendarDays size={13} /> Coming up</span>
        <Link to="/calendar" aria-label="Open calendar" className="faint hover:text-[var(--ink)]"><ArrowRight size={14} /></Link>
      </div>
      {next.length ? (
        <ul className="mt-2 flex flex-col gap-2">
          {next.map((e) => (
            <li key={e.id} className="flex items-start gap-2.5 text-[12px]">
              <span className="tile grid w-10 shrink-0 place-items-center rounded-xl py-1 text-center leading-tight">
                <span className="faint text-[9px] uppercase">{fmtDate(e.date, { month: "short" })}</span>
                <span className="tabular text-[14px] font-medium">{Number(e.date.slice(8))}</span>
              </span>
              <span className="min-w-0"><span className="block truncate font-medium">{e.title}</span><span className="faint block truncate text-[11px]">{e.type}{e.time ? ` · ${e.time}` : ""}</span></span>
            </li>
          ))}
        </ul>
      ) : <p className="faint mt-2 text-[11px]">Nothing scheduled. Add deadlines and calls in Calendar.</p>}
    </section>
  );
}
