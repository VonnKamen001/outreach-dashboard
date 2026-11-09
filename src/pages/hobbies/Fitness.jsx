// Running & gym: log runs and workouts; weekly totals, streak, and personal bests. Saved with your dashboard.
import { useMemo, useState } from "react";
import { Dumbbell, Flame, Footprints, Plus, Timer, Trash2, Trophy } from "lucide-react";
import { Card, HobbyHeader, Problem, Skeleton, Stat } from "../../components/hobby/Kit.jsx";
import { useHobbyData } from "../../lib/hobbyStore.js";

const TYPES = ["Run", "Gym", "Bike", "Swim", "Hike", "Other"];
const DAY = 864e5;
const today = () => new Date().toLocaleDateString("en-CA");
const dayMs = (d) => new Date(`${d}T12:00`).getTime();
const weekStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const pace = (mi, min) => (mi && min ? `${Math.floor(min / mi)}:${String(Math.round(((min / mi) % 1) * 60)).padStart(2, "0")}/mi` : "—");
const input = "tile min-w-0 rounded-xl px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-[var(--p-strong)]";

export default function Fitness() {
  const [saved, save, error] = useHobbyData("fitness", { log: [], weeklyGoal: 15 });
  const [form, setForm] = useState({ date: today(), type: "Run", miles: "", minutes: "", note: "" });
  const log = useMemo(() => [...(saved?.log || [])].sort((a, b) => b.date.localeCompare(a.date)), [saved]);

  const s = useMemo(() => {
    const now = Date.now(), wk = weekStart(now);
    const thisWeek = log.filter((x) => dayMs(x.date) >= wk);
    const runs = log.filter((x) => x.type === "Run" && x.miles);
    const days = new Set(log.map((x) => x.date));
    let streak = 0, d = new Date(); if (!days.has(d.toLocaleDateString("en-CA"))) d = new Date(now - DAY);
    while (days.has(d.toLocaleDateString("en-CA"))) { streak++; d = new Date(d.getTime() - DAY); }
    const weeks = Array.from({ length: 8 }, (_, k) => {
      const start = wk - (7 - k) * 7 * DAY;
      const items = log.filter((x) => { const t = dayMs(x.date); return t >= start && t < start + 7 * DAY; });
      return { start, miles: items.reduce((a, x) => a + (Number(x.miles) || 0), 0), count: items.length };
    });
    const longest = runs.reduce((a, x) => (Number(x.miles) > (Number(a?.miles) || 0) ? x : a), null);
    const fastest = runs.filter((x) => x.minutes && x.miles >= 1).reduce((a, x) => (!a || x.minutes / x.miles < a.minutes / a.miles ? x : a), null);
    return { weekMiles: thisWeek.reduce((a, x) => a + (Number(x.miles) || 0), 0), weekCount: thisWeek.length, weekMinutes: thisWeek.reduce((a, x) => a + (Number(x.minutes) || 0), 0), streak, weeks, longest, fastest };
  }, [log]);

  const add = (e) => {
    e.preventDefault();
    if (!form.date || (!form.miles && !form.minutes)) return;
    const entry = { id: Math.random().toString(36).slice(2, 10), date: form.date, type: form.type, miles: form.miles ? Number(form.miles) : null, minutes: form.minutes ? Number(form.minutes) : null, note: form.note.trim().slice(0, 120) };
    save({ log: [entry, ...(saved.log || [])].slice(0, 400) });
    setForm((f) => ({ ...f, miles: "", minutes: "", note: "" }));
  };
  const remove = (id) => save({ log: saved.log.filter((x) => x.id !== id) });
  const goal = saved?.weeklyGoal || 15;
  const maxW = Math.max(goal, ...s.weeks.map((w) => w.miles), 1);

  if (!saved) return <Skeleton h={420} />;
  return (
    <div className="flex flex-col gap-4">
      <HobbyHeader title="Running & gym" subtitle="Log it, watch the weeks stack up" />
      {error && <Problem>{error}</Problem>}

      <section className="widget-blue grid gap-5 rounded-[24px] p-5 sm:grid-cols-[1.1fr_1fr] sm:p-6">
        <div>
          <p className="text-[12px] text-white/70">This week</p>
          <p className="tabular text-[52px] font-semibold leading-none">{s.weekMiles.toFixed(1)}<span className="ml-1 text-[16px] font-normal text-white/65">of {goal} mi</span></p>
          <span className="mt-3 block h-2 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-white" style={{ width: `${Math.min(100, (s.weekMiles / goal) * 100)}%` }} /></span>
          <p className="mt-2 text-[12px] text-white/70">{s.weekCount} {s.weekCount === 1 ? "workout" : "workouts"} · {Math.round(s.weekMinutes)} minutes
            <label className="ml-2 inline-flex items-center gap-1">· goal <input type="number" min="1" max="200" value={goal} onChange={(e) => save({ weeklyGoal: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} className="w-12 rounded-md bg-white/10 px-1 text-white outline-none" /> mi</label></p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[[Flame, "Day streak", s.streak], [Trophy, "Longest run", s.longest ? `${s.longest.miles} mi` : "—"], [Timer, "Fastest pace", s.fastest ? pace(s.fastest.miles, s.fastest.minutes) : "—"], [Footprints, "Logged", log.length]].map(([I, k, v]) => (
            <span key={k} className="rounded-2xl bg-white/10 px-3 py-2.5"><span className="flex items-center gap-1.5 text-[10px] text-white/60"><I size={11} />{k}</span><span className="tabular block text-[20px] font-semibold">{v}</span></span>
          ))}
        </div>
      </section>

      <Card title="Log a workout">
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[150px_120px_100px_100px_minmax(0,1fr)_auto]">
          <input type="date" value={form.date} max={today()} onChange={(e) => setForm({ ...form, date: e.target.value })} className={input} aria-label="Date" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={input} aria-label="Type">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <input inputMode="decimal" value={form.miles} onChange={(e) => setForm({ ...form, miles: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Miles" className={input} aria-label="Miles" />
          <input inputMode="numeric" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value.replace(/\D/g, "") })} placeholder="Minutes" className={input} aria-label="Minutes" />
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note (route, lift, how it felt)" maxLength={120} className={input} aria-label="Note" />
          <button disabled={!form.miles && !form.minutes} className="inline-flex items-center justify-center gap-1 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-40"><Plus size={13} /> Add</button>
        </form>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card title="Last 8 weeks" note="Miles per week; the line is your goal">
          <div className="relative flex items-end gap-2" style={{ height: 160 }}>
            <span className="absolute inset-x-0 border-t border-dashed border-[var(--p-strong)]" style={{ bottom: `${(goal / maxW) * 100}%` }} />
            {s.weeks.map((w, i) => (
              <div key={w.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="tabular text-[10px] font-semibold">{w.miles ? w.miles.toFixed(0) : ""}</span>
                <span className={`w-full rounded-t-md ${i === 7 ? "bg-[var(--p-deep)]" : "bg-[color-mix(in_srgb,var(--p-strong)_55%,transparent)]"}`} style={{ height: `${Math.max(2, (w.miles / maxW) * 100)}%` }} />
                <span className="faint text-[9px]">{new Date(w.start).toLocaleDateString("en-US", { month: "numeric", day: "numeric" })}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Recent" note={log.length ? `${log.length} logged` : "Nothing logged yet"}>
          <ul className="flex max-h-[260px] flex-col overflow-y-auto">
            {log.slice(0, 40).map((x) => (
              <li key={x.id} className="group flex items-center gap-3 border-b border-[var(--edge)] py-2 text-[12px] last:border-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--p-deep)] text-white">{x.type === "Gym" ? <Dumbbell size={14} /> : <Footprints size={14} />}</span>
                <span className="min-w-0 flex-1"><span className="block font-medium">{x.type}{x.miles ? ` · ${x.miles} mi` : ""}{x.minutes ? ` · ${x.minutes} min` : ""}{x.type === "Run" && x.miles && x.minutes ? ` · ${pace(x.miles, x.minutes)}` : ""}</span><span className="faint block truncate">{new Date(`${x.date}T12:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}{x.note ? ` · ${x.note}` : ""}</span></span>
                <button onClick={() => remove(x.id)} aria-label="Delete entry" className="faint opacity-0 transition group-hover:opacity-100 focus:opacity-100"><Trash2 size={13} /></button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Runs this month" value={log.filter((x) => x.type === "Run" && x.date.slice(0, 7) === today().slice(0, 7)).length} />
        <Stat label="Gym sessions this month" value={log.filter((x) => x.type === "Gym" && x.date.slice(0, 7) === today().slice(0, 7)).length} />
        <Stat label="Miles this month" value={log.filter((x) => x.date.slice(0, 7) === today().slice(0, 7)).reduce((a, x) => a + (Number(x.miles) || 0), 0).toFixed(1)} />
        <Stat label="Avg run" value={(() => { const r = log.filter((x) => x.type === "Run" && x.miles); return r.length ? (r.reduce((a, x) => a + x.miles, 0) / r.length).toFixed(1) : null; })()} unit="mi" />
      </div>
    </div>
  );
}
