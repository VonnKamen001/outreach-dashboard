import { motion } from "framer-motion";
import { ArrowRight, BellRing, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useOutreach } from "../lib/data.jsx";

const float = (i) => ({
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  transition: { delay: 0.15 + i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  whileHover: { y: -4 },
});

export default function WidgetRail() {
  const { stats, loading } = useOutreach();
  if (loading) return <aside className="hidden w-64 shrink-0 xl:block" />;

  const months = stats.months;
  const max = Math.max(1, ...months.map((d) => d.contacts));
  const thisWeek = stats.weeks[stats.weeks.length - 1];

  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-4 xl:sticky xl:top-6 xl:flex">
      {/* Contacts — blue glass card */}
      <motion.section {...float(0)} className="widget-blue rounded-[24px] p-4">
        <div className="flex items-center justify-between text-[12px] font-medium text-white/85">
          <span className="flex items-center gap-1.5"><Users size={13} /> Contacts</span>
          <Link to="/contacts" aria-label="Open contacts" className="text-white/70 hover:text-white"><ArrowRight size={14} /></Link>
        </div>
        <p className="display tabular mt-1 text-[34px] leading-none">{stats.contacts}</p>
        <p className="mt-1.5 text-[11px] text-white/75">{stats.newThisWeek} new in the last 7 days</p>
        <div className="mt-4 flex h-28 items-end gap-2">
          {months.map((d, i) => {
            const last = i === months.length - 1;
            return (
              <div key={d.key} className="flex h-full flex-1 flex-col items-center gap-1.5" title={`${d.contacts} contacts by end of ${d.m}`}>
                <div className="flex w-full flex-1 items-end justify-center">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max((d.contacts / max) * 100, 6)}%` }}
                    transition={{ delay: 0.4 + i * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    className={`w-full max-w-[22px] rounded-full ${last ? "border border-white/80 bg-white/15" : d.contacts ? "bg-white" : "bg-white/25"}`}
                    style={last ? { backgroundImage: "repeating-linear-gradient(135deg, rgb(255 255 255 / .5) 0 2px, transparent 2px 6px)" } : undefined}
                  />
                </div>
                <span className="text-[10px] text-white/70">{d.m[0]}</span>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* Follow-ups due */}
      <motion.section {...float(1)} className="panel rounded-[24px] p-4">
        <div className="muted flex items-center gap-1.5 text-[12px] font-medium"><BellRing size={13} /> Follow-ups due</div>
        <div className="mt-1 flex items-end justify-between gap-2">
          <p className="display tabular text-[32px] leading-none">{stats.followUps.length}</p>
          <Link to="/pipeline" className="tile flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium">Review <ArrowRight size={11} /></Link>
        </div>
        <p className="faint mt-1.5 text-[11px]">No reply after 5+ days</p>
      </motion.section>

      {/* Reply rate by week */}
      <motion.section {...float(2)} className="panel rounded-[24px] p-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium">Replies</span>
          <span className="tile rounded-full px-2 py-0.5 text-[10px] font-medium">Last 5 weeks</span>
        </div>
        <p className="display tabular mt-1 text-[32px] leading-none">{stats.replied}</p>
        <p className="muted mt-1.5 text-[11px]">
          {thisWeek.sent ? `${thisWeek.v}% of this week's ${thisWeek.sent} emails replied` : "No emails sent this week"}
        </p>
        <div className="-mx-1 mt-3 h-28">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stats.weeks} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="gReply" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3d7cf5" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#3d7cf5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="d" hide />
              <Tooltip
                cursor={{ stroke: "var(--ink-faint)", strokeDasharray: 3 }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="panel rounded-xl px-2.5 py-1.5 text-[11px]">
                      <p className="font-medium">Week to {label}</p>
                      <p className="tabular muted">{payload[0].payload.replied} of {payload[0].payload.sent} replied</p>
                    </div>
                  ) : null}
              />
              <Area type="monotone" dataKey="v" stroke="var(--ink)" strokeWidth={2} fill="url(#gReply)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="faint mt-1 flex justify-between text-[10px]">
          <span>{stats.weeks[0].d}</span><span>{thisWeek.d}</span>
        </div>
      </motion.section>
    </aside>
  );
}
