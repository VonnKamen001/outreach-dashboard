import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Moon, Plus, Search, Sun } from "lucide-react";
import { NAV_GROUPS } from "../lib/nav.js";
import { useTheme } from "../lib/theme.js";
import { useLook } from "../lib/look.js";
import { useOutreach } from "../lib/data.jsx";
import WidgetRail from "./WidgetRail.jsx";
import CommandPalette from "./CommandPalette.jsx";
import ContactDrawer from "./ContactDrawer.jsx";
import ReplyDraft from "./ReplyDraft.jsx";
import Logo from "./Logo.jsx";

const ALL = NAV_GROUPS.flatMap((g) => g.items);

function NavItem({ to, label, icon: Icon, count, compact }) {
  return (
    <NavLink to={to} end className="relative block shrink-0 rounded-xl">
      {({ isActive }) => (
        <span className={`relative flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] font-medium transition ${isActive ? "" : "muted hover:text-[var(--ink)]"}`}>
          {isActive && compact && <motion.span layoutId="nav-active" className="tile absolute inset-0 rounded-xl" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <Icon size={15} className="relative" />
          <span className={`relative ${compact ? "" : "flex-1"}`}>{label}</span>
          {count > 0 && (
            <span className="relative grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">{count}</span>
          )}
        </span>
      )}
    </NavLink>
  );
}

// The sidebar highlight: when you change pages its leading edge shoots ahead and the trailing edge
// catches up, so it stretches between items instead of sliding as a block.
function NavPill({ navRef, pathname }) {
  const [pos, setPos] = useState(null);
  const prev = useRef(null);
  const place = () => {
    const nav = navRef.current;
    const el = nav?.querySelector('a[aria-current="page"]');
    if (!el) { setPos(null); return; }
    const top = el.offsetTop, bottom = nav.offsetHeight - (top + el.offsetHeight);
    const dir = prev.current == null ? "" : top > prev.current ? "going-down" : top < prev.current ? "going-up" : "";
    prev.current = top;
    setPos((p) => ({ top, bottom, dir, ready: p != null }));
  };
  useLayoutEffect(place, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ro = new ResizeObserver(() => place());
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!pos) return null;
  return <span aria-hidden className={`nav-pill ${pos.ready ? "is-ready" : ""} ${pos.dir}`} style={{ top: pos.top, bottom: pos.bottom }} />;
}

// Workspace look: a slim dark-green pill of icons down the left edge, labels on hover.
function IconRail({ pathname, counts, light, toggle, onLogout, initials }) {
  const railRef = useRef(null);
  return (
    <div className="ws-rail hidden lg:flex">
      <Link to="/" aria-label="Today" className="grid h-10 w-10 place-items-center text-white"><Logo size={22} /></Link>
      <span className="ws-sep" />
      <nav ref={railRef} aria-label="Main">
        <NavPill navRef={railRef} pathname={pathname} />
        {NAV_GROUPS.map((g, gi) => (
          <div key={g.label} className="contents">
            {gi > 0 && <span className="ws-sep" />}
            {g.items.map(({ to, label, icon: Icon, badge }) => (
              <NavLink key={to} to={to} end aria-label={label}>
                <Icon size={17} className="relative" />
                {counts[badge] > 0 && <span className="ws-dot" />}
                <span className="ws-tip">{label}{counts[badge] > 0 ? ` · ${counts[badge]}` : ""}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex flex-col items-center gap-1">
        <button onClick={toggle} className="ws-ico" aria-label={light ? "Dark mode" : "Light mode"}>
          {light ? <Moon size={16} /> : <Sun size={16} />}<span className="ws-tip">{light ? "Dark mode" : "Light mode"}</span>
        </button>
        {onLogout && (
          <button onClick={onLogout} className="ws-ico" aria-label="Log out"><LogOut size={16} /><span className="ws-tip">Log out</span></button>
        )}
        <span className="mt-1 grid h-9 w-9 place-items-center rounded-full bg-[var(--ws-mint)] text-[11px] font-semibold text-[#0f2a21]">{initials}</span>
      </div>
    </div>
  );
}

export default function Shell({ children, onLogout }) {
  const navRef = useRef(null);
  const look = useLook();
  const studio = look === "studio";
  const workspace = look === "workspace";
  const [light, toggle] = useTheme();
  const { pathname } = useLocation();
  const { stats, setPalette, toast, settings } = useOutreach();
  const parts = (settings?.name || "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0] || "";
  const initials = parts.length ? (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() : "·";
  const counts = { today: stats.owe.length + stats.followUps.length, owe: stats.owe.length };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPalette]);

  return (
    <div className="shell-wrap mx-auto flex min-h-screen max-w-[1560px] flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:gap-5 lg:p-6">
      {workspace && <IconRail pathname={pathname} counts={counts} light={light} toggle={toggle} onLogout={onLogout} initials={initials} />}
      {/* Sidebar (desktop) */}
      <aside className={`${workspace ? "!hidden" : ""} shell-sidebar panel sticky top-6 hidden max-h-[calc(100vh-3rem)] w-56 shrink-0 flex-col overflow-y-auto rounded-[26px] p-3 lg:flex`}>
        <div className="flex items-center gap-3 px-2 pb-4 pt-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-semibold text-white">{initials}</span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold">{first ? `${first}'s Outreach` : "Your Outreach"}</p>
            <p className="faint text-[11px]">Internship season</p>
          </div>
        </div>
        <nav ref={navRef} className="relative flex flex-col gap-3" aria-label="Main">
          <NavPill navRef={navRef} pathname={pathname} />
          {NAV_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="faint relative px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em]">{g.label}</p>
              <div className="flex flex-col gap-0.5">
                {g.items.map((n) => <NavItem key={n.to} {...n} count={counts[n.badge]} />)}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-0.5 pt-4">
          <button onClick={toggle} className="muted flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition hover:text-[var(--ink)]">
            {light ? <Moon size={15} /> : <Sun size={15} />} {studio ? (light ? "Dark mode" : "Light mode") : light ? "Smoky glass" : "Light glass"}
          </button>
          {onLogout && (
            <button onClick={onLogout} className="muted flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition hover:text-[var(--ink)]">
              <LogOut size={15} /> Log out
            </button>
          )}
        </div>
      </aside>

      {/* Top bar (phones/tablets) */}
      <header className="panel flex items-center gap-2 rounded-[22px] p-2 lg:hidden">
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto" aria-label="Main">
          {ALL.map((n) => <NavItem key={n.to} {...n} count={counts[n.badge]} compact />)}
        </nav>
        <button onClick={toggle} aria-label="Toggle theme" className="tile grid h-9 w-9 shrink-0 place-items-center rounded-full">
          {light ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </header>

      {/* Main column */}
      <main className="shell-main panel min-w-0 flex-1 rounded-[26px] p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <button onClick={() => setPalette(true)} className="tile flex min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 py-2 text-left text-[12px] sm:max-w-md">
            <Search size={14} className="faint shrink-0" />
            <span className="faint min-w-0 flex-1 truncate">Search people, firms, pages…</span>
            <kbd className="faint hidden rounded-md border border-[var(--edge)] px-1.5 text-[10px] sm:inline">⌘K</kbd>
          </button>
          <Link to="/compose" className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[12px] font-medium text-white shadow-[0_6px_20px_-6px_rgb(61_124_245/.8)] transition hover:brightness-110">
            <Plus size={14} /> New email
          </Link>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {!(workspace && pathname === "/") && <WidgetRail route={pathname} />}
      <CommandPalette />
      <ContactDrawer />
      <ReplyDraft />

      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
            className={`panel fixed inset-x-0 bottom-5 z-50 mx-auto w-fit max-w-[90vw] rounded-full px-4 py-2 text-[12px] ${toast.error ? "text-[var(--warn)]" : ""}`}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
