import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Download, Percent, Search, UserPlus, Users } from "lucide-react";
import { Avatar, Chip, StatusPill } from "../components/Card.jsx";
import Empty from "../components/Empty.jsx";
import { useOutreach } from "../lib/data.jsx";
import { fmtHours, timeAgo } from "../lib/stats.js";

import { LinkedInMark, composeLink } from "../components/ContactDrawer.jsx";
import { STAGE_LABEL } from "../lib/stats.js";

const FILTERS = ["All", "Owe reply", "Follow up", "Sent", "Replied", "Call Scheduled", "Call Done", "Referral", "Closed"];

export default function Contacts() {
  const { contacts, stats, loading, openContact } = useOutreach();
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");

  const due = useMemo(() => new Set(stats.followUps.map((c) => c.email)), [stats.followUps]);
  const rows = useMemo(() => contacts.filter((c) =>
    (filter === "All" || (filter === "Follow up" ? due.has(c.email) : filter === "Owe reply" ? c.owe : c.stage === filter)) &&
    `${c.name} ${c.email} ${c.firm} ${c.role} ${c.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())
  ), [contacts, filter, q, due]);

  const tiles = [
    { icon: Users, label: "Contacts", value: stats.contacts },
    { icon: UserPlus, label: "New in 7 days", value: stats.newThisWeek },
    { icon: Percent, label: "Reply rate", value: `${Math.round(stats.replyRate * 100)}%` },
    { icon: Clock, label: "Typical reply time", value: fmtHours(stats.medianResponseHours) },
  ];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Contacts</h1>
          <p className="muted text-[12px]">Everyone you've emailed, from the dashboard or imported from Gmail</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="tile flex items-center gap-2 rounded-full px-3 py-1.5">
            <Search size={13} className="faint" />
            <input id="contact-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts" className="w-36 bg-transparent text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
          </label>
          <Link to="/import" className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:brightness-110"><Download size={13} /> Import from Gmail</Link>
        </div>
      </header>

      {loading ? <div className="tile h-64 animate-pulse rounded-[20px]" /> : !contacts.length ? <Empty /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((s, i) => (
              <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -3 }} className="tile rounded-[18px] p-3.5">
                <span className="tile grid h-7 w-7 place-items-center rounded-full"><s.icon size={13} /></span>
                <p className="faint mt-3 text-[11px]">{s.label}</p>
                <p className="display tabular text-[26px] leading-tight">{s.value}</p>
              </motion.div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {FILTERS.map((f) => (
                <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
                  {STAGE_LABEL[f] || f}
                  {f === "Follow up" && due.size > 0 && <span className="ml-1 rounded-full bg-accent px-1.5 text-[10px] text-white">{due.size}</span>}
                </Chip>
              ))}
            </div>
            <Link to="/pipeline" className="muted flex items-center gap-1 text-[11px] hover:text-[var(--ink)]">View pipeline <ArrowRight size={12} /></Link>
          </div>

          <div className="tile overflow-x-auto rounded-[20px]">
            <table className="w-full min-w-[760px] text-left text-[12px]">
              <thead>
                <tr className="faint text-[11px]">
                  {["Contact", "Last email", "Emails", "Status", "Reply time", "Source", ""].map((h) => (
                    <th key={h} className="px-3 py-3 font-normal first:pl-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <motion.tr key={c.email} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 20) * 0.02 }}
                    className="border-t border-[var(--edge)] transition-colors hover:bg-[var(--tile)]">
                    <td className="py-2.5 pl-4 pr-3">
                      <span className="flex items-center gap-2">
                      <button onClick={() => openContact(c.email)} className="flex items-center gap-2.5 text-left">
                        <Avatar name={c.name} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="faint truncate text-[11px]">{[c.firm, c.email].filter(Boolean).join(" · ")}</p>
                        </div>
                      </button>
                      {c.linkedin && <a href={c.linkedin} target="_blank" rel="noreferrer" aria-label={`${c.name} on LinkedIn`} className="opacity-80 hover:opacity-100"><LinkedInMark size={15} /></a>}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-3">
                      <p className="truncate">{c.lastSubject}</p>
                      <p className="faint tabular text-[11px]">{timeAgo(c.lastSentAt)}</p>
                    </td>
                    <td className="tabular px-3">{c.count}</td>
                    <td className="px-3"><span className="flex flex-col items-start gap-1"><StatusPill status={c.bounced ? "Bounced" : c.stage} />{c.owe && <StatusPill status="Owe" />}</span></td>
                    <td className="tabular muted px-3">{fmtHours(c.responseHours)}</td>
                    <td className="faint px-3">{c.source}</td>
                    <td className="px-3 pr-4 text-right">
                      <Link to={composeLink(c)} className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${due.has(c.email) ? "bg-accent text-white" : "tile"}`}>
                        {due.has(c.email) ? "Follow up" : "Email"}
                      </Link>
                    </td>
                  </motion.tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="faint px-4 py-10 text-center">No contacts match.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
