// Surfing: live surf report for a spot. Waves, swell and water temp from Open-Meteo Marine,
// wind and air from Open-Meteo, tides from NOAA. All model estimates for the open water just off the beach.
import { useMemo, useState } from "react";
import { Sunrise, Thermometer, Waves, Wind } from "lucide-react";
import { BarStrip, Card, Chip, HobbyHeader, LineArea, Problem, Skeleton, Sources, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { clock, compass, dayLabel, feeds, hourLabel, meteo, nowIndex, round, useLive } from "../../lib/live.js";

// lat/lon are a little offshore so the wave model has water to work with. facing = direction the beach looks out to sea.
export const SPOTS = [
  { id: "la-jolla-shores", name: "La Jolla Shores", lat: 32.86, lon: -117.27, facing: 285, station: "9410230" },
  { id: "blacks", name: "Black's Beach", lat: 32.885, lon: -117.265, facing: 270, station: "9410230" },
  { id: "windansea", name: "Windansea", lat: 32.83, lon: -117.295, facing: 255, station: "9410230" },
  { id: "pacific-beach", name: "Pacific Beach", lat: 32.795, lon: -117.27, facing: 250, station: "9410230" },
  { id: "ocean-beach", name: "Ocean Beach", lat: 32.75, lon: -117.265, facing: 265, station: "9410170" },
  { id: "oceanside", name: "Oceanside Pier", lat: 33.19, lon: -117.4, facing: 245, station: "9410230" },
  { id: "trestles", name: "Trestles", lat: 33.38, lon: -117.6, facing: 220, station: "9410580" },
  { id: "huntington", name: "Huntington Beach", lat: 33.65, lon: -118.015, facing: 215, station: "9410580" },
];

const toFt = (v) => (v == null ? null : round(v, 1)); // marine model already in feet (length_unit=imperial)
export const sizeWord = (ft) => (ft == null ? "" : ft < 1.5 ? "Flat-ish" : ft < 3 ? "Small" : ft < 5 ? "Fun size" : ft < 8 ? "Solid" : "Big");
export function windType(fromDeg, mph, facing) {
  if (fromDeg == null) return { kind: "", clean: false };
  const offshoreFrom = (facing + 180) % 360;
  const diff = Math.abs(((fromDeg - offshoreFrom + 540) % 360) - 180);
  if (mph != null && mph < 4) return { kind: "Glassy", clean: true };
  if (diff <= 50) return { kind: "Offshore", clean: true };
  if (diff >= 130) return { kind: "Onshore", clean: mph < 6 };
  return { kind: "Cross-shore", clean: mph < 8 };
}
const wetsuit = (f) => (f == null ? "" : f >= 72 ? "Spring suit or trunks" : f >= 66 ? "3/2 full suit" : f >= 61 ? "3/2 or 4/3 full suit" : f >= 56 ? "4/3 with booties" : "5/4 hooded");
const periodWord = (s) => (s == null ? "" : s < 8 ? "Short-period wind swell" : s < 13 ? "Mid-period swell" : "Long-period groundswell");

export default function Surfing() {
  const [saved, save] = useHobbyData("surfing", { spot: SPOTS[0].id });
  const spot = SPOTS.find((s) => s.id === saved?.spot) || SPOTS[0];
  const live = useLive(saved ? {
    sea: meteo.marine({ lat: spot.lat, lon: spot.lon, days: 3, hourly: ["wave_height", "wave_period", "wave_direction", "swell_wave_height", "swell_wave_period", "swell_wave_direction", "wind_wave_height", "sea_surface_temperature"] }),
    air: meteo.weather({ lat: spot.lat, lon: spot.lon, days: 3, hourly: ["temperature_2m", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m"], daily: ["sunrise", "sunset"] }),
    tide: feeds.tides(spot.station),
  } : {});
  const [pick, setPick] = useState(null);

  const m = useMemo(() => {
    const sea = live.data?.sea?.hourly, air = live.data?.air?.hourly;
    if (!sea?.time) return null;
    const start = nowIndex(sea.time);
    const hours = sea.time.slice(start, start + 48).map((t, k) => {
      const i = start + k;
      const ai = air?.time?.indexOf(t) ?? -1;
      const windFrom = ai >= 0 ? air.wind_direction_10m[ai] : null, wind = ai >= 0 ? air.wind_speed_10m[ai] : null;
      return {
        t, ft: toFt(sea.wave_height[i]), period: round(sea.wave_period[i]), swellFt: toFt(sea.swell_wave_height[i]), swellPeriod: round(sea.swell_wave_period[i]),
        swellFrom: sea.swell_wave_direction[i], chop: toFt(sea.wind_wave_height[i]), water: round(sea.sea_surface_temperature[i]),
        wind: round(wind), gust: ai >= 0 ? round(air.wind_gusts_10m[ai]) : null, windFrom, air: ai >= 0 ? round(air.temperature_2m[ai]) : null,
        ...windType(windFrom, wind, spot.facing),
      };
    });
    return { hours, daily: live.data?.air?.daily };
  }, [live.data, spot]);

  const sel = m ? Math.min(pick ?? 0, m.hours.length - 1) : 0;
  const h = m?.hours[sel];
  const calmest = m?.hours.slice(0, 24).reduce((a, b) => ((b.wind ?? 99) < (a.wind ?? 99) ? b : a), m.hours[0]);
  const tide = useMemo(() => tideInfo(live.data?.tide), [live.data?.tide]);

  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title={spot.name} subtitle={calmest ? `Lightest wind in the next 24 hours: ${dayLabel(calmest.t)} ${hourLabel(calmest.t)} (${calmest.wind} mph)` : "Live surf report"}
        places={SPOTS} place={spot.id} onPlace={(id) => { setPick(null); save({ spot: id }); }} onRefresh={live.refresh} loading={live.loading} />
      {live.error && <Problem>Some live data didn't load: {live.error}</Problem>}
      {!m ? <Skeleton h={460} /> : (
        <>
          <section className="widget-blue relative overflow-hidden rounded-[24px]">
            <div className="relative z-10 p-5 sm:p-6">
              <p className="text-[12px] text-white/70">{sel === 0 ? "Right now" : `${dayLabel(h.t)} ${hourLabel(h.t)}`}</p>
              <p className="tabular text-[64px] font-semibold leading-none">{h.ft?.toFixed(1) ?? "—"}<span className="ml-1 text-[20px] font-normal text-white/70">ft</span></p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Chip>{sizeWord(h.ft)}</Chip>
                <Chip tone={h.clean ? "good" : undefined}>{h.clean ? "Clean" : h.kind === "Onshore" ? "Choppy" : "Bumpy"}</Chip>
                {h.period != null && <Chip>every {h.period} s</Chip>}
              </div>
            </div>
            <WaveScene ft={h.ft ?? 0} />
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Main swell" icon={Waves} value={h.swellFt?.toFixed(1)} unit="ft" sub={h.swellPeriod ? `${h.swellPeriod} s from ${compass(h.swellFrom)}` : ""} />
            <Stat label="Wave period" value={h.period} unit="s" sub={periodWord(h.period)} />
            <Stat label="Wind" icon={Wind} value={h.wind} unit="mph" sub={`${h.kind}${h.windFrom != null ? ` · from ${compass(h.windFrom)}` : ""}${h.gust != null ? `, gusts ${h.gust}` : ""}`} accent={h.clean} />
            <Stat label="Water temp" icon={Thermometer} value={h.water} unit="°F" sub={wetsuit(h.water)} />
            <Stat label="Air temp" value={h.air} unit="°F" />
            <Stat label="Wind-wave chop" value={h.chop?.toFixed(1)} unit="ft" sub="Local wind chop on top of the swell" />
            <Stat label="Tide" value={tide?.now?.toFixed(1)} unit="ft" sub={tide ? `${tide.rising ? "Rising" : "Falling"}${tide.next ? ` · ${tide.next.type === "H" ? "high" : "low"} at ${clock(tide.next.t)}` : ""}` : "Loading…"} />
            <Stat label="Sun" icon={Sunrise} value={m.daily?.sunrise?.[0] ? clock(m.daily.sunrise[0]) : null} sub={m.daily?.sunset?.[0] ? `Sunset ${clock(m.daily.sunset[0])}` : ""} />
          </div>

          <Card title="Next 48 hours" note="Wave height by hour. Pick a bar to update everything above.">
            <BarStrip values={m.hours.map((x) => x.ft)} selected={sel} onSelect={setPick} good={(i) => m.hours[i].clean}
              format={(v) => (v == null ? "—" : `${v.toFixed(1)} ft`)} label="Wave height by hour"
              ticks={m.hours.map((x, i) => ({ i, t: x.t })).filter((x) => ["00", "06", "12", "18"].includes(x.t.slice(11, 13))).map(({ i, t }) => ({ i, label: t.slice(11, 13) === "00" ? dayLabel(t) : hourLabel(t) }))} />
            <p className="faint mt-1 text-[11px]">Brighter bars have offshore or glassy wind (cleaner waves).</p>
          </Card>

          <Card title="Tide" note={`Predicted by NOAA, in feet above the average lowest tide`}>
            {tide ? (
              <>
                <LineArea points={tide.points} now={tide.nowI} height={150} marks={tide.marks}
                  ticks={tide.ticks} format={(v) => `${v.toFixed(1)} ft`} />
                <p className="muted mt-2 text-[12px]"><b className="tabular">{tide.now.toFixed(1)} ft</b> and {tide.rising ? "rising" : "falling"}{tide.next ? ` · next ${tide.next.type === "H" ? "high" : "low"} ${tide.next.v.toFixed(1)} ft at ${clock(tide.next.t)}` : ""}</p>
              </>
            ) : <p className="faint text-[12px]">{live.loading ? "Loading tides…" : "Tides aren't available right now."}</p>}
          </Card>

          <Sources>Waves, swell and water temperature: Open-Meteo Marine model. Wind and air: Open-Meteo. Tides: NOAA. Heights are model estimates for the open water near {spot.name}, not a beach webcam, so sandbars and local wind can make real surf bigger or smaller. Always check the water before you paddle out.</Sources>
        </>
      )}
    </div>
  );
}

function tideInfo(t) {
  if (!t?.hourly?.length) return null;
  const now = Date.now();
  const pts = t.hourly;
  const nowI = pts.findIndex((p) => new Date(p.t).getTime() > now) - 1;
  const i = Math.max(0, nowI);
  const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
  const f = Math.min(1, Math.max(0, (now - new Date(a.t).getTime()) / 36e5));
  const cur = a.v + (b.v - a.v) * f;
  const start = Math.max(0, i - 3), end = Math.min(pts.length, start + 48);
  const slice = pts.slice(start, end);
  const next = t.hilo?.find((x) => new Date(x.t).getTime() > now);
  const marks = (t.hilo || []).map((x) => ({ x, i: slice.findIndex((p) => Math.abs(new Date(p.t) - new Date(x.t)) < 36e5 * 0.6) }))
    .filter((m) => m.i >= 0).map(({ x, i: k }) => ({ i: k, label: `${x.type === "H" ? "High" : "Low"} ${x.v.toFixed(1)}` }));
  const ticks = slice.map((p, k) => ({ k, p })).filter(({ p }) => ["00", "12"].includes(p.t.slice(11, 13))).map(({ k, p }) => ({ i: k, label: p.t.slice(11, 13) === "00" ? dayLabel(p.t) : "12PM" }));
  return { now: cur, rising: b.v >= a.v, next, points: slice.map((p) => p.v), nowI: i - start, marks, ticks };
}

// Animated wave sized to the forecast, with a 6' surfboard for scale.
function WaveScene({ ft }) {
  const top = Math.max(6, Math.ceil(ft + 1.5));
  const H = 260, base = 230, px = (base - 28) / top; // pixels per foot
  const amp = Math.max(6, (ft * px) / 2), mid = base - amp;
  const wave = (a, phase) => {
    let d = `M0,${H} L0,${mid}`;
    for (let x = 0; x <= 2400; x += 20) d += ` L${x},${(mid - a * Math.sin((x / 400) * Math.PI * 2 + phase)).toFixed(1)}`;
    return `${d} L2400,${H} Z`;
  };
  const boardH = 6 * px;
  return (
    <div className="relative -mt-10 h-[260px] overflow-hidden" aria-hidden>
      <svg viewBox={`0 0 1200 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {[2, 4, 6, 8, 10, 12].filter((f) => f <= top).map((f) => (
          <g key={f}><line x1="0" x2="1200" y1={base - f * px} y2={base - f * px} stroke="rgba(255,255,255,.08)" /><text x="12" y={base - f * px - 4} fill="rgba(255,255,255,.55)" fontSize="13">{f} ft</text></g>
        ))}
        <line x1="0" x2="1200" y1={base - ft * px} y2={base - ft * px} stroke="rgba(255,255,255,.5)" strokeDasharray="6 7" />
      </svg>
      <svg viewBox={`0 0 2400 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-[200%] max-w-none surf-wave-slow"><path d={wave(amp * 0.7, 1.4)} fill="rgba(160,190,255,.35)" /></svg>
      <svg viewBox={`0 0 2400 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-[200%] max-w-none surf-wave"><path d={wave(amp, 0)} fill="url(#surfFill)" stroke="rgba(255,255,255,.85)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <defs><linearGradient id="surfFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6d93ff" /><stop offset="1" stopColor="#1c2f7a" /></linearGradient></defs></svg>
      <div className="absolute right-[7%] flex flex-col items-center" style={{ bottom: H - base, height: boardH }}>
        <svg viewBox="0 0 40 200" className="h-full w-auto drop-shadow-[0_10px_18px_rgba(0,0,0,.35)]">
          <path d="M20 2 C31 40 35 90 33 150 C32 178 27 196 20 198 C13 196 8 178 7 150 C5 90 9 40 20 2 Z" fill="#f6f3ea" />
          <line x1="20" y1="6" x2="20" y2="194" stroke="#c9b48a" strokeWidth="1" />
          <path d="M14 184 L11 197 M26 184 L29 197 M20 186 L20 198" stroke="#d8d2c2" strokeWidth="2" />
        </svg>
      </div>
      <span className="absolute bottom-3 right-4 text-[12px] text-white/75">6′ surfboard for scale</span>
    </div>
  );
}
