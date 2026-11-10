// Public outdoor/sports data for the Hobbies pages, fetched server-side so the browser isn't blocked by CORS.
// Only fixed sources with checked parameters (no open proxy):
//   GET /api/feeds?kind=tides&station=9410230            → NOAA tide predictions, hourly + highs/lows, 3 days
//   GET /api/feeds?kind=teams&league=nba                  → ESPN team list
//   GET /api/feeds?kind=schedule&league=nba&team=lal      → ESPN schedule: last result + next games
//   GET /api/feeds?kind=odds&league=nfl                   → ESPN scoreboard for the next few days with betting lines
//   GET /api/feeds?kind=maxpreps&path=/ca/san-diego/cathedral-catholic-dons/football/
//                                                         → a high school team's record, rankings and schedule, read from its MaxPreps page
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

// Betting lines come with ESPN's scoreboard (from its odds partner, e.g. DraftKings). Values are passed through as given.
const num = (v) => { if (v == null || v === "") return null; if (/^even$/i.test(String(v))) return 100; const n = Number(String(v).replace(/^[ou]/i, "")); return Number.isNaN(n) ? null : n; };
const priceOf = (x) => (x ? { line: num(x.close?.line ?? x.open?.line), odds: num(x.close?.odds ?? x.open?.odds) } : null);
async function odds(league) {
  const fmt = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).replaceAll("-", "");
  const days = ["nfl", "cfb"].includes(league) ? 7 : 3; // ESPN rejects date ranges, so ask one day at a time
  const g = GROUPS[league] ? `&groups=${GROUPS[league]}` : "";
  const boards = await Promise.allSettled(Array.from({ length: days }, (_, i) => get(`${ESPN}/${LEAGUES[league]}/scoreboard?dates=${fmt(new Date(Date.now() + i * 864e5))}&limit=200${g}`)));
  const events = new Map();
  boards.forEach((b) => b.status === "fulfilled" && (b.value.events || []).forEach((e) => events.set(e.id, e)));
  if (!events.size && boards.every((b) => b.status === "rejected")) throw boards[0].reason;
  const games = [...events.values()].map((e) => {
    const c = e.competitions?.[0] || {};
    const o = c.odds?.[0] || null;
    const side = (h) => {
      const x = (c.competitors || []).find((t) => (t.homeAway === "home") === h) || {};
      const to = o ? (h ? o.homeTeamOdds : o.awayTeamOdds) || {} : {};
      const ml = o ? priceOf(h ? o.moneyline?.home : o.moneyline?.away)?.odds ?? num(to.moneyLine) : null;
      const sp = o ? priceOf(h ? o.pointSpread?.home : o.pointSpread?.away) : null;
      return { abbr: x.team?.abbreviation, name: x.team?.displayName, short: x.team?.shortDisplayName, logo: logo(x.team), score: score(x.score), record: x.records?.[0]?.summary || null, ml, spread: sp?.line ?? null, spreadOdds: sp?.odds ?? null, favorite: Boolean(to.favorite) };
    };
    const st = c.status?.type || e.status?.type || {};
    return {
      id: e.id, date: e.date, state: st.state || null, detail: st.shortDetail || "",
      away: side(false), home: side(true),
      line: o ? { details: o.details || null, total: num(o.overUnder) ?? priceOf(o.total?.over)?.line, overOdds: priceOf(o.total?.over)?.odds ?? null, underOdds: priceOf(o.total?.under)?.odds ?? null, provider: o.provider?.displayName || o.provider?.name || null } : null,
    };
  });
  return { league, games: games.sort((a, b) => a.date.localeCompare(b.date)) };
}

// MaxPreps has no public data feed, so this reads the data the team's schedule page already carries
// (Next.js __NEXT_DATA__). Its games are positional arrays, so this is best-effort and may need updating
// if MaxPreps changes the page.
const MP_PATH = /^\/[a-z]{2}\/[a-z0-9-]+\/[a-z0-9-]+\/(?:[a-z0-9-]+\/){1,3}$/;
async function maxpreps(path) {
  const res = await fetch(`https://www.maxpreps.com${path}schedule/`, { headers: { ...UA, accept: "text/html" }, signal: AbortSignal.timeout(9000), redirect: "follow" });
  if (!res.ok) throw new Error(`MaxPreps answered ${res.status}`);
  const html = await res.text();
  const m = html.match(/<script[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`MaxPreps page didn't have team data (${(html.match(/<title>([^<]*)/) || [])[1]?.slice(0, 60) || "no title"})`);
  const pp = JSON.parse(m[1])?.props?.pageProps || {};
  const tc = pp.teamContext || {}, t = tc.data || {}, st = tc.standingsData || {};
  const me = (teams) => teams.find((x) => x?.[1] === pp.schoolId) || teams[0];
  const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(v);
  const games = (pp.contests || []).filter((c) => Array.isArray(c?.[0]) && c[3] !== true).map((c) => {
    const us = me(c[0]), them = c[0].find((x) => x !== us) || [];
    return {
      date: isDate(c[11]) ? c[11] : c.slice(3).find(isDate) || null, // local time at the school, no zone
      home: us[4] === 1, result: us[5] || null, us: us[6] ?? null, them: them[6] ?? null,
      opponent: them[14] || them[19] || "TBA", opponentCity: [them[15], them[16]].filter(Boolean).join(", "), opponentLogo: them[20] || null,
      opponentUrl: typeof them[13] === "string" && them[13].startsWith("https://www.maxpreps.com/") ? them[13] : null,
    };
  }).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const o = st.overallStanding || {}, l = st.leagueStanding || {};
  return {
    path,
    team: {
      school: t.schoolFormattedName || t.schoolName || null, mascot: t.schoolMascot || null, logo: t.schoolMascotUrl || null,
      color: t.schoolColor1 ? `#${t.schoolColor1}` : null, season: t.formattedSportSeasonName || null, coach: t.coachName || null,
      record: o.overallWinLossTies || null, home: o.homeWinLossTies || null, away: o.awayWinLossTies || null,
      streak: o.streak ? `${o.streak}${o.streakResult || ""}` : null, pf: o.points ?? null, pa: o.pointsAgainst ?? null,
      league: l.leagueName ? { name: l.leagueName, record: l.conferenceWinLossTies || null, place: l.conferenceStandingPlacement || null } : null,
      rankings: (tc.rankingsData?.data || []).slice(0, 3).map((r) => ({ rank: r.rank, where: r.contextName, movement: r.movement || "" })),
    },
    games,
  };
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
    if (kind === "maxpreps") {
      const path = (q.get("path") || "").toLowerCase();
      if (!MP_PATH.test(path)) return json({ error: "That isn't a MaxPreps team link." }, 400);
      return json(await maxpreps(path), 200, { "cache-control": "public, max-age=1800" });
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
