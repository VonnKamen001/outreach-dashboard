import Skeleton from "../components/Skeleton.jsx";
import { useState } from "react";
import { motion } from "framer-motion";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import { Tile } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { BLOCKS, DAYS, fmtHours } from "../lib/stats.js";
import { Activity } from "./Today.jsx";

const rise = (i) => ({
  initial: { opacity: 0.4, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: Math.min(0.02 * i, 0.06), duration: 0.18, ease: [0.22, 1, 0.36, 1] },
});

export default function Analytics() {
  const { stats, loading } = useOutreach();
  const markedOpened = stats.markedOpened;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">Analytics</h1>
        <p className="muted text-[12px]">{stats.sent ? <><AnimatedNumber value={stats.sent} /> emails to <AnimatedNumber value={stats.contacts} /> people</> : "What's working and what isn't"}</p>
      </header>
      {loading ? <Skeleton className="h-64" /> : !stats.sent ? <Empty /> : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <motion.div {...rise(1)} className="min-w-0">
              <Meter title="Reply rate" value={Math.round(stats.replyRate * 100)} note={`${stats.replied} of ${stats.sent} replied`} fill={stats.replyRate} color="bg-[var(--p-strong-2)]" />
            </motion.div>
            <motion.div {...rise(2)} className="min-w-0">
              <Meter title="Delivered" value={Math.round(stats.delivered * 100)} note={stats.bounced ? `${stats.bounced} bounced` : "No bounces"} fill={stats.delivered} color="bg-accent" />
            </motion.div>
            <motion.div {...rise(3)} className="min-w-0">
              <Meter title="Open rate (manual)" value={markedOpened ? Math.round(markedOpened / stats.contacts * 100) : null} note={markedOpened ? `${markedOpened} contacts marked opened` : "Mark opens in Pipeline"} fill={markedOpened / stats.contacts} color="bg-[var(--p-strong-3)]" />
            </motion.div>
          </div>
          <motion.div {...rise(3)} className="min-w-0"><Funnel steps={stats.funnel} /></motion.div>
          <div className="grid gap-4 lg:grid-cols-2">
            <motion.div {...rise(4)} className="min-w-0"><Heatmap heat={stats.heat} /></motion.div>
            <motion.div {...rise(5)} className="min-w-0"><Speed speed={stats.speed} median={stats.medianResponseHours} share={stats.followUpShare} /></motion.div>
          </div>
          <motion.div {...rise(6)} className="min-w-0"><MonthlyBars months={stats.months} median={stats.medianResponseHours} /></motion.div>
          <div className="grid gap-4 md:grid-cols-2">
            <motion.div {...rise(7)} className="min-w-0"><TemplateDonut templates={stats.templates} total={stats.sent} /></motion.div>
            <motion.div {...rise(8)} className="min-w-0"><TopFirms firms={stats.topFirms} /></motion.div>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <motion.div {...rise(9)} className="min-w-0"><Breakdown title="By firm tier" rows={stats.byTier} unit="contacts" /></motion.div>
            <motion.div {...rise(10)} className="min-w-0"><Breakdown title="Alumni vs. cold" rows={stats.byRelationship} unit="contacts" /></motion.div>
            <motion.div {...rise(11)} className="min-w-0"><Breakdown title="By subject length" rows={stats.subjects.map((x) => ({ ...x, contacts: x.sent }))} unit="emails" /></motion.div>
          </div>
          <motion.div {...rise(12)} className="min-w-0"><Activity /></motion.div>
        </>
      )}
    </div>
  );
}

function Funnel({ steps }) {
  const top = Math.max(1, steps[0].n);
  const colors = ["bg-[var(--ink)]/55 light:bg-[var(--ink)]/25", "bg-[var(--p-strong-2)]", "bg-accent", "bg-[var(--good)]"];
  return (
    <Tile title="Outreach funnel" right={<span className="faint text-[11px]">people</span>} lift={false}>
      <div className="grid gap-3 sm:grid-cols-4">
        {steps.map((st, i) => {
          const prev = i ? steps[i - 1].n : null;
          return (
            <div key={st.label} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px]">{st.label}</span>
                {prev != null && <span className="faint tabular text-[11px]">{prev ? Math.round((st.n / prev) * 100) : 0}% of previous</span>}
              </div>
              <p className="display tabular text-[28px] leading-tight">{st.n}</p>
              <div className="track mt-1 h-2.5 overflow-hidden rounded-full">
                <motion.div initial={{ width: 0 }} animate={{ width: `${(st.n / top) * 100}%` }} transition={{ delay: 0.2 + i * 0.1, duration: 0.7 }}
                  className={`h-full rounded-full ${colors[i]}`} />
              </div>
            </div>
          );
        })}
      </div>
    </Tile>
  );
}

function Heatmap({ heat }) {
  const maxRate = Math.max(1, ...heat.flat().filter((c) => c.sent >= 2).map((c) => c.replied / c.sent * 100));
  const total = heat.flat().reduce((s, c) => s + c.sent, 0);
  return (
    <Tile title="Best time to send" right={<span className="faint text-[11px]">reply rate by send time</span>} lift={false}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-separate border-spacing-1 text-[10px]">
          <thead><tr><th />{BLOCKS.map((b) => <th key={b.label} className="faint font-normal"><span className="block">{b.label}</span><span className="block opacity-70">{b.sub}</span></th>)}</tr></thead>
          <tbody>
            {DAYS.map((d, di) => (
              <tr key={d}>
                <th className="faint pr-1 text-left font-normal">{d}</th>
                {heat[di].map((c, bi) => {
                  const r = c.sent ? Math.round((c.replied / c.sent) * 100) : null;
                  const enough = c.sent >= 2;
                  return (
                    <td key={bi} title={c.sent ? `${c.replied} of ${c.sent} replied` : "No emails"}
                      className="h-8 rounded-lg text-center tabular"
                      style={{ background: enough ? `rgb(61 124 245 / ${0.12 + 0.75 * (r / maxRate)})` : "var(--track)" }}>
                      {c.sent ? <span className={enough ? "" : "faint"}>{r}%</span> : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="faint mt-2 text-[11px]">{total < 50 ? `Based on ${total} emails. This gets reliable around 50; faint cells have fewer than 2 sends.` : "Faint cells have fewer than 2 sends."}</p>
    </Tile>
  );
}

function Speed({ speed, median, share }) {
  const max = Math.max(1, ...speed.map((s) => s.n));
  return (
    <Tile title="How fast people reply" right={<span className="faint text-[11px]">typical {fmtHours(median)}</span>} lift={false}>
      <ul className="flex flex-col gap-2.5">
        {speed.map((s, i) => (
          <li key={s.label} className="grid grid-cols-[72px_1fr_28px] items-center gap-3 text-[12px]">
            <span className="faint">{s.label}</span>
            <span className="track h-2.5 overflow-hidden rounded-full">
              <motion.span initial={{ width: 0 }} animate={{ width: `${(s.n / max) * 100}%` }} transition={{ delay: 0.2 + i * 0.06, duration: 0.6 }} className="block h-full rounded-full bg-[var(--p-strong-2)]" />
            </span>
            <span className="tabular text-right">{s.n}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-xl border border-[var(--edge)] px-3 py-2 text-[12px]">
        <b className="font-medium tabular">{share}%</b> of the people who replied did so after a follow-up. {share >= 25 ? "Following up is paying off." : "Most replies come to the first email."}
      </p>
    </Tile>
  );
}

function Breakdown({ title, rows, unit }) {
  const shown = rows.filter((r) => r.contacts > 0).slice(0, 6);
  return (
    <Tile title={title} right={<span className="faint text-[11px]">reply rate</span>} lift={false}>
      {shown.length ? (
        <ul className="flex flex-col gap-2.5">
          {shown.map((r) => (
            <li key={r.name}>
              <div className="mb-1 flex justify-between gap-2 text-[12px]"><span className="truncate">{r.name}</span><span className="tabular shrink-0"><span className="faint">{r.contacts} {unit} · </span>{r.replyRate}%</span></div>
              <div className="track h-1.5 overflow-hidden rounded-full"><div className="h-full rounded-full bg-accent" style={{ width: `${r.replyRate}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="faint text-[12px]">Not enough data yet.</p>}
      {title === "Alumni vs. cold" && <p className="faint mt-3 text-[11px]">Set “How you know them” on a contact to sharpen this.</p>}
    </Tile>
  );
}

/* ─────────────────────────── pieces ─────────────────────────── */

function Meter({ title, value, note, fill, color, bars = 64 }) {
  const lit = Math.round(fill * bars);
  return (
    <Tile title={title}>
      <div className="flex items-end justify-between gap-3">
        <span className="display tabular text-[30px] leading-none">{value == null ? "—" : <AnimatedNumber value={value} suffix="%" />}</span>
        <span className="muted text-[11px]">{note}</span>
      </div>
      <div className="chart-meter-in mt-4 flex h-7 items-stretch gap-[3px]" role="img" aria-label={`${title}: ${value == null ? "unavailable" : `${value}%`}`}>
        {Array.from({ length: bars }, (_, i) => (
          <span key={i}
            className={`flex-1 rounded-full ${i < lit ? color : "track"}`} />
        ))}
      </div>
    </Tile>
  );
}

const FIRM_COLORS = ["var(--p-strong-2)", "#3d7cf5", "#93b4fb"];

function TopFirms({ firms }) {
  return (
    <Tile title="Top firms" right={<span className="faint text-[11px]">contacts</span>}>
      <div className="flex gap-4">
        <div className="flex w-7 flex-col gap-1.5 pt-0.5">
          {firms.map((f, i) => (
            <span key={f.firm} className={`h-5 rounded-md ${f.other ? "hatch track" : ""}`} style={f.other ? undefined : { background: FIRM_COLORS[i] }} />
          ))}
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
          {firms.map((f) => (
            <li key={f.firm} className="grid h-5 grid-cols-[1fr_auto_auto] items-center gap-3 text-[12px]">
              <span className="truncate">{f.firm}</span>
              <span className="faint tabular text-[11px]">{f.replyRate}% reply</span>
              <span className="tabular w-8 text-right font-medium">{f.contacts}</span>
            </li>
          ))}
        </ul>
      </div>
    </Tile>
  );
}

const TPL_COLORS = ["#3d7cf5", "var(--p-strong-2)", "#93b4fb", "#c4a1ff", "var(--ink-soft)"];

function TemplateDonut({ templates, total }) {
  const shown = templates.slice(0, 4);
  if (templates.length > 4) {
    const rest = templates.slice(4);
    const sent = rest.reduce((s, t) => s + t.sent, 0);
    shown.push({ name: `Other (${rest.length})`, sent, share: Math.round((sent / total) * 100), replyRate: Math.round((rest.reduce((s, t) => s + t.replied, 0) / sent) * 100) });
  }
  const r = 34, c = 2 * Math.PI * r, gap = shown.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <Tile title="Sent by template" right={<span className="faint text-[11px]">reply rate</span>}>
      <div className="flex items-center gap-4">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
            <circle cx="44" cy="44" r={r} fill="none" stroke="var(--track)" strokeWidth="9" />
            {shown.map((t, i) => {
              const len = Math.max((t.sent / total) * c - gap, 1);
              const seg = (
                <motion.circle key={t.name} cx="44" cy="44" r={r} fill="none" stroke={TPL_COLORS[i]} strokeWidth="9" strokeLinecap={gap ? "round" : "butt"}
                  strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.1 }} />
              );
              offset += len + gap;
              return seg;
            })}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div><p className="display tabular text-[22px] leading-none">{total}</p><p className="faint text-[10px]">emails</p></div>
          </div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-2">
          {shown.map((t, i) => (
            <li key={t.name} className="flex items-center gap-2 text-[12px]">
              <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: TPL_COLORS[i] }} />
              <span className="min-w-0 flex-1 truncate">{t.name}</span>
              <span className="faint tabular text-[11px]">{t.sent}</span>
              <span className="tabular w-9 text-right text-[11px] font-medium">{t.replyRate}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Tile>
  );
}

function MonthlyBars({ months, median }) {
  const lastWithData = Math.max(0, months.map((m) => m.sent > 0).lastIndexOf(true));
  const [hover, setHover] = useState(lastWithData);
  const max = Math.max(1, ...months.map((m) => m.sent));
  const h = months[hover];
  return (
    <Tile
      title={<span>Emails by month<span className="faint ml-3 text-[11px] font-normal">Typical reply time {fmtHours(median)}</span></span>}
      right={<span className="faint text-[11px]">last 6 months</span>}
      lift={false}
    >
      <div className="relative mt-2 flex h-48 items-end gap-2 sm:gap-4" onMouseLeave={() => setHover(lastWithData)}>
        {months.map((m, i) => {
          const active = i === hover;
          const height = m.sent ? Math.max((m.sent / max) * 100, 10) : 4;
          return (
            <button key={m.key} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}
              aria-label={`${m.m}: ${m.sent} sent, ${m.replied} replied`}
              className="relative flex h-full flex-1 flex-col items-center justify-end gap-2">
              {active && (
                <span className="panel absolute z-10 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left text-[11px] leading-snug" style={{ bottom: `calc(${Math.min(height, 70)}% + 26px)` }}>
                  <span className="tabular block font-medium">{h.sent} sent</span>
                  <span className="faint tabular block">{h.replied} replied</span>
                </span>
              )}
              <div className="flex w-full flex-1 items-end justify-center">
                <motion.div initial={{ height: 0 }} animate={{ height: `${height}%` }}
                  transition={{ delay: 0.2 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full max-w-[44px] rounded-full transition-colors ${active ? "bg-accent" : m.sent ? "bg-[var(--ink)]/55 light:bg-[var(--ink)]/20" : "track"}`} />
              </div>
              <span className={`text-[10px] ${active ? "font-medium" : "faint"}`}>{m.m}</span>
            </button>
          );
        })}
      </div>
    </Tile>
  );
}
