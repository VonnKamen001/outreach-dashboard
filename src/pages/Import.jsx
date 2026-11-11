import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, Check, Download, Loader2, Search } from "lucide-react";
import { Avatar, Chip } from "../components/Card.jsx";
import { api } from "../lib/api.js";
import { useOutreach } from "../lib/data.jsx";

const RANGES = [
  { id: "3m", label: "3 months" }, { id: "6m", label: "6 months" },
  { id: "12m", label: "12 months" }, { id: "24m", label: "2 years" }, { id: "all", label: "All time" },
];
const MAX_SCAN = 3000;

export default function Import() {
  const { gmail, reload, emails } = useOutreach();
  const [range, setRange] = useState("12m");
  const [phase, setPhase] = useState("start"); // start | scanning | review | importing | done
  const [scanned, setScanned] = useState(0);
  const [estimate, setEstimate] = useState(0);
  const [found, setFound] = useState([]);
  const [picked, setPicked] = useState(new Set());
  const [view, setView] = useState("likely");
  const [q, setQ] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0, imported: 0 });
  const [error, setError] = useState("");
  const stop = useRef(false);

  const scan = async () => {
    setPhase("scanning"); setError(""); setScanned(0); stop.current = false;
    const byThread = new Map();
    let token = "", count = 0;
    try {
      do {
        const r = await api.importScan(range, token);
        setEstimate(r.estimate);
        for (const c of r.candidates) {
          const prev = byThread.get(c.threadId);
          // keep your earliest message in each conversation
          if (!prev || c.sentAt < prev.sentAt) byThread.set(c.threadId, c);
        }
        count += r.candidates.length;
        setScanned(count);
        token = r.nextPageToken || "";
      } while (token && !stop.current && count < MAX_SCAN);
    } catch (err) {
      setError(err.message);
    }
    const list = [...byThread.values()].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
    setFound(list);
    setPicked(new Set(list.filter((c) => c.likely && !c.imported).map((c) => c.threadId)));
    setPhase(list.length || !error ? "review" : "start");
  };

  const visible = useMemo(() => found.filter((c) =>
    (view === "all" || (view === "likely" ? c.likely : !c.likely)) &&
    `${c.name} ${c.to} ${c.firm} ${c.subject}`.toLowerCase().includes(q.toLowerCase())
  ), [found, view, q]);

  const toggle = (id) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const setMany = (on) => setPicked((s) => {
    const n = new Set(s);
    for (const c of visible) if (!c.imported) (on ? n.add(c.threadId) : n.delete(c.threadId));
    return n;
  });

  const runImport = async () => {
    const ids = [...picked];
    setPhase("importing"); setError("");
    setProgress({ done: 0, total: ids.length, imported: 0 });
    let imported = 0;
    for (let i = 0; i < ids.length; i += 15) {
      try {
        const r = await api.importSave(ids.slice(i, i + 15));
        imported += r.imported;
      } catch (err) {
        setError(err.message);
        break;
      }
      setProgress({ done: Math.min(i + 15, ids.length), total: ids.length, imported });
    }
    await reload();
    setPhase("done");
  };

  const clearImported = async () => {
    setError("");
    try { await api.importClear(); await reload(); setPhase("start"); } catch (err) { setError(err.message); }
  };

  const importedCount = emails.filter((e) => e.source === "gmail-import").length;
  const likelyCount = found.filter((c) => c.likely).length;

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="display text-[28px] leading-tight sm:text-[32px]">Import from Gmail</h1>
        <p className="muted text-[12px]">Finds networking and recruiting emails in your Sent folder. You choose what comes in.</p>
      </header>

      {!gmail?.connected ? (
        <div className="tile flex flex-wrap items-center justify-between gap-3 rounded-[18px] p-4">
          <p className="flex items-center gap-2 text-[13px]"><AlertTriangle size={15} className="text-[var(--warn)]" /> Connect Gmail first.</p>
          <Link to="/settings" className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white">Go to Settings</Link>
        </div>
      ) : phase === "start" || phase === "scanning" ? (
        <section className="tile flex flex-col gap-4 rounded-[20px] p-5">
          <div>
            <p className="text-[13px] font-medium">How far back should I look?</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {RANGES.map((r) => <Chip key={r.id} active={range === r.id} onClick={() => phase === "start" && setRange(r.id)}>{r.label}</Chip>)}
            </div>
          </div>
          <p className="muted text-[12px]">
            Only your Sent folder is read: who you wrote to, the subject, and the first line. Emails that look like outreach are pre-selected; personal, automated and group emails are not. Nothing is imported until you confirm.
          </p>
          {phase === "start" ? (
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={scan} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[13px] font-medium text-white transition hover:brightness-110">
                <Search size={14} /> Scan Sent mail
              </button>
              {importedCount > 0 && (
                <span className="faint text-[12px]">{importedCount} emails already imported · <button onClick={clearImported} className="underline hover:text-[var(--ink)]">remove all imported</button></span>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Read {scanned} sent emails{estimate > scanned ? ` of about ${estimate}` : ""}…</span>
                <button onClick={() => { stop.current = true; }} className="tile rounded-full px-3 py-1 text-[11px] font-medium">Stop and review</button>
              </div>
              <div className="track h-1.5 overflow-hidden rounded-full">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${estimate ? Math.min((scanned / estimate) * 100, 100) : 5}%` }} />
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-[12px] text-[var(--warn)]">{error}</p>}
        </section>
      ) : phase === "review" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              <Chip active={view === "likely"} onClick={() => setView("likely")}>Looks like outreach · {likelyCount}</Chip>
              <Chip active={view === "other"} onClick={() => setView("other")}>Everything else · {found.length - likelyCount}</Chip>
              <Chip active={view === "all"} onClick={() => setView("all")}>All · {found.length}</Chip>
            </div>
            <label className="tile flex items-center gap-2 rounded-full px-3 py-1.5">
              <Search size={13} className="faint" />
              <input id="import-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="w-32 bg-transparent text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            </label>
          </div>
          {error && <p role="alert" className="text-[12px] text-[var(--warn)]">Stopped early: {error}</p>}

          <div className="tile overflow-hidden rounded-[20px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--edge)] px-4 py-2.5 text-[11px]">
              <span className="muted">{visible.length} shown</span>
              <span className="flex gap-3">
                <button onClick={() => setMany(true)} className="font-medium hover:underline">Select shown</button>
                <button onClick={() => setMany(false)} className="font-medium hover:underline">Clear shown</button>
              </span>
            </div>
            <ul className="max-h-[55vh] overflow-y-auto">
              {visible.slice(0, 400).map((c) => {
                const on = picked.has(c.threadId);
                return (
                  <li key={c.threadId} className="border-t border-[var(--edge)] first:border-t-0">
                    <label className={`flex cursor-pointer items-start gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--tile)] ${c.imported ? "opacity-50" : ""}`}>
                      <input type="checkbox" checked={on || c.imported} disabled={c.imported} onChange={() => toggle(c.threadId)}
                        className="mt-1.5 h-4 w-4 shrink-0 accent-[#3d7cf5]" />
                      <Avatar name={c.name || c.to} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="truncate text-[12px] font-medium">{c.name || c.to}</span>
                          <span className="faint truncate text-[11px]">{[c.firm, c.to].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="block truncate text-[12px]">{c.subject}</span>
                        <span className="faint block truncate text-[11px]">{c.snippet}</span>
                      </span>
                      <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                        <span className="faint tabular text-[11px]">{new Date(c.sentAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] ${c.imported ? "tile" : c.likely ? "bg-accent/20" : "tile"}`}>{c.imported ? "Already imported" : c.reason}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
              {visible.length > 400 && <li className="faint px-4 py-3 text-center text-[11px]">Showing the first 400. Use the filter to narrow down.</li>}
              {!visible.length && <li className="faint px-4 py-10 text-center text-[12px]">Nothing here.</li>}
            </ul>
          </div>

          <div className="panel sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-[20px] p-3 pl-4">
            <span className="text-[12px]"><b className="tabular">{picked.size}</b> selected</span>
            <div className="flex gap-2">
              <button onClick={() => setPhase("start")} className="tile rounded-full px-3.5 py-2 text-[12px] font-medium">Back</button>
              <button onClick={runImport} disabled={!picked.size} className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-white transition hover:brightness-110 disabled:opacity-40">
                <Download size={13} /> Import {picked.size}
              </button>
            </div>
          </div>
        </>
      ) : (
        <section className="tile flex flex-col items-center gap-3 rounded-[20px] p-8 text-center">
          {phase === "importing" ? (
            <>
              <Loader2 size={20} className="animate-spin" />
              <p className="text-[13px]">Importing {progress.done} of {progress.total}, checking each conversation for replies…</p>
              <div className="track h-1.5 w-full max-w-sm overflow-hidden rounded-full">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
            </>
          ) : (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--good)]/20"><Check size={18} className="text-[var(--good)]" /></span>
              <p className="display text-[22px]">Imported {progress.imported} emails</p>
              {error && <p role="alert" className="text-[12px] text-[var(--warn)]">It stopped early: {error}. Run the scan again to pick up the rest.</p>}
              <p className="muted text-[12px]">Replies were checked as they came in, and new replies are picked up every hour.</p>
              <div className="flex gap-2">
                <Link to="/dashboard" className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-white">See the dashboard</Link>
                <button onClick={() => setPhase("start")} className="tile rounded-full px-4 py-2 text-[12px] font-medium">Scan again</button>
              </div>
            </motion.div>
          )}
        </section>
      )}
    </div>
  );
}
