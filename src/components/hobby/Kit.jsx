import LoadingSkeleton from "../Skeleton.jsx";
// Shared pieces for the Hobbies pages: header with a place picker, stat tiles, an hourly bar strip,
// a line chart with a "now" marker, and source notes.
import { useId } from "react";
import { AlertTriangle, ChevronDown, RefreshCw } from "lucide-react";

export function HobbyHeader({ title, subtitle, places, place, onPlace, onRefresh, loading, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">{title}</h1>
        {subtitle && <p className="muted text-[12px]">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {places && (
          <label className="tile relative flex items-center rounded-full pl-3.5 pr-8 text-[12px] font-medium">
            <span className="sr-only">Pick a place</span>
            <select value={place} onChange={(e) => onPlace(e.target.value)} className="appearance-none bg-transparent py-2 outline-none">
              {places.map((p) => <option key={p.id} value={p.id} className="text-black">{p.name}</option>)}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3" />
          </label>
        )}
        {onRefresh && (
          <button onClick={onRefresh} disabled={loading} className="tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium">
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        )}
      </div>
    </header>
  );
}

export function Stat({ label, value, unit, sub, icon: Icon, accent }) {
  return (
    <div className="tile flex min-w-0 flex-col gap-0.5 rounded-[18px] px-4 py-3">
      <span className="faint flex items-center gap-1.5 text-[11px]">{Icon && <Icon size={12} />}{label}</span>
      <span className={`tabular text-[22px] font-semibold leading-tight ${accent ? "text-[var(--p-strong)]" : ""}`}>
        {value ?? "—"}{unit && value != null && <span className="faint ml-1 text-[12px] font-normal">{unit}</span>}
      </span>
      {sub && <span className="faint truncate text-[11px]">{sub}</span>}
    </div>
  );
}

export function Card({ title, note, right, children, className = "" }) {
  return (
    <section className={`tile rounded-[22px] p-4 sm:p-5 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[14px] font-medium">{title}</h2>}
            {note && <p className="faint text-[11px]">{note}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

// Hourly bars. ticks: [{i, label}] under the bars; good(i) brightens a bar; selected index is white.
export function BarStrip({ values, ticks = [], selected, onSelect, good, format = (v) => v, height = 72, label = "Hourly values" }) {
  const max = Math.max(...values.filter((v) => v != null), 0.01);
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }} role="listbox" aria-label={label}>
        {values.map((v, i) => (
          <button key={i} role="option" aria-selected={selected === i} aria-label={`${ticks.find((t) => t.i === i)?.label || `Hour ${i}`}: ${format(v)}`}
            onClick={() => onSelect?.(i)} title={format(v)}
            className={`relative flex-1 rounded-t-[4px] transition ${selected === i ? "bg-[var(--ink)]" : good?.(i) ? "bg-[var(--p-strong)]" : "bg-[color-mix(in_srgb,var(--p-strong)_38%,transparent)]"} hover:opacity-80`}
            style={{ height: `${Math.max(4, ((v ?? 0) / max) * 100)}%` }}>
            {selected === i && <span className="tabular absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-semibold">{format(v)}</span>}
          </button>
        ))}
      </div>
      <div className="faint relative mt-1 h-4 text-[9px]">
        {ticks.map((t) => <span key={t.i} className="absolute -translate-x-1/2" style={{ left: `${((t.i + 0.5) / values.length) * 100}%` }}>{t.label}</span>)}
      </div>
    </div>
  );
}

// Smooth line with filled area. points: numbers (null skipped). now: index of the "now" dot. marks: [{i, label}].
export function LineArea({ points, now, height = 150, marks = [], ticks = [], format = (v) => v }) {
  const id = useId();
  const W = 600, H = height, pad = 10;
  const vals = points.map((v) => (v == null ? null : v));
  const real = vals.filter((v) => v != null);
  if (real.length < 2) return <div className="faint grid place-items-center text-[12px]" style={{ height }}>No data</div>;
  const lo = Math.min(...real), hi = Math.max(...real), span = hi - lo || 1;
  const x = (i) => (i / (vals.length - 1)) * W;
  const y = (v) => pad + (1 - (v - lo) / span) * (H - pad * 2);
  let d = "";
  vals.forEach((v, i) => { if (v == null) return; d += `${d ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; });
  const area = `${d}L${x(vals.length - 1)},${H}L0,${H}Z`;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden>
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--p-strong)" stopOpacity=".28" /><stop offset="1" stopColor="var(--p-strong)" stopOpacity="0" /></linearGradient></defs>
        <path d={area} fill={`url(#${id})`} />
        <path d={d} fill="none" stroke="var(--p-strong)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {now != null && vals[now] != null && <line x1={x(now)} x2={x(now)} y1="0" y2={H} stroke="var(--ink-faint)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
      </svg>
      {now != null && vals[now] != null && (
        <span className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--p-strong)] bg-white shadow" style={{ left: `${(x(now) / W) * 100}%`, top: y(vals[now]) * (height / H) }} />
      )}
      {marks.map((m) => vals[m.i] != null && (
        <span key={m.i} className="faint tabular absolute -translate-x-1/2 whitespace-nowrap text-[9px]" style={{ left: `${(x(m.i) / W) * 100}%`, top: Math.max(0, y(vals[m.i]) - 16) }}>{m.label ?? format(vals[m.i])}</span>
      ))}
      {ticks.length > 0 && (
        <div className="faint relative mt-1 h-4 text-[9px]">
          {ticks.map((t) => <span key={t.i} className="absolute -translate-x-1/2" style={{ left: `${(x(t.i) / W) * 100}%` }}>{t.label}</span>)}
        </div>
      )}
    </div>
  );
}

// Chips sit on the navy hero cards by default; pass light for white cards.
export function Chip({ children, tone, light }) {
  const cls = light
    ? (tone === "good" ? "bg-emerald-500/15 text-emerald-700" : "bg-[var(--tile-hover)]")
    : (tone === "good" ? "bg-emerald-400/25 text-emerald-100" : tone === "warn" ? "bg-amber-400/25 text-amber-100" : "bg-white/15 text-white");
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
}

export function Problem({ children }) {
  return <p className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{children}</p>;
}

export function Sources({ children }) {
  return <p className="faint text-[11px] leading-relaxed">{children}</p>;
}

export const Skeleton = ({ h = 320 }) => <LoadingSkeleton label="Loading hobby data" style={{ minHeight: h }} />;
