// Sports teams: latest result and next games for teams you follow (ESPN public scoreboard data via /api/feeds).
import { useEffect, useMemo, useState } from "react";
import { Plus, Tv, X } from "lucide-react";
import { Card, HobbyHeader, Problem, Skeleton } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { LEAGUE_NAME, PRO } from "../../lib/leagues.js";
import { feeds, getLive, useLive } from "../../lib/live.js";

const LEAGUES = [...PRO, ["cfb", "College football"], ["cbb", "College basketball"]];
const when = (iso) => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function Sports() {
  const [saved, save, error] = useHobbyData("sports", { teams: [] });
  const teams = saved?.teams || [];
  const [adding, setAdding] = useState(false);

  if (!saved) return <Skeleton h={360} />;
  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title="Sports teams" subtitle="Latest results and what's next">
        <button onClick={() => setAdding((a) => !a)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white"><Plus size={14} /> Add a team</button>
      </HobbyHeader>
      {error && <Problem>{error}</Problem>}
      {adding && <AddTeam have={teams} onAdd={(t) => { save({ teams: [...teams, t].slice(0, 12) }); setAdding(false); }} onClose={() => setAdding(false)} />}
      {!teams.length && !adding ? (
        <div className="tile faint grid h-48 place-items-center rounded-[22px] text-center text-[13px]">Add the teams you follow to see scores and upcoming games.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((t) => <TeamCard key={`${t.league}-${t.id}`} t={t} onRemove={() => save({ teams: teams.filter((x) => !(x.league === t.league && x.id === t.id)) })} />)}
        </div>
      )}
      <p className="faint text-[11px]">Scores and schedules come from ESPN's public data and can lag a few minutes. Times are shown in your time zone.</p>
    </div>
  );
}

export function AddTeam({ have, onAdd, onClose, leagues = LEAGUES, title = "Add a team" }) {
  const [league, setLeague] = useState(leagues[0][0]);
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { setList(null); setErr(""); getLive(feeds.teams(league)).then((r) => setList(r.teams)).catch((e) => setErr(e.message)); }, [league]);
  const shown = (list || []).filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()) || t.abbr?.toLowerCase() === q.toLowerCase());
  return (
    <Card title={title} right={<button onClick={onClose} aria-label="Close" className="faint"><X size={16} /></button>}>
      <div className="flex flex-wrap gap-1.5">
        {leagues.map(([id, name]) => <button key={id} onClick={() => { setLeague(id); setQ(""); }} className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${league === id ? "bg-[var(--p-deep)] text-white" : "tile"}`}>{name}</button>)}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" className="tile mt-3 w-full rounded-xl px-3 py-2 text-[13px] outline-none" />
      {err && <p className="mt-2 text-[12px] text-red-600">{err}</p>}
      <ul className="mt-3 grid max-h-[300px] gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        {list === null && !err ? <li className="faint text-[12px]">Loading teams…</li> : shown.map((t) => {
          const on = have.some((x) => x.league === league && (x.id === t.id || x.id === String(t.espnId)));
          return (
            <li key={t.id}><button disabled={on} onClick={() => onAdd({ league, id: String(t.espnId || t.id), name: t.name })} className="tile flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] hover:bg-[var(--tile-hover)] disabled:opacity-40">
              {t.logo ? <img src={t.logo} alt="" className="h-6 w-6 object-contain" loading="lazy" /> : <span className="h-6 w-6" />}<span className="truncate font-medium">{t.name}</span>{on && <span className="faint ml-auto">added</span>}
            </button></li>
          );
        })}
      </ul>
    </Card>
  );
}

export function TeamCard({ t, onRemove }) {
  const live = useLive({ s: feeds.schedule(t.league, t.id) });
  const data = live.data?.s;
  const { last, next } = useMemo(() => {
    const g = data?.games || [];
    const done = g.filter((x) => x.done), up = g.filter((x) => !x.done && x.state !== "post");
    return { last: done[done.length - 1], next: up.slice(0, 3) };
  }, [data]);
  const me = (g) => g.teams.find((x) => x.id === data?.team?.id) || g.teams.find((x) => x.abbr === data?.team?.abbr);
  const them = (g) => g.teams.find((x) => x !== me(g));
  const league = LEAGUE_NAME[t.league] || t.league.toUpperCase();

  return (
    <section className="tile flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex items-center gap-3">
        {data?.team?.logo ? <img src={data.team.logo} alt="" className="h-11 w-11 object-contain" /> : <span className="h-11 w-11 rounded-full bg-[var(--p-deep)]" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{data?.team?.name || t.name}</p>
          <p className="faint truncate text-[11px]">{league}{data?.team?.record ? ` · ${data.team.record}` : ""}{data?.team?.standing ? ` · ${data.team.standing}` : ""}</p>
        </div>
        <button onClick={onRemove} className="faint text-[11px] hover:text-[var(--ink)]">Remove</button>
      </div>
      {live.error && <p className="text-[12px] text-red-600">{live.error}</p>}
      {live.loading && !data ? <div className="h-24 animate-pulse rounded-xl bg-[var(--tile-hover)]" /> : (
        <>
          {last && me(last) && (
            <div className="widget-blue rounded-2xl p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-white/60">Last game · {new Date(last.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
              <p className="mt-1 flex items-center gap-2 text-[15px] font-semibold">
                <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${me(last).winner ? "bg-emerald-400/25 text-emerald-100" : me(last).winner === false ? "bg-red-400/25 text-red-100" : "bg-white/15"}`}>{me(last).winner ? "W" : me(last).winner === false ? "L" : "—"}</span>
                <span className="tabular">{me(last).score ?? "–"}–{them(last)?.score ?? "–"}</span>
                <span className="truncate text-[13px] font-normal text-white/75">{me(last).home ? "vs" : "at"} {them(last)?.name}</span>
              </p>
            </div>
          )}
          <ul className="flex flex-col gap-1.5">
            {next.length ? next.map((g) => (
              <li key={g.id} className="flex items-center gap-2.5 text-[12px]">
                {them(g)?.logo ? <img src={them(g).logo} alt="" className="h-6 w-6 object-contain" loading="lazy" /> : <span className="h-6 w-6" />}
                <span className="min-w-0 flex-1 truncate"><b className="font-medium">{me(g)?.home ? "vs" : "at"} {them(g)?.name}</b></span>
                <span className="faint tabular whitespace-nowrap">{when(g.date)}</span>
                {g.tv && <span className="faint hidden items-center gap-0.5 sm:flex"><Tv size={11} />{g.tv}</span>}
              </li>
            )) : <li className="faint text-[12px]">No upcoming games on the schedule.</li>}
          </ul>
        </>
      )}
    </section>
  );
}
