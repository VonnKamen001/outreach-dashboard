// Stock deck: a watchlist of up to 9 stocks with live TradingView charts (one big, the rest as cards),
// plus a Pitch decks tab for your pitch decks with a viewer, the call at a glance, and optional notes.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, ExternalLink, FileText, Loader2, Maximize2, Plus, Presentation, Trash2, Upload, X } from "lucide-react";
import { api } from "../lib/api.js";
import TradingView, { tvSymbolUrl } from "../components/TradingView.jsx";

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

const TABS = [{ id: "watch", label: "Stock deck" }, { id: "pitches", label: "Pitch decks" }];

export default function StockDeck() {
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem("deckTab") || "watch"; } catch { return "watch"; } });
  const pick = (t) => { setTab(t); try { sessionStorage.setItem("deckTab", t); } catch {} };
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Stock deck</h1>
          <p className="muted text-[12px]">Stocks you're following, live, plus your pitch decks.</p>
        </div>
        <div className="tile flex rounded-full p-1" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => pick(t.id)}
              className={`rounded-full px-4 py-1.5 text-[12px] font-semibold transition ${tab === t.id ? "bg-[var(--p-deep)] text-white" : "muted"}`}>{t.label}</button>
          ))}
        </div>
      </header>
      {tab === "watch" ? <Watchlist /> : <PitchDecks />}
    </div>
  );
}

/* ───────────── watchlist ───────────── */

// list "stocks" or "crypto" (crypto tickers like BTC become COINBASE:BTCUSD so the charts load)
export function Watchlist({ list = "stocks" }) {
  const crypto = list === "crypto";
  const noun = crypto ? "coins" : "stocks";
  const [items, setItems] = useState(null);
  const [focus, setFocus] = useState(null);
  const [ticker, setTicker] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const big = useRef(null);

  useEffect(() => {
    api.watchlist(list).then((r) => { setItems(r.items); setFocus(r.items[0]?.ticker || null); }).catch((e) => { setError(e.message); setItems([]); });
  }, []);

  const act = async (action, extra) => {
    setBusy(true); setError("");
    try { const r = await api.watchAction(action, extra, list); setItems(r.items); return r.items; }
    catch (e) { setError(e.message); return null; } finally { setBusy(false); }
  };
  const add = async (e) => {
    e.preventDefault();
    if (!ticker.trim()) return;
    let t = ticker.trim().toUpperCase().replace(/\s+/g, "");
    if (crypto && !t.includes(":")) t = `COINBASE:${t.replace(/[-/]?(USDT?|USD)$/, "")}USD`;
    const next = await act("add", { ticker: t, note });
    if (next) { setFocus(next[0].ticker); setTicker(""); setNote(""); }
  };
  const remove = async (t) => {
    const next = await act("remove", { ticker: t });
    if (next && focus === t) setFocus(next[0]?.ticker || null);
  };
  const show = (t) => { setFocus(t); big.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const current = items?.find((x) => x.ticker === focus);
  const full = (items?.length || 0) >= 9;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={add} className="tile flex flex-col gap-2 rounded-[20px] p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder={crypto ? "COIN (BTC, ETH…)" : "TICKER"} maxLength={24} aria-label="Ticker" spellCheck={false}
            className={`${inputCls} font-semibold uppercase sm:w-36`} />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why you're watching it (optional)" maxLength={160} aria-label="Why you're watching it" className={`${inputCls} flex-1`} />
          <button disabled={busy || !ticker.trim() || full} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--p-deep)] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-40">
            {busy && <Loader2 size={13} className="animate-spin" />} Add to deck
          </button>
        </div>
        <p className="faint text-[11px]">{full ? `Your deck is full (9 ${noun}). Remove one to add another.` : crypto ? "Charts are live from TradingView (Coinbase prices). Type BTC, ETH, SOL… or EXCHANGE:PAIR like BINANCE:BTCUSDT. Up to 9 coins." : "Charts are live from TradingView and can be slightly delayed. Up to 9 stocks. Use EXCHANGE:TICKER (like NASDAQ:CRDO) if a chart doesn't load."}</p>
        {error && <p className="text-[12px] text-red-600">{error}</p>}
      </form>

      {items === null ? <div className="tile h-[520px] animate-pulse rounded-[22px]" /> : !items.length ? (
        <div className="tile faint grid h-56 place-items-center rounded-[22px] text-center text-[13px]">
          <span><Presentation size={22} className="mx-auto mb-2" />{crypto ? "Add a coin above, like BTC or ETH." : "Add a ticker above to start your deck."}</span>
        </div>
      ) : (
        <>
          {current && (
            <section ref={big} className="tile scroll-mt-24 overflow-hidden rounded-[22px]">
              <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold">{current.ticker}</p>
                  <p className="faint flex items-center gap-1.5 text-[11px]"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live from TradingView · quotes can be slightly delayed{current.note ? <> · <span className="muted">{current.note}</span></> : null}</p>
                </div>
                <a href={tvSymbolUrl(current.ticker)} target="_blank" rel="noreferrer" className="muted inline-flex items-center gap-1 text-[12px] font-medium hover:underline">Full quote <ArrowUpRight size={13} /></a>
              </div>
              <div className="px-2 sm:px-3"><TradingView kind="info" symbol={current.ticker} height={180} /></div>
              <div className="px-2 pb-3 sm:px-3"><TradingView kind="chart" symbol={current.ticker} height={440} /></div>
            </section>
          )}
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((it) => {
              const on = it.ticker === focus;
              return (
                <li key={it.ticker} className={`tile flex flex-col overflow-hidden rounded-[20px] transition ${on ? "ring-2 ring-[var(--p-strong)]" : ""}`}>
                  <div className="flex items-start justify-between gap-2 px-4 pt-3.5">
                    <span className="min-w-0">
                      <span className="block text-[14px] font-semibold">{it.ticker}</span>
                      <span className="faint block truncate text-[11px]">{it.note || "On your watchlist"}</span>
                    </span>
                    <button onClick={() => remove(it.ticker)} disabled={busy} className="faint text-[11px] hover:text-[var(--ink)]">Remove</button>
                  </div>
                  <div className="px-1"><TradingView kind="mini" symbol={it.ticker} height={200} /></div>
                  <div className="mt-auto flex gap-2 px-4 pb-3.5">
                    <button onClick={() => show(it.ticker)} disabled={on}
                      className={`rounded-full px-3 py-1.5 text-[12px] font-medium ${on ? "bg-[var(--p-strong)] text-white" : "tile hover:bg-[var(--tile-hover)]"}`}>{on ? "Showing above" : "Open big chart"}</button>
                    <a href={tvSymbolUrl(it.ticker)} target="_blank" rel="noreferrer" className="tile inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium hover:bg-[var(--tile-hover)]">Research <ArrowUpRight size={12} /></a>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/* ───────────── pitch decks ───────────── */

function PitchDecks() {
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
    if (dirty && !window.confirm("You have unsaved changes. Leave this deck anyway?")) return;
    setDraft(p ? withRows(p) : BLANK()); setDirty(false); setError("");
  };
  const edit = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); };

  // Saves the details; returns the saved pitch so a deck can be attached to a brand-new one.
  const save = async () => {
    setBusy("save"); setError("");
    try {
      const r = await api.pitchAction("save", { pitch: { ...draft, comps: draft.comps.filter((c) => c.name || c.ticker) } });
      setPitches(r.pitches); setDraft((d) => ({ ...withRows(r.pitch), deck: r.pitch.deck ?? d.deck })); setDirty(false);
      return r.pitch;
    } catch (e) { setError(e.message); return null; } finally { setBusy(""); }
  };
  const remove = async () => {
    if (!draft.id || !window.confirm(`Delete ${draft.ticker || draft.company}${draft.deck ? " and its deck" : ""}?`)) return;
    setBusy("delete");
    try { const r = await api.pitchAction("delete", { id: draft.id }); setPitches(r.pitches); setDraft(r.pitches[0] ? withRows(r.pitches[0]) : BLANK()); setDirty(false); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const onDeck = (p) => { setPitches((all) => all.map((x) => (x.id === p.id ? { ...x, deck: p.deck } : x))); setDraft((d) => ({ ...d, deck: p.deck })); };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="muted text-[12px]">Your pitch decks, with the call and target next to each one.</p>
        <button onClick={() => open(null)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-2 text-[12px] font-semibold text-white">
          <Plus size={14} /> New pitch deck
        </button>
      </div>

      {pitches === null ? <div className="tile aspect-video animate-pulse rounded-[20px]" /> : (
        <>
          <Shelf pitches={pitches} current={draft?.id} onOpen={open} />
          {draft && (
            <>
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
                <Viewer p={draft} save={save} canSave={Boolean(draft.ticker || draft.company)} onChange={onDeck} />
                <Snapshot p={draft} edit={edit} />
              </div>
              {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</p>}
              <details className="group tile rounded-[20px]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
                  <span>
                    <span className="block text-[14px] font-medium">Pitch notes</span>
                    <span className="faint text-[11px]">Optional: what you'd say for each slide, comps, catalysts and risks</span>
                  </span>
                  <ChevronDown size={16} className="faint transition group-open:rotate-180" />
                </summary>
                <div className="flex flex-col gap-4 px-3 pb-3 sm:px-4 sm:pb-4"><Notes p={draft} edit={edit} /></div>
              </details>
              <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-full bg-[var(--panel)] px-3 py-2 shadow-[var(--shadow)]">
                <span className="faint pl-2 text-[11px]">{dirty ? "Unsaved changes" : draft.id ? "Saved" : "New pitch deck: add a ticker, then upload"}</span>
                <span className="flex gap-2">
                  {draft.id && <button onClick={remove} disabled={!!busy} className="tile inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"><Trash2 size={13} /> Delete</button>}
                  <button onClick={save} disabled={!!busy || (!dirty && draft.id)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--p-deep)] px-4 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
                    {busy === "save" && <Loader2 size={13} className="animate-spin" />} Save
                  </button>
                </span>
              </div>
            </>
          )}
        </>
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

function Shelf({ pitches, current, onOpen }) {
  if (!pitches.length) return null;
  return (
    <ul className="flex gap-2.5 overflow-x-auto pb-1">
      {pitches.map((p) => {
        const up = upside(p);
        return (
          <li key={p.id} className="w-[200px] shrink-0">
            <button onClick={() => onOpen(p)} aria-current={p.id === current}
              className={`tile flex w-full items-center gap-3 rounded-[16px] p-2.5 text-left transition ${p.id === current ? "ring-2 ring-[var(--p-strong)]" : "hover:bg-[var(--tile-hover)]"}`}>
              <span className={`grid h-11 w-14 shrink-0 place-items-center rounded-lg text-[11px] font-bold text-white ${p.deck ? "bg-[var(--p-deep)]" : "bg-[var(--p-deep)]/40"}`}>{p.ticker || "—"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium">{p.company || "Untitled"}</span>
                <span className="faint flex items-center gap-1.5 text-[11px]">
                  <span className={p.call === "Short" ? "" : "text-[var(--p-strong)]"}>{p.call}</span>
                  {up != null && <span className="tabular">{up >= 0 ? "+" : ""}{Math.round(up * 100)}%</span>}
                  {!p.deck && <span>· no deck</span>}
                </span>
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
      <h2 className="text-[14px] font-medium">{num && <span className="mr-2 whitespace-nowrap rounded-md bg-[var(--p-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-white">Slide {num}</span>}{title}</h2>
      {note && <span className="faint hidden text-[11px] sm:inline">{note}</span>}
    </div>
    {children}
  </section>
);

function Notes({ p, edit }) {
  const comps = p.comps;
  const med = useMemo(() => ({ evEbitda: median(comps.map((c) => n(c.evEbitda))), pe: median(comps.map((c) => n(c.pe))), evRev: median(comps.map((c) => n(c.evRev))) }), [comps]);
  const setComp = (i, patch) => edit({ comps: comps.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <>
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

// The deck itself, as big as the page allows. PDFs show right here; PowerPoints download.
function Viewer({ p, save, canSave, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const url = p.id && p.deck ? api.deckUrl(p.id) : null;

  const upload = async (file) => {
    if (!file) return;
    setError("");
    let id = p.id;
    if (!id) {
      if (!canSave) { setError("Add a ticker or company on the right first."); return; }
      id = (await save())?.id;
      if (!id) return;
    }
    setBusy(true);
    try { onChange((await api.uploadDeck(id, file)).pitch); }
    catch (e) { setError(e.message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const remove = async () => {
    if (!window.confirm("Remove this deck file? The ticker and notes stay.")) return;
    setBusy(true);
    try { onChange((await api.removeDeck(p.id)).pitch); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="tile flex min-w-0 flex-col overflow-hidden rounded-[22px]">
      {p.deck ? (
        <>
          <div className="flex flex-wrap items-center gap-3 border-b border-[var(--edge)] px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--p-deep)] text-white"><FileText size={16} /></span>
            <span className="min-w-0 flex-1 basis-[60%] sm:basis-auto">
              <span className="block truncate text-[13px] font-medium">{p.deck.name}</span>
              <span className="faint text-[11px]">{p.deck.kind.toUpperCase()} · {mb(p.deck.size)} · added {new Date(p.deck.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
            </span>
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-[var(--p-deep)] px-3.5 py-1.5 text-[12px] font-semibold text-white">
              {p.deck.kind === "pdf" ? <><Maximize2 size={12} /> Full screen</> : <>Download <ExternalLink size={12} /></>}
            </a>
            <button onClick={() => input.current?.click()} disabled={busy} className="tile rounded-full px-3 py-1.5 text-[12px] font-medium">Replace</button>
            <button onClick={remove} disabled={busy} className="tile rounded-full px-3 py-1.5 text-[12px] font-medium">Remove</button>
          </div>
          {p.deck.kind === "pdf" ? (
            <iframe key={url} src={`${url}#view=FitH&toolbar=0`} title={`${p.ticker || "Stock"} deck`} className="aspect-[16/10] w-full bg-[#525659]" />
          ) : (
            <div className="grid aspect-[16/10] place-items-center bg-[var(--p-deep)] p-6 text-center text-white">
              <span className="flex max-w-sm flex-col items-center gap-2">
                <Presentation size={30} />
                <span className="text-[15px] font-medium">{p.deck.name}</span>
                <span className="text-[12px] text-white/70">PowerPoint files can't be shown in the browser. Download it to present, or upload a PDF export to see the slides here.</span>
              </span>
            </div>
          )}
        </>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
          className={`m-3 grid aspect-[16/10] place-items-center rounded-[18px] border-2 border-dashed text-center transition ${drag ? "border-[var(--p-strong)] bg-[color-mix(in_srgb,var(--p-strong)_8%,transparent)]" : "border-[var(--edge)] hover:border-[var(--p-strong)]"}`}>
          <span className="flex flex-col items-center gap-2 px-6">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--p-deep)] text-white">{busy ? <Loader2 size={22} className="animate-spin" /> : <Upload size={22} />}</span>
            <span className="text-[16px] font-medium">{busy ? "Uploading…" : "Drop your stock deck here"}</span>
            <span className="faint text-[12px]">or click to choose · PDF or PowerPoint, up to 5 MB · PDFs show right here</span>
          </span>
        </button>
      )}
      {error && <p className="px-4 pb-3 text-[12px] text-red-600">{error}</p>}
      <input ref={input} type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </section>
  );
}

// Side panel: the call at a glance.
function Snapshot({ p, edit }) {
  const up = upside(p);
  const secs = Math.round((words(p) / 150) * 60);
  const darkInput = "w-full min-w-0 rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none placeholder:text-white/35 focus:ring-2 focus:ring-white/40";
  const label = (t) => <span className="text-[10px] uppercase tracking-[0.12em] text-white/55">{t}</span>;
  return (
    <aside className="widget-blue flex flex-col gap-3 rounded-[22px] p-4">
      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2">
        <label className="flex flex-col gap-1">{label("Ticker")}<input value={p.ticker} onChange={(e) => edit({ ticker: e.target.value.toUpperCase() })} placeholder="CRDO" maxLength={12} className={`${darkInput} text-[15px] font-semibold uppercase`} /></label>
        <label className="flex flex-col gap-1">{label("Company")}<input value={p.company} onChange={(e) => edit({ company: e.target.value })} placeholder="Company name" className={darkInput} /></label>
      </div>
      <label className="flex flex-col gap-1">{label("Sector")}<input value={p.sector} onChange={(e) => edit({ sector: e.target.value })} placeholder="e.g. Semiconductors" className={darkInput} /></label>
      <div className="flex rounded-full bg-white/10 p-1" role="radiogroup" aria-label="Position">
        {["Long", "Short"].map((c) => (
          <button key={c} role="radio" aria-checked={p.call === c} onClick={() => edit({ call: c })}
            className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold transition ${p.call === c ? "bg-white text-[var(--p-deep)]" : "text-white/70"}`}>{c}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1">{label("Price")}<input inputMode="decimal" value={p.price} onChange={(e) => edit({ price: e.target.value })} placeholder="42.10" className={darkInput} /></label>
        <label className="flex flex-col gap-1">{label("Target")}<input inputMode="decimal" value={p.target} onChange={(e) => edit({ target: e.target.value })} placeholder="55" className={darkInput} /></label>
        <label className="flex flex-col gap-1">{label("By")}<input value={p.horizon} onChange={(e) => edit({ horizon: e.target.value })} placeholder="Q1 '27" className={darkInput} /></label>
      </div>
      <div className="rounded-2xl bg-white/10 p-3">
        {label("Return if right")}
        <p className="tabular text-[32px] font-semibold leading-tight">{up == null ? "—" : `${up >= 0 ? "+" : ""}${(up * 100).toFixed(1)}%`}</p>
        <p className="text-[11px] text-white/60">{up == null ? "Add a price and target" : `${p.call} ${p.ticker || "the stock"}${p.horizon ? ` by ${p.horizon}` : ""}`}</p>
      </div>
      <label className="flex items-center justify-between gap-2 text-[12px] text-white/75">Status
        <select value={p.status} onChange={(e) => edit({ status: e.target.value })} className="rounded-full bg-white/10 px-2.5 py-1 text-white outline-none">
          {STATUS.map((x) => <option key={x} className="text-black">{x}</option>)}
        </select>
      </label>
      {secs > 0 && (
        <div className="text-[11px] text-white/65">
          <span className="flex justify-between"><span>Speaking time from notes</span><span className="tabular">~{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} / 3:00</span></span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/15"><span className={`block h-full rounded-full ${secs > 180 ? "bg-[#ff9b9b]" : "bg-white"}`} style={{ width: `${Math.min(100, (secs / 180) * 100)}%` }} /></span>
        </div>
      )}
    </aside>
  );
}
