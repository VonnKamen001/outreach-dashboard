// Stock pitches: write a pitch in the 3-slide format (overview, comps, the call) and keep the finished deck.
import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FileText, Loader2, Plus, Presentation, Trash2, Upload, X } from "lucide-react";
import { api } from "../lib/api.js";

const BLANK = () => ({
  id: null, ticker: "", company: "", sector: "", call: "Long", price: "", target: "", horizon: "", status: "Draft",
  overview: "", thesis: ["", "", ""], comps: [{ name: "", ticker: "", evEbitda: "", pe: "", evRev: "" }],
  catalysts: "", risks: "", notes: "", deck: null,
});
const STATUS = ["Draft", "Ready", "Pitched"];
const n = (v) => { const x = Number(String(v ?? "").replace(/[$,%x\s]/gi, "")); return String(v ?? "").trim() !== "" && Number.isFinite(x) ? x : null; };
const median = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmtX = (v) => (v == null ? "—" : `${v.toFixed(1)}x`);
const mb = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

// Return if the call is right: long wins when price rises to target, short when it falls.
export const upside = (p) => {
  const price = n(p.price), target = n(p.target);
  if (!price || target == null) return null;
  return p.call === "Short" ? (price - target) / price : (target - price) / price;
};
// Rough speaking time at about 150 words a minute.
const words = (p) => [p.overview, ...p.thesis, p.catalysts, p.risks].join(" ").split(/\s+/).filter(Boolean).length;

export default function Pitches() {
  const [pitches, setPitches] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.pitches().then((r) => { setPitches(r.pitches); setDraft(r.pitches[0] ? withRows(r.pitches[0]) : BLANK()); })
      .catch((e) => { setError(e.message); setPitches([]); setDraft(BLANK()); });
  }, []);

  const open = (p) => {
    if (dirty && !window.confirm("You have unsaved changes. Leave this pitch anyway?")) return;
    setDraft(p ? withRows(p) : BLANK()); setDirty(false); setError("");
  };
  const edit = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); };

  const save = async () => {
    setBusy("save"); setError("");
    try {
      const r = await api.pitchAction("save", { pitch: { ...draft, thesis: draft.thesis, comps: draft.comps.filter((c) => c.name || c.ticker) } });
      setPitches(r.pitches); setDraft(withRows(r.pitch)); setDirty(false);
    } catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const remove = async () => {
    if (!draft.id || !window.confirm(`Delete the ${draft.ticker || draft.company} pitch${draft.deck ? " and its deck" : ""}?`)) return;
    setBusy("delete");
    try { const r = await api.pitchAction("delete", { id: draft.id }); setPitches(r.pitches); setDraft(r.pitches[0] ? withRows(r.pitches[0]) : BLANK()); setDirty(false); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const onDeck = (p) => { setPitches((all) => all.map((x) => (x.id === p.id ? p : x))); setDraft((d) => ({ ...d, deck: p.deck })); };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Stock pitches</h1>
          <p className="muted text-[12px]">Three slides, three minutes: the company, the comps, and your call. Keep the finished deck with it.</p>
        </div>
        <button onClick={() => open(null)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white">
          <Plus size={14} /> New pitch
        </button>
      </header>

      {pitches === null ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : (
        <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
          <PitchList pitches={pitches} current={draft?.id} onOpen={open} />
          {draft && (
            <div className="flex min-w-0 flex-col gap-4">
              <Editor p={draft} edit={edit} />
              <Deck p={draft} dirty={dirty} onChange={onDeck} />
              {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</p>}
              <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-full bg-[var(--panel)] px-3 py-2 shadow-[var(--shadow)]">
                <span className="faint pl-2 text-[11px]">{dirty ? "Unsaved changes" : draft.id ? "Saved" : "New pitch"}</span>
                <span className="flex gap-2">
                  {draft.id && <button onClick={remove} disabled={!!busy} className="tile inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"><Trash2 size={13} /> Delete</button>}
                  <button onClick={save} disabled={!!busy || (!dirty && draft.id)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
                    {busy === "save" && <Loader2 size={13} className="animate-spin" />} Save pitch
                  </button>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Always show 3 thesis lines and at least one comps row to type into.
function withRows(p) {
  const thesis = [...(p.thesis || []), "", "", ""].slice(0, 3);
  const comps = (p.comps?.length ? p.comps : [{}]).map((c) => ({ name: c.name || "", ticker: c.ticker || "", evEbitda: c.evEbitda ?? "", pe: c.pe ?? "", evRev: c.evRev ?? "" }));
  return { ...BLANK(), ...p, price: p.price ?? "", target: p.target ?? "", thesis, comps };
}

function PitchList({ pitches, current, onOpen }) {
  if (!pitches.length) {
    return <div className="tile faint grid place-items-center rounded-[20px] p-6 text-center text-[12px]"><span><Presentation size={18} className="mx-auto mb-2" />No pitches yet. Start one with New pitch.</span></div>;
  }
  return (
    <ul className="flex gap-2 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
      {pitches.map((p) => {
        const up = upside(p);
        return (
          <li key={p.id} className="min-w-[210px] xl:min-w-0">
            <button onClick={() => onOpen(p)} aria-current={p.id === current}
              className={`tile flex w-full flex-col gap-1 rounded-[16px] px-3.5 py-3 text-left transition ${p.id === current ? "ring-2 ring-[var(--p-strong)]" : "hover:bg-[var(--tile-hover)]"}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold">{p.ticker || "—"}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.call === "Short" ? "bg-[var(--p-ink)] text-white" : "bg-[var(--p-strong)] text-white"}`}>{p.call}</span>
              </span>
              <span className="muted truncate text-[12px]">{p.company || "Untitled"}</span>
              <span className="faint flex items-center justify-between text-[11px]">
                <span>{p.status}{p.deck ? " · deck" : ""}</span>
                {up != null && <span className="tabular font-medium text-[var(--ink)]">{up >= 0 ? "+" : ""}{Math.round(up * 100)}%</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const Field = ({ label, children, className = "" }) => (
  <label className={`flex min-w-0 flex-col gap-1 ${className}`}><span className="faint text-[11px]">{label}</span>{children}</label>
);
const inputCls = "tile min-w-0 rounded-xl px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-[var(--p-strong)]";
const Section = ({ n: num, title, note, children }) => (
  <section className="tile flex flex-col gap-3 rounded-[20px] p-4 sm:p-5">
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-[14px] font-medium">{num && <span className="mr-2 rounded-md bg-[var(--p-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-white">Slide {num}</span>}{title}</h2>
      {note && <span className="faint text-[11px]">{note}</span>}
    </div>
    {children}
  </section>
);

function Editor({ p, edit }) {
  const up = upside(p);
  const secs = Math.round((words(p) / 150) * 60);
  const comps = p.comps;
  const med = useMemo(() => ({ evEbitda: median(comps.map((c) => n(c.evEbitda))), pe: median(comps.map((c) => n(c.pe))), evRev: median(comps.map((c) => n(c.evRev))) }), [comps]);
  const setComp = (i, patch) => edit({ comps: comps.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <>
      <section className="widget-blue flex flex-col gap-4 rounded-[22px] p-5">
        <div className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)_minmax(0,0.8fr)]">
          <Field label={<span className="text-white/60">Ticker</span>}><input value={p.ticker} onChange={(e) => edit({ ticker: e.target.value.toUpperCase() })} placeholder="CRDO" maxLength={12} className="rounded-xl bg-white/10 px-3 py-2 text-[16px] font-semibold uppercase text-white outline-none placeholder:text-white/35" /></Field>
          <Field label={<span className="text-white/60">Company</span>}><input value={p.company} onChange={(e) => edit({ company: e.target.value })} placeholder="Company name" className="rounded-xl bg-white/10 px-3 py-2 text-[14px] text-white outline-none placeholder:text-white/35" /></Field>
          <Field label={<span className="text-white/60">Sector</span>}><input value={p.sector} onChange={(e) => edit({ sector: e.target.value })} placeholder="e.g. Semiconductors" className="rounded-xl bg-white/10 px-3 py-2 text-[14px] text-white outline-none placeholder:text-white/35" /></Field>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex rounded-full bg-white/10 p-1" role="radiogroup" aria-label="Position">
            {["Long", "Short"].map((c) => (
              <button key={c} role="radio" aria-checked={p.call === c} onClick={() => edit({ call: c })}
                className={`rounded-full px-4 py-1.5 text-[12px] font-semibold transition ${p.call === c ? "bg-white text-[var(--p-deep)]" : "text-white/70"}`}>{c}</button>
            ))}
          </div>
          <Field label={<span className="text-white/60">Price now ($)</span>} className="w-28"><input inputMode="decimal" value={p.price} onChange={(e) => edit({ price: e.target.value })} placeholder="42.10" className="rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none placeholder:text-white/35" /></Field>
          <Field label={<span className="text-white/60">Target ($)</span>} className="w-28"><input inputMode="decimal" value={p.target} onChange={(e) => edit({ target: e.target.value })} placeholder="55.00" className="rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none placeholder:text-white/35" /></Field>
          <Field label={<span className="text-white/60">By</span>} className="w-32"><input value={p.horizon} onChange={(e) => edit({ horizon: e.target.value })} placeholder="Q1 2027" className="rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none placeholder:text-white/35" /></Field>
          <span className="ml-auto text-right">
            <span className="block text-[10px] uppercase tracking-[0.14em] text-white/60">Return if right</span>
            <span className="tabular block text-[28px] font-semibold leading-none">{up == null ? "—" : `${up >= 0 ? "+" : ""}${(up * 100).toFixed(1)}%`}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3 text-[12px] text-white/75">
          <span className="flex items-center gap-1.5">Status
            <select value={p.status} onChange={(e) => edit({ status: e.target.value })} className="rounded-full bg-white/10 px-2.5 py-1 text-white outline-none">
              {STATUS.map((s) => <option key={s} className="text-black">{s}</option>)}
            </select>
          </span>
          <span className="flex min-w-[220px] flex-1 items-center gap-2">
            <span className="whitespace-nowrap">Speaking time ~{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} of 3:00</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><span className={`block h-full rounded-full ${secs > 180 ? "bg-[#ff9b9b]" : "bg-white"}`} style={{ width: `${Math.min(100, (secs / 180) * 100)}%` }} /></span>
          </span>
        </div>
      </section>

      <Section n={1} title="Company overview" note="What they do, how they make money, why now">
        <textarea value={p.overview} onChange={(e) => edit({ overview: e.target.value })} rows={4} placeholder="Two or three sentences a listener can repeat back." className={`${inputCls} resize-y leading-relaxed`} />
      </Section>

      <Section n={2} title="Comparable companies (CCA)" note="Peers' multiples, and where your stock sits">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[12px]">
            <thead><tr className="faint text-left text-[11px]"><th className="pb-2 font-normal">Company</th><th className="pb-2 font-normal">Ticker</th><th className="pb-2 font-normal">EV/EBITDA</th><th className="pb-2 font-normal">P/E</th><th className="pb-2 font-normal">EV/Revenue</th><th /></tr></thead>
            <tbody>
              {comps.map((c, i) => (
                <tr key={i}>
                  {[["name", "Peer name", "w-full"], ["ticker", "TICK", "w-20"], ["evEbitda", "15.0", "w-20"], ["pe", "22.0", "w-20"], ["evRev", "4.5", "w-20"]].map(([k, ph, w]) => (
                    <td key={k} className="pb-1.5 pr-1.5"><input value={c[k]} onChange={(e) => setComp(i, { [k]: k === "ticker" ? e.target.value.toUpperCase() : e.target.value })} placeholder={ph}
                      inputMode={["name", "ticker"].includes(k) ? undefined : "decimal"} className={`${inputCls} ${w} py-1.5`} /></td>
                  ))}
                  <td className="pb-1.5"><button onClick={() => edit({ comps: comps.length > 1 ? comps.filter((_, j) => j !== i) : [{ name: "", ticker: "", evEbitda: "", pe: "", evRev: "" }] })} aria-label="Remove row" className="faint grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--tile-hover)]"><X size={13} /></button></td>
                </tr>
              ))}
              <tr className="border-t border-[var(--edge)] font-semibold"><td className="pt-2">Peer median</td><td /><td className="tabular pt-2">{fmtX(med.evEbitda)}</td><td className="tabular pt-2">{fmtX(med.pe)}</td><td className="tabular pt-2">{fmtX(med.evRev)}</td><td /></tr>
            </tbody>
          </table>
        </div>
        {comps.length < 8 && <button onClick={() => edit({ comps: [...comps, { name: "", ticker: "", evEbitda: "", pe: "", evRev: "" }] })} className="tile inline-flex w-fit items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"><Plus size={13} /> Add a peer</button>}
      </Section>

      <Section n={3} title={`The call: ${p.call.toLowerCase()} ${p.ticker || "the stock"}`} note="Three reasons, what moves it, what could go wrong">
        <div className="flex flex-col gap-2">
          {p.thesis.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--p-deep)] text-[11px] font-semibold text-white">{i + 1}</span>
              <input value={t} onChange={(e) => edit({ thesis: p.thesis.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={["The main reason it's mispriced", "A second reason", "A third reason"][i]} className={`${inputCls} flex-1`} />
            </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Catalysts (what makes the market notice)"><textarea value={p.catalysts} onChange={(e) => edit({ catalysts: e.target.value })} rows={3} className={`${inputCls} resize-y`} /></Field>
          <Field label="Risks (and why you're still right)"><textarea value={p.risks} onChange={(e) => edit({ risks: e.target.value })} rows={3} className={`${inputCls} resize-y`} /></Field>
        </div>
      </Section>

      <Section title="Notes" note="Q&A prep, sources, feedback after you pitched">
        <textarea value={p.notes} onChange={(e) => edit({ notes: e.target.value })} rows={3} className={`${inputCls} resize-y`} />
      </Section>
    </>
  );
}

function Deck({ p, dirty, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    setBusy(true); setError("");
    try { onChange((await api.uploadDeck(p.id, file)).pitch); }
    catch (e) { setError(e.message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const remove = async () => {
    if (!window.confirm("Remove this deck?")) return;
    setBusy(true);
    try { onChange((await api.removeDeck(p.id)).pitch); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Section title="Deck" note="PDF or PowerPoint, up to 5 MB">
      {!p.id ? <p className="faint text-[12px]">Save the pitch first, then add its deck here.</p> : p.deck ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--p-deep)] text-white"><FileText size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{p.deck.name}</span>
            <span className="faint text-[11px]">{p.deck.kind.toUpperCase()} · {mb(p.deck.size)} · added {new Date(p.deck.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          </span>
          <a href={api.deckUrl(p.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-[var(--p-deep)] px-3.5 py-1.5 text-[12px] font-semibold text-white">{p.deck.kind === "pdf" ? "Open" : "Download"} <ExternalLink size={12} /></a>
          <button onClick={() => input.current?.click()} disabled={busy} className="tile rounded-full px-3 py-1.5 text-[12px] font-medium">Replace</button>
          <button onClick={remove} disabled={busy} className="tile rounded-full px-3 py-1.5 text-[12px] font-medium">Remove</button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
          className={`flex flex-col items-center gap-1.5 rounded-[16px] border-2 border-dashed px-4 py-7 text-center transition ${drag ? "border-[var(--p-strong)] bg-[color-mix(in_srgb,var(--p-strong)_8%,transparent)]" : "border-[var(--edge)] hover:border-[var(--p-strong)]"}`}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
          <span className="text-[13px] font-medium">{busy ? "Uploading…" : "Drop your deck here or click to choose"}</span>
          <span className="faint text-[11px]">Export your slides as PDF so they open right in the browser</span>
        </button>
      )}
      {dirty && p.id && <p className="faint text-[11px]">The deck saves on its own; the fields above still need Save pitch.</p>}
      {error && <p className="text-[12px] text-red-600">{error}</p>}
      <input ref={input} type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </Section>
  );
}
