// Fishing: tides (NOAA), water temp and swell (Open-Meteo Marine), wind (Open-Meteo), moon phase,
// and "bite windows" around tide changes and dawn/dusk.
import { useMemo } from "react";
import { Moon, Sunrise, Thermometer, Waves, Wind } from "lucide-react";
import { Card, Chip, HobbyHeader, LineArea, Problem, Skeleton, Sources, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { clock, compass, dayLabel, feeds, meteo, moonPhase, nowIndex, round, useLive } from "../../lib/live.js";

const SPOTS = [
  { id: "shelter-island", name: "Shelter Island", lat: 32.715, lon: -117.23, sea: [32.69, -117.25], station: "9410170" },
  { id: "ob-pier", name: "Ocean Beach Pier", lat: 32.75, lon: -117.255, sea: [32.75, -117.27], station: "9410170" },
  { id: "crystal-pier", name: "Crystal Pier (PB)", lat: 32.797, lon: -117.258, sea: [32.795, -117.27], station: "9410230" },
  { id: "mission-bay", name: "Mission Bay", lat: 32.775, lon: -117.23, sea: [32.77, -117.27], station: "9410170" },
  { id: "la-jolla", name: "La Jolla kelp beds", lat: 32.85, lon: -117.28, sea: [32.85, -117.29], station: "9410230" },
  { id: "oceanside-pier", name: "Oceanside Pier", lat: 33.193, lon: -117.388, sea: [33.19, -117.4], station: "9410230" },
];
const HOUR = 36e5;
const dayOf = (ms) => { const d = new Date(ms), t = new Date(); return d.toDateString() === t.toDateString() ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }); };

export default function Fishing() {
  const [saved, save] = useHobbyData("fishing", { place: SPOTS[0].id });
  const spot = SPOTS.find((s) => s.id === saved?.place) || SPOTS[0];
  const live = useLive(saved ? {
    tide: feeds.tides(spot.station),
    sea: meteo.marine({ lat: spot.sea[0], lon: spot.sea[1], days: 2, hourly: ["sea_surface_temperature", "wave_height", "wave_period"] }),
    wx: meteo.weather({ lat: spot.lat, lon: spot.lon, days: 2, hourly: ["wind_speed_10m", "wind_direction_10m", "temperature_2m", "precipitation_probability"], daily: ["sunrise", "sunset"] }),
  } : {});

  const m = useMemo(() => {
    const t = live.data?.tide, w = live.data?.wx, s = live.data?.sea;
    const now = Date.now();
    const out = { moon: moonPhase() };
    if (w?.hourly?.time) {
      const i = nowIndex(w.hourly.time);
      out.wind = round(w.hourly.wind_speed_10m[i]); out.windFrom = w.hourly.wind_direction_10m[i]; out.air = round(w.hourly.temperature_2m[i]); out.rain = w.hourly.precipitation_probability[i];
      out.sun = (w.daily?.time || []).map((d, k) => ({ rise: new Date(w.daily.sunrise[k]).getTime(), set: new Date(w.daily.sunset[k]).getTime() }));
    }
    if (s?.hourly?.time) { const i = nowIndex(s.hourly.time); out.water = round(s.hourly.sea_surface_temperature[i]); out.waves = round(s.hourly.wave_height[i], 1); out.period = round(s.hourly.wave_period[i]); }
    if (t?.hourly?.length) {
      const pts = t.hourly, ni = Math.max(0, pts.findIndex((p) => new Date(p.t).getTime() > now) - 1), start = Math.max(0, ni - 3), slice = pts.slice(start, start + 48);
      out.tide = { points: slice.map((p) => p.v), nowI: ni - start, now: pts[ni].v, rising: (pts[ni + 1]?.v ?? pts[ni].v) >= pts[ni].v,
        ticks: slice.map((p, k) => ({ k, p })).filter(({ p }) => ["00", "12"].includes(p.t.slice(11, 13))).map(({ k, p }) => ({ i: k, label: p.t.slice(11, 13) === "00" ? dayLabel(p.t) : "12PM" })),
        marks: (t.hilo || []).map((x) => ({ x, i: slice.findIndex((p) => Math.abs(new Date(p.t) - new Date(x.t)) < HOUR * 0.6) })).filter((q) => q.i >= 0).map(({ x, i }) => ({ i, label: `${x.type === "H" ? "High" : "Low"} ${x.v.toFixed(1)}` })) };
      out.turns = (t.hilo || []).map((x) => ({ at: new Date(x.t).getTime(), type: x.type, v: x.v })).filter((x) => x.at > now - 2 * HOUR && x.at < now + 36 * HOUR);
    }
    // Bite windows: an hour either side of each tide turn and of sunrise/sunset. Overlaps score best.
    const wins = [];
    (out.turns || []).forEach((x) => wins.push({ from: x.at - HOUR, to: x.at + HOUR, why: [`${x.type === "H" ? "High" : "Low"} tide turning`], score: 2 }));
    (out.sun || []).forEach(({ rise, set }) => { wins.push({ from: rise - HOUR, to: rise + HOUR, why: ["Dawn"], score: 2 }); wins.push({ from: set - HOUR, to: set + HOUR, why: ["Dusk"], score: 2 }); });
    wins.sort((a, b) => a.from - b.from);
    const merged = [];
    wins.forEach((w2) => { const last = merged[merged.length - 1]; if (last && w2.from <= last.to) { last.to = Math.max(last.to, w2.to); last.why.push(...w2.why); last.score += w2.score; } else merged.push({ ...w2, why: [...w2.why] }); });
    out.windows = merged.filter((w2) => w2.to > now && w2.from < now + 36 * HOUR).slice(0, 5);
    return out;
  }, [live.data]);

  const next = m.windows?.[0];
  const ready = live.data && Object.keys(live.data).length;

  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title={spot.name} subtitle="Fishing · tides, water and the best windows to fish" places={SPOTS} place={spot.id} onPlace={(id) => save({ place: id })} onRefresh={live.refresh} loading={live.loading} />
      {live.error && <Problem>Some live data didn't load: {live.error}</Problem>}
      {!ready ? <Skeleton h={420} /> : (
        <>
          <section className="widget-blue grid gap-5 rounded-[24px] p-5 sm:grid-cols-[1.2fr_1fr] sm:p-6">
            <div>
              <p className="text-[12px] text-white/70">{next && next.from <= Date.now() ? "Good window right now" : "Next good window"}</p>
              <p className="mt-1 text-[36px] font-semibold leading-tight">{next ? `${dayOf(next.from)} ${clock(next.from)}–${clock(next.to)}` : "—"}</p>
              {next && <div className="mt-2 flex flex-wrap gap-1.5">{next.why.map((w2) => <Chip key={w2}>{w2}</Chip>)}{next.score >= 4 && <Chip tone="good">Overlap: best bet</Chip>}</div>}
              <p className="mt-3 text-[12px] text-white/70">Fish feed more when water is moving (tide turning) and in low light at dawn and dusk.</p>
            </div>
            <ul className="flex flex-col gap-1.5 rounded-2xl bg-white/10 p-3">
              {(m.windows || []).slice(1).map((w2) => (
                <li key={w2.from} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="tabular font-medium">{dayOf(w2.from)} {clock(w2.from)}–{clock(w2.to)}</span>
                  <span className="truncate text-white/65">{w2.why.join(" + ")}</span>
                </li>
              ))}
              {!(m.windows || []).slice(1).length && <li className="text-[12px] text-white/65">More windows show once tides load.</li>}
            </ul>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Water temp" icon={Thermometer} value={m.water} unit="°F" sub={m.water == null ? "" : m.water >= 68 ? "Warm: yellowtail, bonito, calico bass" : m.water >= 62 ? "Mild: bass, halibut, mackerel" : "Cool: rockfish, halibut on the bottom"} />
            <Stat label="Wind" icon={Wind} value={m.wind} unit="mph" sub={m.windFrom != null ? `from ${compass(m.windFrom)}${m.wind >= 15 ? " · rough for small boats" : ""}` : ""} />
            <Stat label="Swell" icon={Waves} value={m.waves} unit="ft" sub={m.period ? `every ${m.period} s` : ""} />
            <Stat label="Moon" icon={Moon} value={m.moon.name} sub={`${m.moon.lit}% lit${m.moon.lit > 85 || m.moon.lit < 15 ? " · stronger tides" : ""}`} />
            <Stat label="Tide now" value={m.tide?.now?.toFixed(1)} unit="ft" sub={m.tide ? (m.tide.rising ? "Rising" : "Falling") : ""} />
            <Stat label="Sunrise" icon={Sunrise} value={m.sun?.[0] ? clock(m.sun[0].rise) : null} sub={m.sun?.[0] ? `Sunset ${clock(m.sun[0].set)}` : ""} />
            <Stat label="Air temp" value={m.air} unit="°F" />
            <Stat label="Rain chance" value={m.rain} unit="%" />
          </div>

          <Card title="Tide" note="Predicted by NOAA, in feet above the average lowest tide">
            {m.tide ? <LineArea points={m.tide.points} now={m.tide.nowI} height={150} marks={m.tide.marks} ticks={m.tide.ticks} format={(v) => `${v.toFixed(1)} ft`} />
              : <p className="faint text-[12px]">Tides aren't available right now.</p>}
          </Card>
          <Sources>Tides: NOAA predictions. Water temp and swell: Open-Meteo Marine model just offshore. Wind and air: Open-Meteo. Moon phase is calculated. Bite windows are a rule of thumb, not a guarantee. Check California fishing license and local rules before you go.</Sources>
        </>
      )}
    </div>
  );
}
