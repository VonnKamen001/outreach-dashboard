// Leaderboard: how your outreach stacks up against friends. Only counts and top firms are shown.
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Building2, Crown, Flame, Phone, Trophy, Users } from "lucide-react";
import { Avatar } from "../components/Card.jsx";
import { DEMO } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";
import { BOARDS, POINTS, demoFriends, myRow, rank } from "../lib/leaderboard.js";

const rise = (i) => ({
  initial: { opacity: 0.4, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.05 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] },
});

export default function Leaderboard() {
  const data = useOutreach();
  const [board, setBoard] = useState("score");
  const me = useMemo(() => myRow(data), [data.emails, data.contacts, data.firmList, data.stats, data.settings]);
  const rows = useMemo(() => rank([me, ...(DEMO ? demoFriends() : [])], board), [me, board]);
  const mine = rows.find((r) => r.me);
  const b = BOARDS.find((x) => x.id === board);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Leaderboard</h1>
          <p className="muted text-[12px]">{DEMO ? "You and your friends this season" : "Your season so far"} · only counts and top firms are shown, never who you emailed</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Rank by">
          {BOARDS.map((x) => (
            <button key={x.id} role="tab" aria-selected={board === x.id} onClick={() => setBoard(x.id)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${board === x.id ? "bg-[var(--p-deep)] text-white" : "tile hover:bg-[var(--tile-hover)]"}`}>
              {x.label}
            </button>
          ))}
        </div>
      </header>

      <motion.div {...rise(1)}><YouCard me={mine} rows={rows} board={b} /></motion.div>

      {rows.length > 1 && (
        <motion.div {...rise(2)} className="hidden gap-3 sm:grid sm:grid-cols-3">
          {[1, 0, 2].map((i) => rows[i] && <Podium key={rows[i].id} r={rows[i]} />)}
        </motion.div>
      )}

      <motion.section {...rise(3)} className="tile overflow-hidden rounded-[20px]">
        <div className="hidden grid-cols-[3rem_minmax(0,1.6fr)_minmax(0,1.3fr)_repeat(4,minmax(0,0.8fr))_minmax(0,1fr)] gap-3 border-b border-[var(--edge)] px-4 py-2.5 text-[11px] faint md:grid">
          <span>#</span><span>Name</span><span>Top firm</span><span>Connections</span><span>Calls</span><span>Reply rate</span><span>Streak</span><span className="text-right">{b.label}</span>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.id} className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--edge)] px-4 py-3 text-[13px] last:border-0 md:grid-cols-[3rem_minmax(0,1.6fr)_minmax(0,1.3fr)_repeat(4,minmax(0,0.8fr))_minmax(0,1fr)] ${r.me ? "bg-[color-mix(in_srgb,var(--p-strong)_9%,transparent)]" : ""}`}>
              <span className={`tabular text-[13px] font-semibold ${r.place <= 3 ? "" : "faint"}`}>{r.place}</span>
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar name={r.name} size={28} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.name}{r.me && <span className="ml-1.5 rounded-full bg-[var(--p-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-white">You</span>}</span>
                  <span className="faint block truncate text-[11px] md:hidden">{r.connections} connections · {r.calls} calls{r.topFirm ? ` · ${r.topFirm.name}` : ""}</span>
                </span>
              </span>
              <span className="muted hidden truncate md:block">{r.topFirm ? <>{r.topFirm.name} <span className="faint">· {r.topFirm.n}</span></> : "—"}</span>
              <span className="tabular hidden md:block">{r.connections}</span>
              <span className="tabular hidden md:block">{r.calls}</span>
              <span className="tabular hidden md:block">{Math.round(r.replyRate * 100)}%</span>
              <span className="tabular hidden md:flex items-center gap-1">{r.streak ? <><Flame size={13} className="text-[var(--p-strong)]" />{r.streak}d</> : <span className="faint">—</span>}</span>
              <span className="tabular text-right font-semibold">{r.shown}</span>
            </li>
          ))}
        </ul>
      </motion.section>

      <div className="grid gap-4 md:grid-cols-2">
        <motion.section {...rise(4)} className="tile rounded-[20px] p-4">
          <h2 className="text-[13px] font-medium">How points work</h2>
          <p className="faint mt-1 text-[11px]">Replies and calls are worth far more than sending, so quality beats volume.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            {[["Email sent", POINTS.sent], ["Reply (connection)", POINTS.connection], ["Call booked", POINTS.call], ["Referral or interview", POINTS.referral]].map(([k, v]) => (
              <li key={k} className="tile flex items-center justify-between rounded-xl px-3 py-2"><span className="muted">{k}</span><span className="tabular font-semibold">+{v}</span></li>
            ))}
          </ul>
        </motion.section>
        <motion.section {...rise(5)} className="tile rounded-[20px] p-4">
          <h2 className="text-[13px] font-medium">{DEMO ? "What friends see" : "Friends"}</h2>
          <p className="faint mt-1 text-[12px] leading-relaxed">
            {DEMO
              ? "Your name, your counts (emails, connections, calls, referrals, reply rate, streak) and the firm where you have the most connections. Never the names or emails of the people you reached out to."
              : "Comparing with friends isn't turned on yet. When it is, they'll see your counts and your top firm only, never who you emailed."}
          </p>
        </motion.section>
      </div>
    </div>
  );
}

const behind = (id, gap) => ({
  score: `${gap.toLocaleString()} points`,
  connections: `${gap} ${gap === 1 ? "connection" : "connections"}`,
  calls: `${gap} ${gap === 1 ? "call" : "calls"}`,
  replyRate: `${Math.max(1, Math.round(gap * 100))}% reply rate`,
  thisWeek: `${gap} ${gap === 1 ? "email" : "emails"} this week`,
})[id];

function YouCard({ me, rows, board }) {
  const above = rows[me.place - 2];
  const gap = above ? board.value(above) - board.value(me) : 0;
  const stats = [
    { icon: Users, label: "Connections", v: me.connections },
    { icon: Phone, label: "Calls", v: me.calls },
    { icon: Trophy, label: "Referrals", v: me.referrals },
    { icon: Flame, label: "Day streak", v: me.streak },
  ];
  return (
    <section className="widget-blue relative overflow-hidden rounded-[22px] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/12 text-center">
            <span><span className="block text-[10px] uppercase tracking-[0.14em] text-white/60">Rank</span><span className="tabular block text-[26px] font-semibold leading-none">#{me.place}</span></span>
          </span>
          <div>
            <p className="text-[12px] text-white/65">{rows.length > 1 ? `of ${rows.length} · ranked by ${board.label.toLowerCase()}` : `ranked by ${board.label.toLowerCase()}`}</p>
            <p className="tabular text-[30px] font-semibold leading-tight">{me.score.toLocaleString()} <span className="text-[14px] font-normal text-white/65">points</span></p>
            <p className="text-[12px] text-white/75">
              {me.place === 1 ? (rows.length > 1 ? "You're in first. Keep it up." : "Invite friends to see who's ahead.")
                : gap <= 0 ? `Tied with ${above.name}. One more reply puts you ahead.` : `${behind(board.id, gap)} behind ${above.name} for #${me.place - 1}`}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map(({ icon: Icon, label, v }) => (
            <span key={label} className="rounded-xl bg-white/10 px-3 py-2">
              <span className="flex items-center gap-1.5 text-[10px] text-white/60"><Icon size={11} />{label}</span>
              <span className="tabular block text-[18px] font-semibold">{v}</span>
            </span>
          ))}
        </div>
      </div>
      {me.topFirm && (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-[12px] text-white/80">
          <Building2 size={13} /> Best firm connection: <b className="text-white">{me.topFirm.name}</b>
          <span className="text-white/60">· {me.topFirm.n} {me.topFirm.replied ? (me.topFirm.n === 1 ? "connection" : "connections") : (me.topFirm.n === 1 ? "person emailed" : "people emailed")}</span>
        </p>
      )}
    </section>
  );
}

function Podium({ r }) {
  const first = r.place === 1;
  return (
    <section className={`tile flex flex-col items-center gap-2 rounded-[20px] p-4 text-center ${first ? "sm:-translate-y-2 ring-2 ring-[var(--p-strong)]" : ""} ${r.me ? "bg-[color-mix(in_srgb,var(--p-strong)_9%,var(--tile))]" : ""}`}>
      <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--p-strong)]">{first && <Crown size={13} />}#{r.place}</span>
      <Avatar name={r.name} size={first ? 48 : 40} />
      <p className="text-[13px] font-medium">{r.name}{r.me && " (you)"}</p>
      <p className="tabular text-[18px] font-semibold leading-none">{r.shown}</p>
      <p className="faint text-[11px]">{r.connections} connections · {r.calls} calls{r.topFirm ? ` · ${r.topFirm.name}` : ""}</p>
    </section>
  );
}
