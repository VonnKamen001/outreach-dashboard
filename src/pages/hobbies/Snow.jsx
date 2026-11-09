// Snowboarding: fresh snow, summit temps and wind at nearby mountains, from Open-Meteo at summit elevation.
import { useMemo } from "react";
import { Snowflake, Thermometer, Wind } from "lucide-react";
import { Card, Chip, HobbyHeader, Problem, Skeleton, Sources, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { dayLabel, meteo, round, useLive } from "../../lib/live.js";
import { WEATHER } from "./OutdoorDay.jsx";

// elevation in meters, near the top of the lifts
const MOUNTAINS = [
  { id: "bear-mountain", name: "Bear Mountain (Big Bear)", lat: 34.226, lon: -116.86, elevation: 2600 },
  { id: "snow-summit", name: "Snow Summit (Big Bear)", lat: 34.236, lon: -116.89, elevation: 2490 },
  { id: "mammoth", name: "Mammoth Mountain", lat: 37.631, lon: -119.032, elevation: 3300 },
  { id: "mt-high", name: "Mountain High", lat: 34.375, lon: -117.69, elevation: 2500 },
  { id: "snow-valley", name: "Snow Valley", lat: 34.225, lon: -117.035, elevation: 2350 },
  { id: "baldy", name: "Mt. Baldy", lat: 34.27, lon: -117.62, elevation: 2600 },
];

export default function Snow() {
  const [saved, save] = useHobbyData("snow", { place: MOUNTAINS[0].id });
  const mtn = MOUNTAINS.find((x) => x.id === saved?.place) || MOUNTAINS[0];
  const live = useLive(saved ? {
    wx: `${meteo.weather({ lat: mtn.lat, lon: mtn.lon, elevation: mtn.elevation, days: 7, current: ["temperature_2m", "apparent_temperature", "wind_speed_10m", "wind_gusts_10m", "weather_code"],
      daily: ["snowfall_sum", "temperature_2m_max", "temperature_2m_min", "wind_speed_10m_max", "wind_gusts_10m_max", "weather_code"] })}&past_days=3`,
  } : {});

  const m = useMemo(() => {
    const d = live.data?.wx?.daily, c = live.data?.wx?.current;
    if (!d?.time) return null;
    const today = d.time.indexOf(new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }));
    const t = today >= 0 ? today : 3;
    const sum = (a, b) => round(d.snowfall_sum.slice(a, b).reduce((s, v) => s + (v || 0), 0), 1);
    return { d, c, t, past24: sum(t - 1, t), past72: sum(t - 3, t), next7: sum(t, d.time.length), max: Math.max(1, ...d.snowfall_sum.map((v) => v || 0)) };
  }, [live.data]);

  const holdRisk = m && (m.c?.wind_gusts_10m ?? 0) >= 40;

  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title={mtn.name} subtitle="Snowboarding · conditions near the top of the mountain" places={MOUNTAINS} place={mtn.id} onPlace={(id) => save({ place: id })} onRefresh={live.refresh} loading={live.loading} />
      {live.error && <Problem>Live data didn't load: {live.error}</Problem>}
      {!m ? <Skeleton h={380} /> : (
        <>
          <section className="widget-blue grid gap-4 rounded-[24px] p-5 sm:grid-cols-3 sm:p-6">
            {[["Last 24 hours", m.past24], ["Last 3 days", m.past72], ["Next 7 days", m.next7]].map(([k, v], i) => (
              <div key={k} className={i === 2 ? "rounded-2xl bg-white/10 p-4" : "p-1"}>
                <p className="text-[12px] text-white/65">{k}</p>
                <p className="tabular text-[46px] font-semibold leading-none">{v ?? 0}<span className="ml-1 text-[16px] font-normal text-white/65">in</span></p>
                <p className="mt-1 text-[12px] text-white/70">{i === 2 ? (v >= 6 ? "Storm on the way" : v > 0 ? "Some snow coming" : "Dry week ahead") : i === 1 ? (v >= 12 ? "Big storm totals" : v > 0 ? "Recent snow" : "No new snow") : v >= 6 ? "Powder day" : v > 0 ? "A little fresh" : "No new snow"}</p>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Summit temp now" icon={Thermometer} value={round(m.c?.temperature_2m)} unit="°F" sub={`Feels ${round(m.c?.apparent_temperature)}°F`} />
            <Stat label="Wind now" icon={Wind} value={round(m.c?.wind_speed_10m)} unit="mph" sub={`Gusts ${round(m.c?.wind_gusts_10m)} mph${holdRisk ? " · lifts may go on wind hold" : ""}`} />
            <Stat label="Today" icon={Snowflake} value={WEATHER[m.d.weather_code[m.t]] || "—"} sub={`${round(m.d.temperature_2m_max[m.t])}° / ${round(m.d.temperature_2m_min[m.t])}°F`} />
            <Stat label="Snow quality" value={m.d.temperature_2m_max[m.t] <= 28 ? "Light, dry" : m.d.temperature_2m_max[m.t] <= 36 ? "Packed powder" : "Soft / slushy"} sub="From today's high temperature" />
          </div>

          <Card title="Snowfall by day" note="Past 3 days and the next 7, in inches">
            <ul className="flex items-end gap-2" style={{ height: 150 }}>
              {m.d.time.map((t, i) => {
                const v = m.d.snowfall_sum[i] || 0;
                return (
                  <li key={t} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="tabular text-[10px] font-semibold">{v ? round(v, 1) : ""}</span>
                    <span className={`w-full rounded-t-md ${i < m.t ? "bg-[color-mix(in_srgb,var(--p-strong)_40%,transparent)]" : "bg-[var(--p-strong)]"}`} style={{ height: `${Math.max(3, (v / m.max) * 100)}%` }} />
                    <span className={`text-[10px] ${i === m.t ? "font-semibold" : "faint"}`}>{i === m.t ? "Today" : dayLabel(t)}</span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Week ahead">
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {m.d.time.slice(m.t).map((t, k) => {
                const i = m.t + k;
                return (
                  <li key={t} className="tile flex flex-col items-center gap-0.5 rounded-2xl px-2 py-3 text-center">
                    <span className="text-[12px] font-semibold">{k === 0 ? "Today" : dayLabel(t)}</span>
                    <span className="faint h-8 text-[11px] leading-tight">{WEATHER[m.d.weather_code[i]] || ""}</span>
                    <span className="tabular text-[13px] font-semibold">{round(m.d.temperature_2m_max[i])}°<span className="faint font-normal"> / {round(m.d.temperature_2m_min[i])}°</span></span>
                    <span className="faint tabular text-[11px]">gusts {round(m.d.wind_gusts_10m_max[i])}</span>
                    {m.d.snowfall_sum[i] > 0 && <Chip light tone="good">{round(m.d.snowfall_sum[i], 1)}″</Chip>}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Sources>Weather model forecast from Open-Meteo at about {Math.round(mtn.elevation * 3.281).toLocaleString()} ft, near the top of the lifts. It's an estimate, not the resort's snow report, so check the resort for open runs, lifts and base depth.</Sources>
        </>
      )}
    </div>
  );
}
