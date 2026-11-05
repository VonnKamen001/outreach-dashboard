import { useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { Tile } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { fmtHours, timeAgo } from "../lib/stats.js";

const rise = (i) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.05 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] },
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const { stats, meta, gmail, loading, error, reload } = useOutreach();
  const [syncing, setSyncing] = useState(false);

  const sync = async () => {
    setSyncing(true);
    try { await api.syncReplies(); await reload(); } finally { setSyncing(false); }
  };

  return (
    <div className="flex flex-col gap-4">
      <motion.header {...rise(0)} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">{greeting()}, Vonn</h1>
          <p className="muted text-[12px]">
            {stats.sent ? `${stats.sent} emails to ${stats.contacts} people` : "Your outreach at a glance"}
          </p>
        </div>
        {gmail?.connected && (
          <button onClick={sync} disabled={syncing} className="tile flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3 text-left text-[11px] leading-tight">
            <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
            <span><span className="block font-medium">{syncing ? "Checking…" : "Check replies"}</span><span className="faint">last {timeAgo(meta?.lastSync)}</span></span>
          </button>
        )}
      </motion.header>

      {error && <p role="alert" className="tile rounded-[16px] p-3 text-[12px] text-[var(--warn)]">Couldn't load your data: {error}</p>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="tile h-36 animate-pulse rounded-[20px]" />)}</div>
      ) : !stats.sent ? (
        <Empty />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <motion.div {...rise(1)} className="min-w-0">
              <Meter title="Reply rate" value={`${Math.round(stats.replyRate * 100)}%`}
                note={`${stats.replied} of ${stats.sent} replied`} fill={stats.replyRate} color="bg-[#7dd3c0]" />
            </motion.div>
            <motion.div {...rise(2)} className="min-w-0">
              <Meter title="Delivered" value={`${Math.round(stats.delivered * 100)}%`}
                note={stats.bounced ? `${stats.bounced} bounced` : "No bounces"} fill={stats.delivered} color="bg-accent" />
            </motion.div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <motion.div {...rise(3)} className="min-w-0"><TopFirms firms={stats.topFirms} /></motion.div>
            <motion.div {...rise(4)} className="min-w-0"><TemplateDonut templates={stats.templates} total={stats.sent} /></motion.div>
          </div>

          <motion.div {...rise(5)} className="min-w-0">
            <MonthlyBars months={stats.months} median={stats.medianResponseHours} />
          </motion.div>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── pieces ─────────────────────────── */

function Meter({ title, value, note, fill, color, bars = 64 }) {
  const lit = Math.round(fill * bars);
  return (
    <Tile title={title}>
      <div className="flex items-end justify-between gap-3">
        <span className="display tabular text-[30px] leading-none">{value}</span>
        <span className="muted text-[11px]">{note}</span>
      </div>
      <div className="mt-4 flex h-7 items-stretch gap-[3px]" role="img" aria-label={`${title} ${value}`}>
        {Array.from({ length: bars }, (_, i) => (
          <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.008, duration: 0.3 }}
            className={`flex-1 rounded-full ${i < lit ? color : "track"}`} />
        ))}
      </div>
    </Tile>
  );
}

const FIRM_COLORS = ["#7dd3c0", "#3d7cf5", "#93b4fb"];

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

const TPL_COLORS = ["#3d7cf5", "#7dd3c0", "#93b4fb", "#c4a1ff", "var(--ink-soft)"];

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
