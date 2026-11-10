// School sports: college teams in any sport (live from ESPN) and high school teams (linked to MaxPreps).
import { useState } from "react";
import { ExternalLink, Plus, Search, X } from "lucide-react";
import { Card, HobbyHeader, Problem, Skeleton } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { maxprepsFeed, useLive } from "../../lib/live.js";
import { COLLEGE } from "../../lib/leagues.js";
import { AddTeam, TeamCard } from "./Sports.jsx";

const HS_SPORTS = ["Football", "Boys basketball", "Girls basketball", "Baseball", "Softball", "Boys soccer", "Girls soccer", "Volleyball", "Wrestling", "Track & field", "Cross country", "Swimming", "Water polo", "Lacrosse", "Tennis", "Golf"];
const input = "tile min-w-0 rounded-xl px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-[var(--p-strong)]";

// Accept only real MaxPreps links; keep them as the team's page with a trailing slash.
export function maxprepsUrl(raw) {
  try {
    const u = new URL(String(raw).trim());
    if (!/^https?:$/.test(u.protocol) || !/(^|\.)maxpreps\.com$/.test(u.hostname)) return null;
    u.search = ""; u.hash = "";
    let path = u.pathname.replace(/\/(schedule|roster|standings|rankings|stats|videos|photos)\/?$/i, "/");
    if (!path.endsWith("/")) path += "/";
    return `https://www.maxpreps.com${path}`;
  } catch { return null; }
}
const findOnMaxPreps = (t) => `https://www.google.com/search?q=${encodeURIComponent(`site:maxpreps.com ${t.school} ${t.city || ""} ${t.sport}`)}`;

export default function SchoolSports() {
  const [saved, save, error] = useHobbyData("school", { college: [], hs: [] });
  const [tab, setTab] = useState("college");
  const [adding, setAdding] = useState(false);
  if (!saved) return <Skeleton h={360} />;
  const college = saved.college || [], hs = saved.hs || [];

  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title="School sports" subtitle="College teams live from ESPN · high school teams on MaxPreps">
        <div className="tile flex rounded-full p-1" role="tablist">
          {[["college", `College · ${college.length}`], ["hs", `High school · ${hs.length}`]].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setAdding(false); }}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${tab === id ? "bg-[var(--p-deep)] text-white" : "muted"}`}>{label}</button>
          ))}
        </div>
        <button onClick={() => setAdding((a) => !a)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white"><Plus size={14} /> Add a team</button>
      </HobbyHeader>
      {error && <Problem>{error}</Problem>}

      {tab === "college" ? (
        <>
          {adding && <AddTeam title="Add a college team" leagues={COLLEGE} have={college} onAdd={(t) => { save({ college: [...college, t].slice(0, 16) }); setAdding(false); }} onClose={() => setAdding(false)} />}
          {!college.length && !adding ? <Empty>Follow college teams in football, basketball, baseball, softball, volleyball, soccer, hockey and lacrosse.</Empty> : (
            <div className="grid gap-4 md:grid-cols-2">
              {college.map((t) => <TeamCard key={`${t.league}-${t.id}`} t={t} onRemove={() => save({ college: college.filter((x) => !(x.league === t.league && x.id === t.id)) })} />)}
            </div>
          )}
          <p className="faint text-[11px]">College scores and schedules come from ESPN's public data and can lag a few minutes. Times are in your time zone.</p>
        </>
      ) : (
        <>
          {adding && <AddHighSchool onAdd={(t) => { save({ hs: [...hs, t].slice(0, 16) }); setAdding(false); }} onClose={() => setAdding(false)} />}
          {!hs.length && !adding ? <Empty>Add your old high school or a local team. Schedules, scores and rosters open on MaxPreps.</Empty> : (
            <div className="grid gap-4 md:grid-cols-2">
              {hs.map((t) => <HighSchoolCard key={t.id} t={t} onRemove={() => save({ hs: hs.filter((x) => x.id !== t.id) })} onLink={(url) => save({ hs: hs.map((x) => (x.id === t.id ? { ...x, url } : x)) })} />)}
            </div>
          )}
          <p className="faint text-[11px]">With a MaxPreps link saved, the card reads the team's record, rankings and schedule from MaxPreps (refreshed every 30 minutes). Without one, the buttons open MaxPreps.</p>
        </>
      )}
    </div>
  );
}

const Empty = ({ children }) => <div className="tile faint grid h-44 place-items-center rounded-[22px] px-6 text-center text-[13px]">{children}</div>;

function AddHighSchool({ onAdd, onClose }) {
  const [f, setF] = useState({ school: "", city: "", sport: "Football", url: "" });
  const [err, setErr] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (!f.school.trim()) return setErr("Add the school's name.");
    let url = null;
    if (f.url.trim()) { url = maxprepsUrl(f.url); if (!url) return setErr("That isn't a maxpreps.com link. Leave it empty and use “Find on MaxPreps” later."); }
    onAdd({ id: Math.random().toString(36).slice(2, 10), school: f.school.trim().slice(0, 60), city: f.city.trim().slice(0, 40), sport: f.sport, url });
  };
  return (
    <Card title="Add a high school team" right={<button onClick={onClose} aria-label="Close" className="faint"><X size={16} /></button>}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <input value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} placeholder="School (e.g. Cathedral Catholic)" className={input} aria-label="School" />
          <input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="City, state" className={input} aria-label="City" />
          <select value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value })} className={input} aria-label="Sport">{HS_SPORTS.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="MaxPreps team link (optional), e.g. https://www.maxpreps.com/ca/…/football/" className={input} aria-label="MaxPreps link" />
        <p className="faint text-[11px]">Tip: open the team on maxpreps.com, copy the address bar and paste it here. Without it you still get a “Find on MaxPreps” button.</p>
        {err && <p className="text-[12px] text-red-600">{err}</p>}
        <button className="self-end rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white">Add team</button>
      </form>
    </Card>
  );
}

// Live MaxPreps data for a team once its link is saved: record, standing, rankings, last result and next games.
function MaxPrepsLive({ url }) {
  const live = useLive({ mp: maxprepsFeed(url) });
  const d = live.data?.mp;
  if (live.loading && !d) return <div className="h-24 animate-pulse rounded-xl bg-[var(--tile-hover)]" />;
  if (!d) return <p className="text-[12px] text-red-600">{live.error || "Couldn't load this team from MaxPreps."}</p>;
  const played = d.games.filter((g) => g.result), next = d.games.filter((g) => !g.result && g.date && new Date(g.date) >= new Date(Date.now() - 864e5)).slice(0, 3);
  const last = played[played.length - 1];
  const t = d.team;
  const day = (s) => new Date(s).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const time = (s) => new Date(s).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {t.record && <span className="rounded-full bg-[var(--p-deep)] px-2.5 py-1 font-semibold text-white">{t.record}</span>}
        {t.league?.place && <span className="tile rounded-full px-2.5 py-1">{t.league.place} in {t.league.name}{t.league.record ? ` (${t.league.record})` : ""}</span>}
        {t.rankings.map((r) => <span key={r.where} className="tile rounded-full px-2.5 py-1">#{r.rank} {r.where}{/^[+-]?\d+$/.test(r.movement) && r.movement !== "0" ? ` (${r.movement.startsWith("-") ? "↓" : "↑"}${r.movement.replace(/[+-]/, "")})` : ""}</span>)}
        {t.streak && <span className="tile rounded-full px-2.5 py-1">Streak {t.streak}</span>}
      </div>
      {last && (
        <div className="widget-blue rounded-2xl p-3">
          <p className="text-[10px] uppercase tracking-[0.12em] text-white/60">Last game · {day(last.date)}</p>
          <p className="mt-1 flex items-center gap-2 text-[15px] font-semibold">
            <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${last.result === "W" ? "bg-emerald-400/25 text-emerald-100" : last.result === "L" ? "bg-red-400/25 text-red-100" : "bg-white/15"}`}>{last.result}</span>
            <span className="tabular">{last.us ?? "–"}–{last.them ?? "–"}</span>
            <span className="truncate text-[13px] font-normal text-white/75">{last.home ? "vs" : "at"} {last.opponent}</span>
          </p>
        </div>
      )}
      <ul className="flex flex-col gap-1.5">
        {next.length ? next.map((g, i) => (
          <li key={i} className="flex items-center gap-2.5 text-[12px]">
            {g.opponentLogo ? <img src={g.opponentLogo} alt="" className="h-6 w-6 rounded-full object-contain" loading="lazy" /> : <span className="h-6 w-6 rounded-full bg-[var(--p-deep)]" />}
            <span className="min-w-0 flex-1 truncate"><b className="font-medium">{g.home ? "vs" : "at"} {g.opponent}</b>{g.opponentCity ? <span className="faint"> · {g.opponentCity}</span> : null}</span>
            <span className="faint tabular whitespace-nowrap">{day(g.date)}, {time(g.date)}</span>
          </li>
        )) : <li className="faint text-[12px]">{played.length ? `Season so far: ${played.length} games played. No upcoming games posted.` : "No games posted yet for this season."}</li>}
      </ul>
      {played.length > 1 && (
        <details className="text-[12px]">
          <summary className="faint cursor-pointer">All results ({played.length})</summary>
          <ul className="mt-1.5 flex flex-col gap-1">
            {[...played].reverse().map((g, i) => (
              <li key={i} className="flex items-center gap-2"><span className={`w-4 font-semibold ${g.result === "W" ? "text-emerald-600" : g.result === "L" ? "text-red-600" : ""}`}>{g.result}</span><span className="tabular w-12">{g.us}–{g.them}</span><span className="min-w-0 flex-1 truncate">{g.home ? "vs" : "at"} {g.opponent}</span><span className="faint">{new Date(g.date).toLocaleDateString("en-US", { month: "numeric", day: "numeric" })}</span></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function HighSchoolCard({ t, onRemove, onLink }) {
  const [link, setLink] = useState("");
  const [bad, setBad] = useState(false);
  const attach = (e) => { e.preventDefault(); const u = maxprepsUrl(link); if (!u) return setBad(true); setBad(false); setLink(""); onLink(u); };
  const links = t.url ? [["Schedule & scores", `${t.url}schedule/`], ["Roster", `${t.url}roster/`], ["Team page", t.url]] : [];
  return (
    <section className="tile flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--p-deep)] text-[13px] font-bold text-white">{t.school.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{t.school}</p>
          <p className="faint truncate text-[11px]">{t.sport}{t.city ? ` · ${t.city}` : ""} · High school</p>
        </div>
        <button onClick={onRemove} className="faint text-[11px] hover:text-[var(--ink)]">Remove</button>
      </div>
      {t.url && <MaxPrepsLive url={t.url} />}
      <div className={`flex flex-col gap-2 rounded-2xl p-3 ${t.url ? "tile" : "widget-blue"}`}>
        <p className={`text-[10px] uppercase tracking-[0.12em] ${t.url ? "faint" : "text-white/60"}`}>On MaxPreps</p>
        <div className="flex flex-wrap gap-1.5">
          {links.map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium ${t.url ? "bg-[var(--p-deep)] text-white" : "bg-white/12 hover:bg-white/20"}`}>{label} <ExternalLink size={11} /></a>
          ))}
          {!t.url && <a href={findOnMaxPreps(t)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1.5 text-[12px] font-medium hover:bg-white/20"><Search size={11} /> Find on MaxPreps</a>}
        </div>
        {t.url ? <button onClick={() => onLink(null)} className="faint self-start text-[11px] hover:text-[var(--ink)]">Change MaxPreps link</button> : (
          <form onSubmit={attach} className="flex gap-1.5">
            <input value={link} onChange={(e) => { setLink(e.target.value); setBad(false); }} placeholder="Paste the team's MaxPreps link for schedule & roster buttons" aria-label="MaxPreps link"
              className="min-w-0 flex-1 rounded-full bg-white/10 px-3 py-1.5 text-[12px] text-white outline-none placeholder:text-white/45" />
            <button disabled={!link.trim()} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--p-deep)] disabled:opacity-40">Save</button>
          </form>
        )}
        {bad && <p className="text-[11px] text-red-200">That isn't a maxpreps.com link.</p>}
      </div>
    </section>
  );
}
