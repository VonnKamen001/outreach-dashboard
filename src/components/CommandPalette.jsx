// ⌘K search across people, firms and pages.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, CornerDownLeft, Search } from "lucide-react";
import { useOutreach } from "../lib/data.jsx";
import { Avatar } from "./Card.jsx";
import { NAV_GROUPS } from "../lib/nav.js";

export default function CommandPalette() {
  const { palette, setPalette, contacts, firmList, openContact } = useOutreach();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef(null);

  useEffect(() => { if (palette) { setQ(""); setI(0); setTimeout(() => input.current?.focus(), 30); } }, [palette]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const pages = NAV_GROUPS.flatMap((g) => g.items).filter((p) => !s || p.label.toLowerCase().includes(s))
      .map((p) => ({ kind: "page", key: p.to, label: p.label, sub: "Go to page", icon: p.icon, run: () => navigate(p.to) }));
    if (!s) return pages;
    const people = contacts.filter((c) => `${c.name} ${c.email} ${c.firm} ${c.tags.join(" ")}`.toLowerCase().includes(s)).slice(0, 8)
      .map((c) => ({ kind: "person", key: c.email, label: c.name, sub: [c.firm, c.email].filter(Boolean).join(" · "), name: c.name, run: () => openContact(c.email) }));
    const firms = firmList.filter((f) => f.name.toLowerCase().includes(s)).slice(0, 5)
      .map((f) => ({ kind: "firm", key: `firm-${f.name}`, label: f.name, sub: `${f.contacts} contacts${f.tier ? ` · ${f.tier}` : ""}`, icon: Building2, run: () => navigate(`/firms#${encodeURIComponent(f.name)}`) }));
    return [...people, ...firms, ...pages];
  }, [q, contacts, firmList, navigate, openContact]);

  const choose = (r) => { setPalette(false); r?.run(); };
  const onKey = (e) => {
    if (e.key === "Escape") setPalette(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(results[i]); }
  };

  return (
    <AnimatePresence>
      {palette && (
        <motion.div className="fixed inset-0 z-50 grid place-items-start bg-black/30 px-4 pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setPalette(false)}>
          <motion.div role="dialog" aria-label="Search" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}
            className="panel mx-auto w-full max-w-lg overflow-hidden rounded-[22px]">
            <label className="flex items-center gap-3 border-b border-[var(--edge)] px-4 py-3">
              <Search size={16} className="faint" />
              <input id="palette-search" ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={onKey}
                placeholder="Search people, firms, pages…" className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--ink-faint)]" />
              <kbd className="faint rounded-md border border-[var(--edge)] px-1.5 text-[10px]">esc</kbd>
            </label>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {results.map((r, idx) => (
                <li key={r.key}>
                  <button onMouseEnter={() => setI(idx)} onClick={() => choose(r)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${idx === i ? "tile" : ""}`}>
                    {r.kind === "person" ? <Avatar name={r.name} size={26} /> : <span className="tile grid h-[26px] w-[26px] place-items-center rounded-full"><r.icon size={13} /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{r.label}</span>
                      <span className="faint block truncate text-[11px]">{r.sub}</span>
                    </span>
                    {idx === i && <CornerDownLeft size={13} className="faint" />}
                  </button>
                </li>
              ))}
              {!results.length && <li className="faint px-3 py-8 text-center text-[12px]">No matches for “{q}”.</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
