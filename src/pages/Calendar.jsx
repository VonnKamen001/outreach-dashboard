import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useOutreach } from "../lib/data.jsx";
import { fmtDate, googleCalendarUrl, todayYMD } from "../lib/stats.js";
import { api } from "../lib/api.js";

const TYPES = ["Deadline", "Info session", "Superday", "Interview", "Call", "Other"];
const LEGEND = [...TYPES, "Google"];
const DOT = { Deadline: "bg-[#f87171]", "Info session": "bg-[var(--p-strong-2)]", Superday: "bg-[var(--warn)]", Interview: "bg-[var(--good)]", Call: "bg-accent", Other: "bg-[var(--ink-soft)]", Google: "bg-[#c4b5fd]" };
const pad = (n) => String(n).padStart(2, "0");

export default function Calendar() {
  const { calendar, firmList, save, openContact, gmail } = useOutreach();
  const now = new Date();
  const [month, setMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selectedDay, setSelectedDay] = useState(todayYMD());
  const [form, setForm] = useState({ title: "", date: todayYMD(), time: "", type: "Deadline", firm: "", notes: "" });
  const [confirm, setConfirm] = useState(null);
  const today = todayYMD();

  const byDay = useMemo(() => {
    const m = new Map();
    for (const e of calendar) m.set(e.date, [...(m.get(e.date) || []), e]);
    return m;
  }, [calendar]);

  const first = new Date(month.y, month.m, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [...Array(startPad).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${month.y}-${pad(month.m + 1)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const shift = (d) => setMonth(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() }; });

  const upcoming = calendar.filter((e) => e.date >= today).slice(0, 12);
  const dayEvents = byDay.get(selectedDay) || [];

  const add = async (e) => {
    e.preventDefault();
    const r = await save("event", { action: "upsert", event: form }, `Added “${form.title}”`).catch(() => null);
    if (r) setForm({ ...form, title: "", notes: "", time: "" });
  };
  const remove = async (ev) => {
    await save("event", { action: "delete", event: { id: ev.id } }, "Removed").catch(() => {});
    setConfirm(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">Recruiting calendar</h1>
        <p className="muted text-[12px]">Deadlines, info sessions, superdays and calls. Firm deadlines, contact next steps{gmail?.calendar ? " and your Google Calendar" : ""} show up here automatically.</p>
      </header>
      {gmail?.connected && !gmail.calendar && (
        <div className="tile flex flex-wrap items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-[12px]">
          <span>See your Google Calendar here and send invites when you book calls.</span>
          <button onClick={() => api.connectGmail()} className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white">Reconnect Google</button>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section className="tile min-w-0 rounded-[20px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => shift(-1)} aria-label="Previous month" className="tile grid h-8 w-8 place-items-center rounded-full"><ChevronLeft size={14} /></button>
            <h2 className="display text-[20px]">{first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
            <button onClick={() => shift(1)} aria-label="Next month" className="tile grid h-8 w-8 place-items-center rounded-full"><ChevronRight size={14} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d} className="faint pb-1">{d}</span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`p${i}`} />;
              const evs = byDay.get(d) || [];
              const isToday = d === today, sel = d === selectedDay;
              return (
                <button key={d} onClick={() => { setSelectedDay(d); setForm((f) => ({ ...f, date: d })); }}
                  className={`flex aspect-square min-h-[42px] flex-col items-center justify-start gap-1 rounded-xl p-1 transition ${sel ? "ring-2 ring-accent" : ""} ${isToday ? "bg-accent/20" : "hover:bg-[var(--tile-hover)]"}`}>
                  <span className={`tabular text-[12px] ${isToday ? "font-semibold" : ""}`}>{Number(d.slice(8))}</span>
                  <span className="flex flex-wrap justify-center gap-0.5">{evs.slice(0, 4).map((e) => <i key={e.id} className={`h-1.5 w-1.5 rounded-full ${DOT[e.type] || DOT.Other}`} />)}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[10px]">
            {(gmail?.calendar ? LEGEND : TYPES).map((t) => <span key={t} className="faint flex items-center gap-1"><i className={`h-1.5 w-1.5 rounded-full ${DOT[t]}`} />{t === "Google" ? "Google Calendar" : t}</span>)}
          </div>

          <div className="mt-4 border-t border-[var(--edge)] pt-3">
            <p className="text-[12px] font-medium">{fmtDate(selectedDay, { weekday: "long", month: "long", day: "numeric" })}</p>
            {dayEvents.length ? <EventList events={dayEvents} confirm={confirm} setConfirm={setConfirm} remove={remove} openContact={openContact} /> : <p className="faint mt-1 text-[12px]">Nothing on this day.</p>}
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <form onSubmit={add} className="tile flex flex-col gap-2.5 rounded-[20px] p-4">
            <h2 className="text-[13px] font-medium">Add to calendar</h2>
            <input id="ev-title" aria-label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Evercore SA application due"
              className="tile rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input id="ev-date" aria-label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="tile rounded-xl px-3 py-2 text-[12px] outline-none" />
              <input id="ev-time" aria-label="Time (optional)" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="tile rounded-xl px-3 py-2 text-[12px] outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select id="ev-type" aria-label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="tile rounded-xl px-3 py-2 text-[12px] outline-none">
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <input id="ev-firm" aria-label="Firm" list="firm-names" value={form.firm} onChange={(e) => setForm({ ...form, firm: e.target.value })} placeholder="Firm (optional)"
                className="tile rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
              <datalist id="firm-names">{firmList.map((f) => <option key={f.name} value={f.name} />)}</datalist>
            </div>
            <button disabled={!form.title.trim() || !form.date} className="flex w-fit items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40"><Plus size={13} /> Add</button>
          </form>

          <section className="tile rounded-[20px] p-4">
            <h2 className="text-[13px] font-medium">Coming up</h2>
            {upcoming.length ? <EventList events={upcoming} showDate confirm={confirm} setConfirm={setConfirm} remove={remove} openContact={openContact} /> : <p className="faint mt-1 text-[12px]">Nothing scheduled yet.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function EventList({ events, showDate, confirm, setConfirm, remove, openContact }) {
  return (
    <ul className="mt-2 flex flex-col gap-1.5">
      {events.map((e) => (
        <li key={e.id} className="flex items-start gap-2.5 rounded-xl px-1 py-1.5 text-[12px]">
          <i className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[e.type] || DOT.Other}`} />
          <span className="min-w-0 flex-1">
            {e.contact ? <button onClick={() => openContact(e.contact)} className="block truncate text-left font-medium hover:underline">{e.title}</button> : <span className="block truncate font-medium">{e.title}</span>}
            <span className="faint block truncate text-[11px]">{[showDate && fmtDate(e.date), e.time, e.source === "google" ? "Google Calendar" : e.type, e.firm].filter(Boolean).join(" · ")}{e.source === "firm" || e.source === "contact" ? " · automatic" : ""}</span>
          </span>
          {e.source === "google" ? (
            e.link && <a href={e.link} target="_blank" rel="noreferrer" aria-label="Open in Google Calendar" title="Open in Google Calendar" className="faint shrink-0 hover:text-[var(--ink)]"><ExternalLink size={13} /></a>
          ) : (
            <a href={googleCalendarUrl(e)} target="_blank" rel="noreferrer" aria-label="Add to Google Calendar" title="Add to Google Calendar" className="faint shrink-0 hover:text-[var(--ink)]"><ExternalLink size={13} /></a>
          )}
          {e.source === "event" && (confirm === e.id ? (
            <span className="flex shrink-0 gap-1">
              <button onClick={() => remove(e)} className="rounded-full bg-[#f87171] px-2 text-[10px] text-white">Remove</button>
              <button onClick={() => setConfirm(null)} className="tile rounded-full px-2 text-[10px]">Keep</button>
            </span>
          ) : <button onClick={() => setConfirm(e.id)} aria-label="Remove" className="faint shrink-0 hover:text-[var(--ink)]"><Trash2 size={13} /></button>)}
        </li>
      ))}
    </ul>
  );
}
