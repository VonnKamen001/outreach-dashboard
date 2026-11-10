// Sports betting: live lines (spread, total, moneyline) from ESPN's scoreboard, and a tracker for your own picks.
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Card, HobbyHeader, LineArea, Problem, Skeleton, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { oddsFeed, useLive } from "../../lib/live.js";

const BOARDS = [["nfl", "NFL"], ["nba", "NBA"], ["nhl", "NHL"], ["mlb", "MLB"], ["cfb", "College football"], ["cbb", "College basketball"], ["mls", "MLS"], ["wnba", "WNBA"]];
const input = "tile min-w-0 rounded-xl px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-[var(--p-strong)]";

const am = (v) => (v == null ? "—" : v > 0 ? `+${v}` : `${v}`);
// Chance the book's price implies (before its cut).
export const implied = (odds) => (odds == null ? null : odds > 0 ? 100 / (odds + 100) : -odds / (-odds + 100));
// Profit on a winning bet.
export const winOf = (stake, odds) => (odds > 0 ? (stake * odds) / 100 : (stake * 100) / -odds);
const money = (v) => `${v < 0 ? "−" : ""}$${Math.abs(v).toFixed(2)}`;
const when = (iso) => new Date(iso).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });

export default function Betting() {
  const [saved, save, error] = useHobbyData("betting", { league: "nfl", bets: [] });
  const [tab, setTab] = useState("lines");
  if (!saved) return <Skeleton h={420} />;
  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title="Sports betting" subtitle="Lines from ESPN's odds partner · your picks, tracked">
        <div className="tile flex rounded-full p-1" role="tablist">
          {[["lines", "Lines"], ["tracker", `My bets · ${(saved.bets || []).length}`]].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${tab === id ? "bg-[var(--p-deep)] text-white" : "muted"}`}>{label}</button>
          ))}
        </div>
      </HobbyHeader>
      {error && <Problem>{error}</Problem>}
      {tab === "lines" ? <Lines league={saved.league} setLeague={(l) => save({ league: l })} onPick={(bet) => { save({ bets: [bet, ...(saved.bets || [])].slice(0, 500) }); setTab("tracker"); }} />
        : <Tracker bets={saved.bets || []} save={(bets) => save({ bets })} />}
      <p className="faint text-[11px] leading-relaxed">For following lines and tracking your own picks, not placing bets. Sports betting is legal only in some states and usually only at 21+; check the rules where you are. If betting stops being fun, call or text 1-800-GAMBLER.</p>
    </div>
  );
}

function Lines({ league, setLeague, onPick }) {
  const live = useLive({ o: oddsFeed(league) });
  const games = live.data?.o?.games || [];
  const upcoming = games.filter((g) => g.state !== "post");
  const withLines = upcoming.filter((g) => g.line);
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {BOARDS.map(([id, name]) => <button key={id} onClick={() => setLeague(id)} className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${league === id ? "bg-[var(--p-deep)] text-white" : "tile"}`}>{name}</button>)}
        <button onClick={live.refresh} className="faint ml-auto text-[12px] hover:text-[var(--ink)]">{live.loading ? "Loading…" : "Refresh"}</button>
      </div>
      {live.error && <Problem>{live.error}</Problem>}
      {live.loading && !live.data ? <Skeleton h={300} /> : !upcoming.length ? (
        <div className="tile faint grid h-40 place-items-center rounded-[22px] text-[13px]">No upcoming games in the next few days.</div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {upcoming.map((g) => <GameLine key={g.id} g={g} onPick={onPick} league={league} />)}
        </div>
      )}
      {upcoming.length > 0 && withLines.length < upcoming.length && <p className="faint text-[11px]">Games without a line yet show “No line”. Lines usually post a few days before.</p>}
    </>
  );
}

function GameLine({ g, onPick, league }) {
  const l = g.line;
  const pick = (label, odds) => onPick({ id: Math.random().toString(36).slice(2, 10), date: new Date().toISOString().slice(0, 10), game: `${g.away.abbr || g.away.short} @ ${g.home.abbr || g.home.short}`, league, pick: label, odds: odds ?? -110, stake: 10, result: "pending", gameDate: g.date });
  const Row = ({ t }) => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <span className="flex min-w-0 items-center gap-2">
        {t.logo ? <img src={t.logo} alt="" className="h-7 w-7 object-contain" loading="lazy" /> : <span className="h-7 w-7 rounded-full bg-[var(--p-deep)]" />}
        <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{t.name}</span><span className="faint text-[11px]">{t.record || ""}{t.favorite ? " · favorite" : ""}</span></span>
      </span>
      <button disabled={t.ml == null} onClick={() => pick(`${t.short || t.abbr} moneyline`, t.ml)} title={t.ml != null ? `${Math.round(implied(t.ml) * 100)}% implied chance` : ""}
        className="tile tabular min-w-[70px] rounded-xl px-2.5 py-1.5 text-center text-[13px] font-semibold hover:bg-[var(--tile-hover)] disabled:opacity-40">
        {am(t.ml)}{t.ml != null && <span className="faint block text-[10px] font-normal">{Math.round(implied(t.ml) * 100)}%</span>}
      </button>
    </div>
  );
  return (
    <section className="tile flex flex-col gap-2.5 rounded-[20px] p-4">
      <div className="faint flex items-center justify-between text-[11px]"><span>{g.state === "in" ? `Live · ${g.detail}` : when(g.date)}</span><span>{l?.provider || ""}</span></div>
      <Row t={g.away} />
      <Row t={g.home} />
      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--edge)] pt-2.5 text-[12px]">
        {l ? (
          <>
            {[g.away, g.home].filter((t) => t.spread != null).map((t) => (
              <button key={t.abbr} onClick={() => pick(`${t.short || t.abbr} ${t.spread > 0 ? "+" : ""}${t.spread}`, t.spreadOdds)} className="tile rounded-full px-3 py-1 font-medium hover:bg-[var(--tile-hover)]">
                {t.abbr} {t.spread > 0 ? "+" : ""}{t.spread}{t.spreadOdds != null && <span className="faint tabular"> {am(t.spreadOdds)}</span>}
              </button>
            ))}
            {g.away.spread == null && l.details && <span className="tile rounded-full px-3 py-1 font-medium">{l.details}</span>}
            {l.total != null && <>
              <button onClick={() => pick(`Over ${l.total}`, l.overOdds)} className="tile rounded-full px-3 py-1 font-medium hover:bg-[var(--tile-hover)]">O {l.total}{l.overOdds != null && <span className="faint tabular"> {am(l.overOdds)}</span>}</button>
              <button onClick={() => pick(`Under ${l.total}`, l.underOdds)} className="tile rounded-full px-3 py-1 font-medium hover:bg-[var(--tile-hover)]">U {l.total}{l.underOdds != null && <span className="faint tabular"> {am(l.underOdds)}</span>}</button>
            </>}
            <span className="faint ml-auto text-[11px]">Tap a price to track it</span>
          </>
        ) : <span className="faint">No line yet</span>}
      </div>
    </section>
  );
}

function Tracker({ bets, save }) {
  const [f, setF] = useState({ pick: "", odds: "-110", stake: "10" });
  const s = useMemo(() => {
    const settled = bets.filter((b) => b.result !== "pending");
    const profitOf = (b) => (b.result === "won" ? winOf(b.stake, b.odds) : b.result === "lost" ? -b.stake : 0);
    const staked = settled.reduce((a, b) => a + b.stake, 0);
    const profit = settled.reduce((a, b) => a + profitOf(b), 0);
    const w = settled.filter((b) => b.result === "won").length, l = settled.filter((b) => b.result === "lost").length, p = settled.filter((b) => b.result === "push").length;
    let run = 0;
    const curve = [...settled].reverse().map((b) => (run += profitOf(b)));
    return { profit, staked, roi: staked ? profit / staked : 0, w, l, p, pending: bets.length - settled.length, curve: [0, ...curve], profitOf };
  }, [bets]);
  const add = (e) => {
    e.preventDefault();
    const odds = Number(f.odds), stake = Number(f.stake);
    if (!f.pick.trim() || !odds || Math.abs(odds) < 100 || !(stake > 0)) return;
    save([{ id: Math.random().toString(36).slice(2, 10), date: new Date().toISOString().slice(0, 10), game: "", pick: f.pick.trim().slice(0, 80), odds, stake, result: "pending" }, ...bets].slice(0, 500));
    setF({ pick: "", odds: "-110", stake: f.stake });
  };
  const set = (id, patch) => save(bets.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  return (
    <>
      <section className="widget-blue grid gap-4 rounded-[24px] p-5 sm:grid-cols-[1.2fr_1fr] sm:p-6">
        <div>
          <p className="text-[12px] text-white/70">Profit / loss</p>
          <p className={`tabular text-[48px] font-semibold leading-none ${s.profit < 0 ? "text-[#ffb4b4]" : ""}`}>{money(s.profit)}</p>
          <p className="mt-2 text-[12px] text-white/70">{s.w}–{s.l}{s.p ? `–${s.p}` : ""} record · {(s.roi * 100).toFixed(1)}% ROI on {money(s.staked)} staked · {s.pending} pending</p>
        </div>
        <div className="rounded-2xl bg-white/10 p-3 text-white">{s.curve.length > 2 ? <LineArea points={s.curve} height={110} /> : <p className="grid h-[110px] place-items-center text-[12px] text-white/60">Settle a few bets to see your curve</p>}</div>
      </section>

      <Card title="Track a pick" note="American odds, like -110 or +150">
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_110px_auto]">
          <input value={f.pick} onChange={(e) => setF({ ...f, pick: e.target.value })} placeholder="Pick (e.g. Chargers +3.5)" className={input} aria-label="Pick" maxLength={80} />
          <input value={f.odds} onChange={(e) => setF({ ...f, odds: e.target.value.replace(/[^\d+-]/g, "") })} placeholder="Odds" className={input} aria-label="Odds" />
          <input value={f.stake} inputMode="decimal" onChange={(e) => setF({ ...f, stake: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Stake $" className={input} aria-label="Stake" />
          <button className="inline-flex items-center justify-center gap-1 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white"><Plus size={13} /> Add</button>
        </form>
        {Number(f.odds) && Math.abs(Number(f.odds)) >= 100 && Number(f.stake) > 0 ? <p className="faint mt-2 text-[11px]">Wins {money(winOf(Number(f.stake), Number(f.odds)))} · implied chance {Math.round(implied(Number(f.odds)) * 100)}%</p> : null}
      </Card>

      <Card title="My bets" note={bets.length ? "Mark each one when the game ends" : "Nothing tracked yet. Tap a price on the Lines tab or add one above."}>
        <ul className="flex flex-col">
          {bets.slice(0, 60).map((b) => (
            <li key={b.id} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--edge)] py-2.5 text-[12px] last:border-0 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
              <span className="min-w-0"><span className="block truncate font-medium">{b.pick} <span className="faint tabular">{am(b.odds)}</span></span><span className="faint block truncate">{b.game ? `${b.game} · ` : ""}{money(b.stake)} to win {money(winOf(b.stake, b.odds))}</span></span>
              <span className="flex gap-1">
                {["won", "lost", "push"].map((r) => (
                  <button key={r} onClick={() => set(b.id, { result: b.result === r ? "pending" : r })}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ${b.result === r ? (r === "won" ? "bg-emerald-500 text-white" : r === "lost" ? "bg-red-500 text-white" : "bg-[var(--p-deep)] text-white") : "tile"}`}>{r}</button>
                ))}
              </span>
              <span className="hidden items-center gap-2 sm:flex">
                <span className={`tabular w-16 text-right font-semibold ${s.profitOf(b) < 0 ? "text-red-600" : ""}`}>{b.result === "pending" ? "—" : money(s.profitOf(b))}</span>
                <button onClick={() => save(bets.filter((x) => x.id !== b.id))} aria-label="Delete bet" className="faint opacity-0 transition group-hover:opacity-100 focus:opacity-100"><Trash2 size={13} /></button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Win rate" value={s.w + s.l ? Math.round((s.w / (s.w + s.l)) * 100) : null} unit="%" />
        <Stat label="Bets tracked" value={bets.length} />
        <Stat label="Biggest win" value={(() => { const x = bets.filter((b) => b.result === "won").map((b) => winOf(b.stake, b.odds)); return x.length ? money(Math.max(...x)) : null; })()} />
        <Stat label="Pending" value={s.pending} sub={s.pending ? `${money(bets.filter((b) => b.result === "pending").reduce((a, b) => a + b.stake, 0))} at risk` : ""} />
      </div>
    </>
  );
}
