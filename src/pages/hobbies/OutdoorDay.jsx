// Hiking and Golf: hour-by-hour weather for a place, scored into "best hours to go", from Open-Meteo.
import { useMemo, useState } from "react";
import { CloudRain, Sun, Sunset, Thermometer, Wind } from "lucide-react";
import { BarStrip, Card, Chip, HobbyHeader, Problem, Skeleton, Sources, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";
import { clock, compass, dayLabel, hourLabel, meteo, nowIndex, round, useLive } from "../../lib/live.js";

export const WEATHER = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers", 95: "Thunderstorms", 96: "Thunderstorms", 99: "Thunderstorms",
};
export const aqiWord = (a) => (a == null ? "" : a <= 50 ? "Good" : a <= 100 ? "Moderate" : a <= 150 ? "Unhealthy for sensitive groups" : a <= 200 ? "Unhealthy" : "Very unhealthy");

export const HIKING = {
  id: "hiking", title: "Hiking", what: "hike", noun: "hike",
  places: [
    { id: "torrey-pines", name: "Torrey Pines Reserve", lat: 32.92, lon: -117.25 },
    { id: "cowles", name: "Cowles Mountain", lat: 32.812, lon: -117.031 },
    { id: "potato-chip", name: "Potato Chip Rock (Mt. Woodson)", lat: 33.009, lon: -116.97 },
    { id: "iron-mountain", name: "Iron Mountain", lat: 32.985, lon: -116.95 },
    { id: "fortuna", name: "Mission Trails (Fortuna)", lat: 32.84, lon: -117.06 },
    { id: "black-mountain", name: "Black Mountain", lat: 32.98, lon: -117.12 },
    { id: "el-cajon-mtn", name: "El Cajon Mountain", lat: 32.91, lon: -116.83 },
  ],
  // 0–100: comfortable temps, low rain, light wind, daylight, OK air.
  score: (h) => {
    if (!h.day) return 0;
    let s = 100;
    s -= Math.max(0, h.feels - 75) * 3 + Math.max(0, 50 - h.feels) * 2.5;
    s -= h.rain * 0.9;
    s -= Math.max(0, h.gust - 25) * 2;
    s -= h.uv >= 8 ? 12 : h.uv >= 6 ? 5 : 0;
    s -= h.aqi > 150 ? 40 : h.aqi > 100 ? 18 : 0;
    return Math.max(0, Math.round(s));
  },
  tip: (h) => (h.feels >= 85 ? "Hot: start early, bring at least 2 L of water and shade for the climb." : h.uv >= 7 ? "Strong sun: sunscreen and a hat, most trails here have little shade." : h.rain >= 40 ? "Rain likely: trails get slick and some close after storms." : "Good hiking weather. Bring water and tell someone your route."),
  sources: "Weather: Open-Meteo forecast for the trail's location. Air quality: Open-Meteo (US AQI). Forecasts are for the area, not a trail report; check closures before you go.",
};

export const GOLF = {
  id: "golf", title: "Golf", what: "play", noun: "round",
  places: [
    { id: "torrey-pines-gc", name: "Torrey Pines Golf Course", lat: 32.904, lon: -117.244 },
    { id: "balboa", name: "Balboa Park Golf Course", lat: 32.72, lon: -117.14 },
    { id: "coronado", name: "Coronado Golf Course", lat: 32.69, lon: -117.17 },
    { id: "riverwalk", name: "Riverwalk Golf Club", lat: 32.765, lon: -117.18 },
    { id: "encinitas", name: "Encinitas Ranch", lat: 33.06, lon: -117.27 },
    { id: "maderas", name: "Maderas Golf Club", lat: 32.98, lon: -117.03 },
  ],
  score: (h) => {
    if (!h.day) return 0;
    let s = 100;
    s -= Math.max(0, h.feels - 88) * 3 + Math.max(0, 58 - h.feels) * 2.5;
    s -= h.rain * 1.1;
    s -= Math.max(0, h.wind - 10) * 3.5 + Math.max(0, h.gust - 22) * 1.5;
    return Math.max(0, Math.round(s));
  },
  tip: (h) => (h.wind >= 15 ? `Windy: club up into it, the ball will move ${compass(h.windFrom) ? `with the ${compass(h.windFrom)} wind` : ""}.` : h.rain >= 40 ? "Rain likely: pack a towel and rain gloves, greens will be slower." : h.feels >= 88 ? "Hot: tee off early and carry extra water." : "Good conditions. Greens should roll true."),
  sources: "Weather: Open-Meteo forecast for the course's location. Best tee times score light wind, no rain and comfortable temps during daylight.",
};

export default function OutdoorDay({ cfg }) {
  const [saved, save] = useHobbyData(cfg.id, { place: cfg.places[0].id });
  const place = cfg.places.find((p) => p.id === saved?.place) || cfg.places[0];
  const live = useLive(saved ? {
    wx: meteo.weather({ lat: place.lat, lon: place.lon, days: 7,
      hourly: ["temperature_2m", "apparent_temperature", "precipitation_probability", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m", "uv_index", "is_day", "weather_code"],
      daily: ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_probability_max", "sunrise", "sunset", "uv_index_max", "wind_speed_10m_max"] }),
    air: cfg.id === "hiking" ? meteo.air({ lat: place.lat, lon: place.lon, days: 2, hourly: ["us_aqi"] }) : null,
  } : {});
  const [pick, setPick] = useState(null);

  const m = useMemo(() => {
    const w = live.data?.wx?.hourly;
    if (!w?.time) return null;
    const aq = live.data?.air?.hourly;
    const start = nowIndex(w.time);
    const hours = w.time.slice(start, start + 48).map((t, k) => {
      const i = start + k, ai = aq?.time?.indexOf(t) ?? -1;
      const h = { t, temp: round(w.temperature_2m[i]), feels: round(w.apparent_temperature[i]), rain: w.precipitation_probability[i] ?? 0, wind: round(w.wind_speed_10m[i]), windFrom: w.wind_direction_10m[i], gust: round(w.wind_gusts_10m[i]), uv: round(w.uv_index[i], 1), day: w.is_day[i] === 1, code: w.weather_code[i], aqi: ai >= 0 ? aq.us_aqi[ai] : null };
      return { ...h, score: cfg.score(h) };
    });
    // best 2-hour windows (start hours), not overlapping
    const windows = [];
    hours.map((h, i) => ({ i, s: Math.min(h.score, hours[i + 1]?.score ?? 0) })).filter((x) => x.s >= 60).sort((a, b) => b.s - a.s)
      .forEach((x) => { if (windows.length < 3 && windows.every((w2) => Math.abs(w2.i - x.i) > 2)) windows.push(x); });
    windows.sort((a, b) => a.i - b.i);
    return { hours, windows, daily: live.data.wx.daily };
  }, [live.data, cfg]);

  const sel = m ? Math.min(pick ?? 0, m.hours.length - 1) : 0;
  const h = m?.hours[sel];
  const best = m?.windows[0];
  const d = m?.daily;

  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title={place.name} subtitle={cfg.title} places={cfg.places} place={place.id} onPlace={(id) => { setPick(null); save({ place: id }); }} onRefresh={live.refresh} loading={live.loading} />
      {live.error && <Problem>Some live data didn't load: {live.error}</Problem>}
      {!m ? <Skeleton h={420} /> : (
        <>
          <section className="widget-blue grid gap-5 rounded-[24px] p-5 sm:grid-cols-[1.2fr_1fr] sm:p-6">
            <div>
              <p className="text-[12px] text-white/70">Best time to {cfg.what} in the next 2 days</p>
              <p className="mt-1 text-[38px] font-semibold leading-tight">{best ? `${dayLabel(m.hours[best.i].t)} ${hourLabel(m.hours[best.i].t)}` : "Not great"}</p>
              <p className="text-[13px] text-white/75">{best ? `Score ${best.s}/100 · ${m.hours[best.i].temp}°F, ${m.hours[best.i].wind} mph wind, ${m.hours[best.i].rain}% rain` : "No comfortable daylight window. Check the hourly bars below."}</p>
              {m.windows.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {m.windows.map((w) => <button key={w.i} onClick={() => setPick(w.i)} className="rounded-full bg-white/12 px-3 py-1 text-[12px] font-medium hover:bg-white/20">{dayLabel(m.hours[w.i].t)} {hourLabel(m.hours[w.i].t)} · {w.s}</button>)}
                </div>
              )}
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-[12px] text-white/65">{sel === 0 ? "Right now" : `${dayLabel(h.t)} ${hourLabel(h.t)}`}</p>
              <p className="tabular text-[44px] font-semibold leading-none">{h.temp}°<span className="ml-1 text-[14px] font-normal text-white/65">feels {h.feels}°</span></p>
              <p className="mt-1 text-[13px] text-white/80">{WEATHER[h.code] || ""}</p>
              <div className="mt-2 flex flex-wrap gap-1.5"><Chip tone={h.score >= 70 ? "good" : undefined}>Score {h.score}</Chip>{!h.day && <Chip>Dark</Chip>}</div>
              <p className="mt-3 text-[12px] text-white/75">{cfg.tip(h)}</p>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Rain chance" icon={CloudRain} value={h.rain} unit="%" sub={d?.precipitation_probability_max?.[0] != null ? `Today's max ${d.precipitation_probability_max[0]}%` : ""} />
            <Stat label="Wind" icon={Wind} value={h.wind} unit="mph" sub={`from ${compass(h.windFrom)} · gusts ${h.gust}`} />
            {cfg.id === "hiking"
              ? <Stat label="Air quality" value={h.aqi} unit="AQI" sub={aqiWord(h.aqi)} accent={h.aqi != null && h.aqi <= 50} />
              : <Stat label="Today's high" icon={Thermometer} value={round(d?.temperature_2m_max?.[0])} unit="°F" sub={`Low ${round(d?.temperature_2m_min?.[0])}°F`} />}
            <Stat label="UV index" icon={Sun} value={h.uv} sub={`Today's max ${round(d?.uv_index_max?.[0], 1) ?? "—"}`} />
            <Stat label="Sunrise" value={clock(d?.sunrise?.[0])} />
            <Stat label="Sunset" icon={Sunset} value={clock(d?.sunset?.[0])} sub={cfg.id === "golf" && d?.sunset?.[0] ? `Last 18-hole tee time about ${clock(new Date(new Date(d.sunset[0]).getTime() - 4.5 * 36e5))}` : daylightLeft(d)} />
            {cfg.id === "hiking"
              ? <Stat label="Today's high" icon={Thermometer} value={round(d?.temperature_2m_max?.[0])} unit="°F" sub={`Low ${round(d?.temperature_2m_min?.[0])}°F`} />
              : <Stat label="Playable hours" value={m.hours.slice(0, 24).filter((x) => x.score >= 60).length} sub="Next 24 hours, score 60+" />}
            <Stat label="Max wind today" value={round(d?.wind_speed_10m_max?.[0])} unit="mph" />
          </div>

          <Card title="Next 48 hours" note={`How good each hour is for a ${cfg.noun} (0–100). Pick a bar to see that hour above.`}>
            <BarStrip values={m.hours.map((x) => x.score)} selected={sel} onSelect={setPick} good={(i) => m.hours[i].score >= 70}
              format={(v) => `${v}`} label="Score by hour"
              ticks={m.hours.map((x, i) => ({ i, t: x.t })).filter((x) => ["00", "06", "12", "18"].includes(x.t.slice(11, 13))).map(({ i, t }) => ({ i, label: t.slice(11, 13) === "00" ? dayLabel(t) : hourLabel(t) }))} />
          </Card>

          <Card title="This week">
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {(d?.time || []).map((t, i) => (
                <li key={t} className="tile flex flex-col items-center gap-0.5 rounded-2xl px-2 py-3 text-center">
                  <span className="text-[12px] font-semibold">{i === 0 ? "Today" : dayLabel(t)}</span>
                  <span className="faint h-8 text-[11px] leading-tight">{WEATHER[d.weather_code[i]] || ""}</span>
                  <span className="tabular text-[14px] font-semibold">{round(d.temperature_2m_max[i])}°<span className="faint font-normal"> / {round(d.temperature_2m_min[i])}°</span></span>
                  <span className="faint tabular text-[11px]">{d.precipitation_probability_max[i] ?? 0}% rain</span>
                </li>
              ))}
            </ul>
          </Card>
          <Sources>{cfg.sources}</Sources>
        </>
      )}
    </div>
  );
}

function daylightLeft(d) {
  const set = d?.sunset?.[0] && new Date(d.sunset[0]).getTime();
  if (!set) return "";
  const left = set - Date.now();
  if (left <= 0) return "Sun's down";
  const hrs = Math.floor(left / 36e5), mins = Math.round((left % 36e5) / 6e4);
  return `${hrs ? `${hrs}h ` : ""}${mins}m of daylight left`;
}
