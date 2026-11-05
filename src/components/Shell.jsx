import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3, Columns3, Download, LayoutGrid, LifeBuoy, LogOut, Moon, PenLine, Settings, Sun, Users,
} from "lucide-react";
import { useTheme } from "../lib/theme.js";
import WidgetRail from "./WidgetRail.jsx";
import { useOutreach } from "../lib/data.jsx";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutGrid },
  { to: "/compose", label: "Compose", icon: PenLine },
  { to: "/contacts", label: "Contacts", icon: Users, badgeKey: "followUps" },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/import", label: "Import", icon: Download },
];

function NavItem({ to, label, icon: Icon, badge, compact }) {
  return (
    <NavLink to={to} end className="relative block shrink-0 rounded-xl">
      {({ isActive }) => (
        <span className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${isActive ? "" : "muted hover:text-[var(--ink)]"}`}>
          {isActive && (
            <motion.span layoutId="nav-active" className="tile absolute inset-0 rounded-xl" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
          )}
          <Icon size={15} className="relative" />
          <span className={`relative ${compact ? "" : "flex-1"}`}>{label}</span>
          {badge && !compact && (
            <span className="relative grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">{badge}</span>
          )}
        </span>
      )}
    </NavLink>
  );
}

export default function Shell({ children, onLogout }) {
  const [light, toggle] = useTheme();
  const { pathname } = useLocation();
  const { stats } = useOutreach();
  const badges = { followUps: stats.followUps.length || null };

  return (
    <div className="mx-auto flex min-h-screen max-w-[1500px] flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:gap-5 lg:p-6">
      {/* ── Sidebar (desktop) ── */}
      <aside className="panel sticky top-6 hidden h-[calc(100vh-3rem)] w-56 shrink-0 flex-col rounded-[26px] p-3 lg:flex">
        <div className="flex items-center gap-3 px-2 pb-5 pt-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-semibold text-white">VK</span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold">Vonn's Outreach</p>
            <p className="faint text-[11px]">Internship season</p>
          </div>
        </div>
        <nav className="flex flex-col gap-0.5" aria-label="Main">
          {NAV.map((n) => <NavItem key={n.to} {...n} badge={badges[n.badgeKey]} />)}
        </nav>
        <div className="mt-auto flex flex-col gap-0.5">
          <NavItem to="/settings" label="Settings" icon={Settings} />
          <button onClick={toggle} className="muted flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition hover:text-[var(--ink)]">
            {light ? <Moon size={15} /> : <Sun size={15} />} {light ? "Smoky glass" : "Light glass"}
          </button>
          {onLogout ? (
            <button onClick={onLogout} className="muted flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition hover:text-[var(--ink)]">
              <LogOut size={15} /> Log out
            </button>
          ) : (
            <span className="faint flex items-center gap-3 px-3 py-2 text-[13px] font-medium"><LifeBuoy size={15} /> Private on Netlify</span>
          )}
        </div>
      </aside>

      {/* ── Top bar (mobile/tablet) ── */}
      <header className="panel flex items-center gap-2 rounded-[22px] p-2 lg:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-white">VK</span>
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto" aria-label="Main">
          {[...NAV, { to: "/settings", label: "Settings", icon: Settings }].map((n) => <NavItem key={n.to} {...n} compact />)}
        </nav>
        <button onClick={toggle} aria-label="Toggle theme" className="tile grid h-9 w-9 shrink-0 place-items-center rounded-full">
          {light ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </header>

      {/* ── Main panel ── */}
      <main className="panel min-w-0 flex-1 rounded-[26px] p-4 sm:p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ── Floating widgets ── */}
      <WidgetRail />
    </div>
  );
}
