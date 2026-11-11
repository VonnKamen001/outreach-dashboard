import Skeleton from "../components/Skeleton.jsx";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Building2, ChevronDown, MapPin, Plus, Search } from "lucide-react";
import { Avatar, Chip, StatusPill } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { TIERS } from "../lib/firms.js";
import { fmtDate } from "../lib/stats.js";

export default function Firms() {
  const { firmList, loading, save } = useOutreach();
  const [tier, setTier] = useState("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(() => decodeURIComponent((window.location.hash || "").slice(1)) || null);
  const [adding, setAdding] = useState("");

  useEffect(() => {
    if (!open) return;
    document.getElementById(`firm-${open}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [open]);

  const shown = useMemo(() => firmList.filter((f) =>
    (tier === "All" || (tier === "Not set" ? !f.tier : f.tier === tier)) && f.name.toLowerCase().includes(q.toLowerCase())), [firmList, tier, q]);
  const tiersPresent = ["All", ...TIERS.filter((t) => firmList.some((f) => f.tier === t)), ...(firmList.some((f) => !f.tier) ? ["Not set"] : [])];

  const addFirm = async (e) => {
    e.preventDefault();
    if (!adding.trim()) return;
    await save("firm", { name: adding.trim(), changes: { notes: "" } }, `Added ${adding.trim()}`).catch(() => {});
    setOpen(adding.trim()); setAdding("");
  };

  const covered = firmList.filter((f) => f.contacts > 0).length;
  const withReply = firmList.filter((f) => f.replied > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Firms</h1>
          <p className="muted text-[12px]">{covered} firms contacted · a way in at {withReply} of them</p>
        </div>
        <form onSubmit={addFirm} className="flex items-center gap-2">
          <label htmlFor="add-firm" className="sr-only">Add a target firm</label>
          <input id="add-firm" value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add a target firm"
            className="tile w-40 rounded-full px-3 py-1.5 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
          <button className="tile grid h-8 w-8 place-items-center rounded-full" aria-label="Add firm"><Plus size={14} /></button>
        </form>
      </header>

      {loading ? <Skeleton className="h-64" /> : !firmList.length ? <Empty title="No firms yet" note="Firms fill in from the people you email. You can also add firms you want to target." compact /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">{tiersPresent.map((t) => <Chip key={t} active={tier === t} onClick={() => setTier(t)}>{t}</Chip>)}</div>
            <label className="tile flex items-center gap-2 rounded-full px-3 py-1.5">
              <Search size={13} className="faint" />
              <input id="firm-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a firm" className="w-28 bg-transparent text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {shown.map((f, i) => <FirmCard key={f.name} f={f} i={i} open={open === f.name} toggle={() => setOpen(open === f.name ? null : f.name)} />)}
          </div>
        </>
      )}
    </div>
  );
}

function FirmCard({ f, i, open, toggle }) {
  const { save, openContact } = useOutreach();
  const [form, setForm] = useState({ tier: f.tier, offices: f.offices.join(", "), deadline: f.deadline, notes: f.notes });
  const [dirty, setDirty] = useState(false);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setDirty(true); };
  const submit = async () => {
    await save("firm", { name: f.name, changes: form }, `Saved ${f.name}`).catch(() => {});
    setDirty(false);
  };
  const cold = f.contacts > 0 && f.replied === 0;

  return (
    <motion.section id={`firm-${f.name}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}
      className={`tile flex flex-col rounded-[20px] p-4 ${open ? "md:col-span-2" : ""}`}>
      <button onClick={toggle} className="flex items-start gap-3 text-left" aria-expanded={open}>
        <span className="tile grid h-10 w-10 shrink-0 place-items-center rounded-xl"><Building2 size={16} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-medium">{f.name}</span>
            {f.tier && <span className="tile rounded-full px-2 py-0.5 text-[10px]">{f.tier}</span>}
            {cold && <span className="rounded-full bg-[var(--warn)]/20 px-2 py-0.5 text-[10px]">No way in yet</span>}
          </span>
          <span className="faint mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px]">
            {f.offices.length > 0 && <span className="flex items-center gap-1"><MapPin size={10} />{f.offices.join(", ")}</span>}
            {f.deadline && <span>Deadline {fmtDate(f.deadline, { month: "short", day: "numeric", year: "numeric" })}</span>}
          </span>
        </span>
        <ChevronDown size={15} className={`faint mt-1 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[["Contacts", f.contacts], ["Reply rate", `${f.replyRate}%`], ["Calls", f.calls]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[var(--edge)] py-2"><p className="display tabular text-[20px] leading-none">{v}</p><p className="faint mt-1 text-[10px]">{k}</p></div>
        ))}
      </div>

      {f.warmest && (
        <button onClick={() => openContact(f.warmest.email)} className="mt-3 flex items-center gap-2.5 rounded-xl px-1 py-1 text-left hover:bg-[var(--tile)]">
          <Avatar name={f.warmest.name} size={26} />
          <span className="min-w-0 flex-1"><span className="faint block text-[10px]">Warmest contact</span><span className="block truncate text-[12px] font-medium">{f.warmest.name}{f.warmest.role ? ` · ${f.warmest.role}` : ""}</span></span>
          <StatusPill status={f.warmest.stage} />
        </button>
      )}

      {open && (
        <div className="mt-4 grid gap-4 border-t border-[var(--edge)] pt-4 lg:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <label htmlFor={`tier-${f.name}`} className="flex flex-col gap-1">
                <span className="faint text-[11px]">Tier</span>
                <select id={`tier-${f.name}`} value={form.tier} onChange={set("tier")} className="tile rounded-xl px-3 py-2 text-[12px] outline-none">
                  <option value="">Not set</option>{TIERS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label htmlFor={`dl-${f.name}`} className="flex flex-col gap-1">
                <span className="faint text-[11px]">Application deadline</span>
                <input id={`dl-${f.name}`} type="date" value={form.deadline} onChange={set("deadline")} className="tile rounded-xl px-3 py-2 text-[12px] outline-none" />
              </label>
            </div>
            <label htmlFor={`off-${f.name}`} className="flex flex-col gap-1">
              <span className="faint text-[11px]">Offices you're targeting</span>
              <input id={`off-${f.name}`} value={form.offices} onChange={set("offices")} placeholder="San Diego, Los Angeles, Irvine"
                className="tile rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            </label>
            <label htmlFor={`notes-${f.name}`} className="flex flex-col gap-1">
              <span className="faint text-[11px]">Notes</span>
              <textarea id={`notes-${f.name}`} rows={3} value={form.notes} onChange={set("notes")} placeholder="Groups, recruiting process, who referred you…"
                className="tile resize-y rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
            </label>
            <button onClick={submit} disabled={!dirty} className="w-fit rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">Save</button>
          </div>
          <div>
            <p className="faint mb-1.5 text-[11px]">People here ({f.people.length})</p>
            <ul className="flex flex-col">
              {f.people.map((p) => (
                <li key={p.email}>
                  <button onClick={() => openContact(p.email)} className="flex w-full items-center gap-2.5 rounded-xl px-1 py-1.5 text-left hover:bg-[var(--tile)]">
                    <Avatar name={p.name} size={24} />
                    <span className="min-w-0 flex-1 truncate text-[12px]">{p.name}<span className="faint">{p.role ? ` · ${p.role}` : ""}</span></span>
                    <StatusPill status={p.bounced ? "Bounced" : p.stage} />
                  </button>
                </li>
              ))}
              {!f.people.length && <li className="faint text-[12px]">Nobody yet. Find someone here to email.</li>}
            </ul>
          </div>
        </div>
      )}
    </motion.section>
  );
}
