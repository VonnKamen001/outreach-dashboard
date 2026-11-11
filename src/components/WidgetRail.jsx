import Skeleton from "./Skeleton.jsx";
// The floating widgets on the right. What they show depends on the page.
import AnimatedNumber from "./AnimatedNumber.jsx";
import { motion } from "framer-motion";
import { ArrowRight, BellRing, CalendarDays, Target, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useOutreach } from "../lib/data.jsx";
import { fmtDate } from "../lib/stats.js";

const float = (i) => ({
  initial: { opacity: 0.4, x: 16 },
  animate: { opacity: 1, x: 0 },
  transition: { delay: 0.15 + i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  whileHover: { y: -4 },
});

export default function WidgetRail({ route }) {
  const { stats, loading } = useOutreach();
  if (loading) return <aside className="hidden w-64 shrink-0 xl:block"><Skeleton rows={3} /></aside>;
  const today = route === "/";
  return (
    <aside className="shell-rail hidden w-64 shrink-0 flex-col gap-4 xl:sticky xl:top-6 xl:flex">
      {today ? <Goal i={0} /> : <Contacts i={0} />}
      {!today && <FollowUps i={1} />}
      <Upcoming i={2} />
    </aside>
  );
}

function Goal({ i }) {
  const { stats } = useOutreach();
  const n = stats.thisWeek.sent, goal = stats.weeklyGoal, pct = Math.min(n / goal, 1);
  return (
    <motion.section {...float(i)} className="widget-blue rounded-[24px] p-4">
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
      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[10px] text-white/75">
        {[["Replies", stats.thisWeek.replies], ["Reply rate", `${stats.thisWeek.replyRate}%`], ["Calls", stats.thisWeek.calls]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/10 py-1.5"><p className="tabular text-[15px] font-medium text-white">{v}</p>{k}</div>
        ))}
      </div>
    </motion.section>
  );
}

function Contacts({ i }) {
  const { stats } = useOutreach();
  const months = stats.months, max = Math.max(1, ...months.map((d) => d.contacts));
  return (
    <motion.section {...float(i)} className="widget-blue rounded-[24px] p-4">
      <div className="flex items-center justify-between text-[12px] font-medium text-white/85">
        <span className="flex items-center gap-1.5"><Users size={13} /> Contacts</span>
        <Link to="/contacts" aria-label="Open contacts" className="text-white/70 hover:text-white"><ArrowRight size={14} /></Link>
      </div>
      <p className="display tabular mt-1 text-[34px] leading-none"><AnimatedNumber value={stats.contacts} /></p>
      <p className="mt-1.5 text-[11px] text-white/75">{stats.newThisWeek} new in the last 7 days</p>
      <div className="mt-4 flex h-24 items-end gap-2">
        {months.map((d, k) => {
          const last = k === months.length - 1;
          return (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center gap-1.5" title={`${d.contacts} contacts by end of ${d.m}`}>
              <div className="flex w-full flex-1 items-end justify-center">
                <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max((d.contacts / max) * 100, 6)}%` }}
                  transition={{ delay: 0.4 + k * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full max-w-[22px] rounded-full ${last ? "border border-white/80 bg-white/15" : d.contacts ? "bg-white" : "bg-white/25"}`}
                  style={last ? { backgroundImage: "repeating-linear-gradient(135deg, rgb(255 255 255 / .5) 0 2px, transparent 2px 6px)" } : undefined} />
              </div>
              <span className="text-[10px] text-white/70">{d.m[0]}</span>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}

function FollowUps({ i }) {
  const { stats } = useOutreach();
  return (
    <motion.section {...float(i)} className="panel rounded-[24px] p-4">
      <div className="muted flex items-center gap-1.5 text-[12px] font-medium"><BellRing size={13} /> Needs you</div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/replies" className="tile rounded-2xl p-2.5"><p className="display tabular text-[26px] leading-none">{stats.owe.length}</p><p className="faint mt-1 text-[10px]">replies to answer</p></Link>
        <Link to="/dashboard" className="tile rounded-2xl p-2.5"><p className="display tabular text-[26px] leading-none">{stats.followUps.length}</p><p className="faint mt-1 text-[10px]">follow-ups due</p></Link>
      </div>
    </motion.section>
  );
}

function Replies({ i }) {
  const { stats } = useOutreach();
  const w = stats.weeks, cur = w[w.length - 1];
  return (
    <motion.section {...float(i)} className="panel rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-medium">Reply rate</span>
        <span className="tile rounded-full px-2 py-0.5 text-[10px] font-medium">Last 5 weeks</span>
      </div>
      <p className="display tabular mt-1 text-[32px] leading-none">{cur.v}%</p>
      <p className="muted mt-1.5 text-[11px]">{cur.sent ? `${cur.replied} of this week's ${cur.sent} emails replied` : "No emails sent this week"}</p>
      <div className="-mx-1 mt-3 h-24">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={w} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="gReply" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3d7cf5" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#3d7cf5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="d" hide />
            <Tooltip cursor={{ stroke: "var(--ink-faint)", strokeDasharray: 3 }}
              content={({ active, payload, label }) => active && payload?.length ? (
                <div className="panel rounded-xl px-2.5 py-1.5 text-[11px]">
                  <p className="font-medium">Week to {label}</p>
                  <p className="tabular muted">{payload[0].payload.replied} of {payload[0].payload.sent} replied</p>
                </div>) : null} />
            <Area type="monotone" dataKey="v" stroke="var(--ink)" strokeWidth={2} fill="url(#gReply)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </motion.section>
  );
}

function Upcoming({ i }) {
  const { calendar } = useOutreach();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = calendar.filter((e) => new Date(`${e.date}T00:00`) >= today).slice(0, 4);
  return (
    <motion.section {...float(i)} className="panel rounded-[24px] p-4">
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
    </motion.section>
  );
}
