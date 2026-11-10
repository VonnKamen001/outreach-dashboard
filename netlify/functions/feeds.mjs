// Public outdoor/sports data for the Hobbies pages, fetched server-side so the browser isn't blocked by CORS.
// Only fixed sources with checked parameters (no open proxy):
//   GET /api/feeds?kind=tides&station=9410230            → NOAA tide predictions, hourly + highs/lows, 3 days
//   GET /api/feeds?kind=teams&league=nba                  → ESPN team list
//   GET /api/feeds?kind=schedule&league=nba&team=lal      → ESPN schedule: last result + next games
//   GET /api/feeds?kind=odds&league=nfl                   → ESPN scoreboard for the next few days with betting lines
// Not behind the login: it returns only public data, and the site itself sits behind Netlify team login.
import { json } from "./_lib/session.mjs";

export const LEAGUES = {
  nfl: "football/nfl", nba: "basketball/nba", mlb: "baseball/mlb", nhl: "hockey/nhl", wnba: "basketball/wnba",
  mls: "soccer/usa.1", cfb: "football/college-football", cbb: "basketball/mens-college-basketball",
  // more college sports
  wcbb: "basketball/womens-college-basketball", cbase: "baseball/college-baseball", csoft: "baseball/college-softball",
  chock: "hockey/mens-college-hockey", wchock: "hockey/womens-college-hockey", msoc: "soccer/usa.ncaa.m.1", wsoc: "soccer/usa.ncaa.w.1",
  wvb: "volleyball/womens-college-volleyball", mvb: "volleyball/mens-college-volleyball", lax: "lacrosse/mens-college-lacrosse", wlax: "lacrosse/womens-college-lacrosse",
};
// College scoreboards default to ranked teams only; these groups ask for the whole top division.
const GROUPS = { cfb: "80", cbb: "50", wcbb: "50" };
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";
const UA = { "user-agent": "outreach-dashboard (personal hobby page)" };
const cached = (body) => json(body, 200, { "cache-control": "public, max-age=600" });

async function get(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`source answered ${res.status}`);
  return res.json();
}

const ymd = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).replaceAll("-", "");

async function tides(station) {
  const base = `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&datum=MLLW&time_zone=lst_ldt&units=english&format=json&application=outreach_dashboard&station=${station}`;
  const start = new Date(Date.now() - 6 * 36e5);
  const [h, hl] = await Promise.all([
    get(`${base}&begin_date=${ymd(start)}&range=78&interval=h`),
    get(`${base}&begin_date=${ymd(start)}&range=78&interval=hilo`),
  ]);
  if (h.error) throw new Error(h.error.message || "NOAA error");
  const pt = (p) => ({ t: p.t.replace(" ", "T"), v: Number(p.v) });
  return { station, hourly: (h.predictions || []).map(pt), hilo: (hl.predictions || []).map((p) => ({ ...pt(p), type: p.type })) };
}

const logo = (t) => t?.logos?.[0]?.href || t?.logo || null;
const score = (s) => (s == null ? null : typeof s === "object" ? s.displayValue ?? s.value ?? null : s);

async function teams(league) {
  const d = await get(`${ESPN}/${LEAGUES[league]}/teams?limit=1000`);
  const list = (d.sports?.[0]?.leagues?.[0]?.teams || []).map(({ team: t }) => ({
    id: t.abbreviation?.toLowerCase() || t.id, espnId: t.id, abbr: t.abbreviation, name: t.displayName, short: t.shortDisplayName || t.name, color: t.color ? `#${t.color}` : null, logo: logo(t),
  }));
  return { league, teams: list.sort((a, b) => a.name.localeCompare(b.name)) };
}

async function schedule(league, team) {
  const d = await get(`${ESPN}/${LEAGUES[league]}/teams/${team}/schedule`);
  const games = (d.events || []).map((e) => {
    const c = e.competitions?.[0] || {};
    const side = (c.competitors || []).map((x) => ({
      home: x.homeAway === "home", abbr: x.team?.abbreviation, name: x.team?.displayName || x.team?.shortDisplayName, logo: logo(x.team),
      score: score(x.score), winner: x.winner ?? null, id: String(x.team?.id ?? ""),
    }));
    const st = c.status?.type || e.status?.type || {};
    return { id: e.id, date: e.date, name: e.shortName || e.name, done: Boolean(st.completed), state: st.state || null, detail: st.shortDetail || st.detail || "", teams: side, tv: c.broadcasts?.[0]?.media?.shortName || null };
  });
  const t = d.team || {};
  return { league, team: { id: String(t.id ?? ""), abbr: t.abbreviation, name: t.displayName, logo: logo(t), record: t.recordSummary || null, standing: t.standingSummary || null, color: t.color ? `#${t.color}` : null }, games };
}

// Betting lines come with ESPN's scoreboard (from its odds partner). Values are passed through as given.
const num = (v) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const americanOf = (x) => num(typeof x === "object" && x ? x.close?.odds ?? x.open?.odds ?? x.odds ?? x.american ?? x.value : x);
async function odds(league) {
  const fmt = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).replaceAll("-", "");
  const days = ["nfl", "cfb"].includes(league) ? 7 : 3;
  const g = GROUPS[league] ? `&groups=${GROUPS[league]}` : "";
  const d = await get(`${ESPN}/${LEAGUES[league]}/scoreboard?dates=${fmt(new Date())}-${fmt(new Date(Date.now() + days * 864e5))}&limit=300${g}`);
  const games = (d.events || []).map((e) => {
    const c = e.competitions?.[0] || {};
    const o = c.odds?.[0] || null;
    const side = (h) => {
      const x = (c.competitors || []).find((t) => (t.homeAway === "home") === h) || {};
      const to = o ? (h ? o.homeTeamOdds : o.awayTeamOdds) || {} : {};
      const ml = o ? americanOf(to.moneyLine) ?? americanOf(h ? o.moneyline?.home : o.moneyline?.away) : null;
      return { abbr: x.team?.abbreviation, name: x.team?.displayName, short: x.team?.shortDisplayName, logo: logo(x.team), score: score(x.score), record: x.records?.[0]?.summary || null, ml, favorite: Boolean(to.favorite) };
    };
    const st = c.status?.type || e.status?.type || {};
    return {
      id: e.id, date: e.date, state: st.state || null, detail: st.shortDetail || "",
      away: side(false), home: side(true),
      line: o ? { details: o.details || null, spread: num(o.spread), total: num(o.overUnder), provider: o.provider?.name || null } : null,
    };
  });
  return { league, games: games.sort((a, b) => a.date.localeCompare(b.date)) };
}

export default async (req) => {
  const q = new URL(req.url).searchParams;
  const kind = q.get("kind");
  try {
    if (kind === "tides") {
      const station = q.get("station") || "";
      if (!/^\d{7}$/.test(station)) return json({ error: "Unknown tide station." }, 400);
      return cached(await tides(station));
    }
    const league = q.get("league") || "";
    if (!LEAGUES[league]) return json({ error: "Unknown league." }, 400);
    if (kind === "teams") return cached(await teams(league));
    if (kind === "odds") return cached(await odds(league));
    if (kind === "schedule") {
      const team = (q.get("team") || "").toLowerCase();
      if (!/^[a-z0-9]{1,12}$/.test(team)) return json({ error: "Unknown team." }, 400);
      return cached(await schedule(league, team));
    }
    return json({ error: "Unknown feed." }, 400);
  } catch (e) {
    return json({ error: `Couldn't reach the data source right now (${e.message}).` }, 502);
  }
};

export const config = { path: "/api/feeds" };
