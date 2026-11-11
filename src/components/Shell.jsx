import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BarChart3, Bell, Building2, CalendarDays, Columns3, Compass, CircleHelp, Download, FileText, Inbox, LogOut, Moon, Plus, Search, Send, Settings, Sun, Sunrise, Trophy, Users, Zap } from "lucide-react";
import { hobbyPath, myHobbies } from "../lib/hobbies.js";
import { NAV_GROUPS } from "../lib/nav.js";
import { useTheme } from "../lib/theme.js";
import { useLook } from "../lib/look.js";
import { useOutreach } from "../lib/data.jsx";
import WidgetRail from "./WidgetRail.jsx";
import CommandPalette from "./CommandPalette.jsx";
import ContactDrawer from "./ContactDrawer.jsx";
import ReplyDraft from "./ReplyDraft.jsx";
import PageBoundary from "./PageBoundary.jsx";
import Logo from "./Logo.jsx";
import Toast from "./Toast.jsx";
import Shortcuts from "./Shortcuts.jsx";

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

// Workspace look, top bar: brand, the main pages as tabs, and quick controls on the right.
// The white tab highlight stretches sideways: its leading edge runs ahead and the trailing edge catches up.
const TOP_TABS = [
  { to: "/dashboard", label: "Overview", icon: Sunrise, badge: "today" },
  { to: "/replies", label: "Replies", icon: Inbox, badge: "owe" },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/firms", label: "Firms", icon: Building2 },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/automation", label: "Automation", icon: Zap },
];

function TabPill({ navRef, pathname }) {
  const [pos, setPos] = useState(null);
  const prev = useRef(null);
  const place = () => {
    const nav = navRef.current;
    const el = nav?.querySelector('a[aria-current="page"]');
    if (!el) { setPos(null); prev.current = null; return; }
    const left = el.offsetLeft, right = nav.scrollWidth - (left + el.offsetWidth);
    const dir = prev.current == null ? "" : left > prev.current ? "going-right" : left < prev.current ? "going-left" : "";
    prev.current = left;
    setPos((p) => ({ left, right, dir, ready: p != null }));
  };
  useLayoutEffect(place, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ro = new ResizeObserver(() => place());
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!pos) return null;
  return <span aria-hidden className={`tab-pill ${pos.ready ? "is-ready" : ""} ${pos.dir}`} style={{ left: pos.left, right: pos.right }} />;
}

function TopBar({ pathname, counts, light, toggle, onLogout, initials, first }) {
  const tabsRef = useRef(null);
  const needs = counts.today || 0;
  return (
    <header className="ws-top hidden lg:flex">
      <Link to="/dashboard" className="flex shrink-0 items-center gap-2.5 pr-2">
        <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-white text-[var(--p-deep)]"><Logo size={20} /></span>
        <span className="leading-tight">
          <span className="block text-[14px] font-semibold text-white">{first ? `${first}'s Outreach` : "Outreach"}</span>
          <span className="block text-[10.5px] text-white/55">Internship season</span>
        </span>
      </Link>
      <nav ref={tabsRef} className="ws-tabs" aria-label="Main">
        <TabPill navRef={tabsRef} pathname={pathname} />
        {TOP_TABS.map(({ to, label, icon: Icon, badge }) => (
          <NavLink key={to} to={to} end title={label}>
            <Icon size={14} className="shrink-0" />
            <span className="hidden xl:inline">{label}</span>
            {counts[badge] > 0 && <span className="ws-count">{counts[badge]}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <button onClick={toggle} className="ws-top-ico" aria-label={light ? "Dark mode" : "Light mode"} title={light ? "Dark mode" : "Light mode"}>
          {light ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <Link to="/replies" className="ws-top-ico relative" aria-label={`${needs} things need you`} title={`${needs} things need you`}>
          <Bell size={16} />{needs > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--p-warm)] ring-2 ring-[var(--ws-rail)]" />}
        </Link>
        {onLogout && <button onClick={onLogout} className="ws-top-ico" aria-label="Log out" title="Log out"><LogOut size={16} /></button>}
        <Link to="/settings" aria-label="Settings" className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-[var(--ws-mint)] text-[11px] font-semibold text-[var(--p-deep)] ring-2 ring-white/20">{initials}</Link>
      </div>
    </header>
  );
}

// Workspace look, left rail: quick actions.
const QUICK = [
  { to: "/compose", label: "New email", icon: Plus, primary: true },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { to: "/templates", label: "Templates", icon: FileText },
  { to: "/compose?template=", label: "Write from a template", icon: Send, hidden: true },
  { to: "/import", label: "Import from Gmail", icon: Download },
  { to: "/settings", label: "Settings", icon: Settings },
];

function QuickRail({ onSearch, onShortcuts }) {
  return (
    <div className="ws-rail hidden lg:flex" aria-label="Quick actions">
      <button onClick={onSearch} className="ws-ico" aria-label="Search">
        <Search size={16} /><span className="ws-tip">Search · ⌘K</span>
      </button>
      {QUICK.filter((q) => !q.hidden).map(({ to, label, icon: Icon, primary }, i) => (
        <Fragment key={to}>
          <NavLink to={to} end aria-label={label} className={primary ? "ws-primary" : undefined}>
            <Icon size={16} /><span className="ws-tip">{label}</span>
          </NavLink>
          {i === 1 && <HobbiesFlyout />}
        </Fragment>
      ))}
      <button type="button" onClick={onShortcuts} className="ws-ico" aria-label="Keyboard shortcuts">
        <CircleHelp size={16} /><span className="ws-tip">Keyboard shortcuts · ?</span>
      </button>
    </div>
  );
}

// Hobbies: hover or click the icon and your hobbies slide out beside the bar.
function HobbiesFlyout() {
  const { settings } = useOutreach();
  const { pathname } = useLocation();
  const mine = myHobbies(settings);
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const pinned = useRef(false);
  const timer = useRef(null);
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const here = pathname.startsWith("/hobbies");
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  const hide = () => { clearTimeout(timer.current); pinned.current = false; setOpen(false); };

  useEffect(hide, [pathname]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (wrapper.current?.contains(document.activeElement)) trigger.current?.focus();
      hide();
    };
    const onPointer = (event) => { if (!wrapper.current?.contains(event.target)) hide(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="ws-hobby" onPointerEnter={(event) => { if (event.pointerType === "mouse") show(); }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse" || pinned.current || wrapper.current?.contains(document.activeElement)) return;
        timer.current = setTimeout(hide, 120);
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) hide(); }}>
      <button ref={trigger} type="button" className={`ws-ico ${here || open ? "is-on" : ""}`} aria-label="Hobbies" aria-expanded={open}
        onClick={() => { if (pinned.current) hide(); else { pinned.current = true; show(); } }}>
        <Compass size={16} />{!open && <span className="ws-tip">Hobbies</span>}
      </button>
      <AnimatePresence>
        {open && <motion.nav className="ws-flyout" aria-label="Your hobbies"
          initial={reduced ? false : { opacity: 0, x: -7, scale: 0.985 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -5 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 560, damping: 43, mass: 0.65, opacity: { duration: 0.12 } }}>
          <div className="max-h-[min(60dvh,460px)] overflow-y-auto">
        <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Hobbies</p>
        {mine.length ? mine.map((h) => (
          <NavLink key={h.id} to={hobbyPath(h.id)} className="ws-fly-item">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10"><h.icon size={15} /></span>
            <span className="min-w-0"><span className="block text-[13px] font-medium text-white">{h.label}</span><span className="block truncate text-[11px] text-white/55">{h.blurb}</span></span>
          </NavLink>
        )) : <p className="px-3 py-2 text-[12px] text-white/70">You haven't picked any hobbies yet.</p>}
        <Link to="/settings#hobbies" className="mx-1 mt-1 block rounded-xl px-3 py-2 text-[12px] font-medium text-white/70 hover:bg-white/10 hover:text-white">{mine.length ? "Edit hobbies" : "Pick hobbies"}</Link>
          </div>
        </motion.nav>}
      </AnimatePresence>
    </div>
  );
}

export default function Shell({ children, onLogout }) {
  const navRef = useRef(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const look = useLook();
  const studio = look === "studio";
  const workspace = look === "workspace";
  const [light, toggle] = useTheme();
  const { pathname } = useLocation();
  const { stats, setPalette, toast, dismissToast, notify, settings } = useOutreach();
  const parts = (settings?.name || "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0] || "";
  const initials = parts.length ? (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() : "·";
  const counts = { today: stats.owe.length + stats.followUps.length, owe: stats.owe.length };

  return (
    <div className="shell-wrap mx-auto flex min-h-screen max-w-[1560px] flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:gap-5 lg:p-6">
      {workspace && <TopBar pathname={pathname} counts={counts} light={light} toggle={toggle} onLogout={onLogout} initials={initials} first={first} />}
      {workspace && <QuickRail onSearch={() => setPalette(true)} onShortcuts={() => setShortcutsOpen(true)} />}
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
        <div className={`mb-5 flex items-center gap-2 ${workspace ? "lg:hidden" : ""}`}>
          <button onClick={() => setPalette(true)} className="tile flex min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 py-2 text-left text-[12px] sm:max-w-md">
            <Search size={14} className="faint shrink-0" />
            <span className="faint min-w-0 flex-1 truncate">Search people, firms, pages…</span>
            <kbd className="faint hidden rounded-md border border-[var(--edge)] px-1.5 text-[10px] sm:inline">⌘K</kbd>
          </button>
          <button type="button" onClick={() => setShortcutsOpen(true)} aria-label="Keyboard shortcuts" className="tile grid size-8 shrink-0 place-items-center rounded-full"><CircleHelp size={14} /></button>
          <Link to="/compose" className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[12px] font-medium text-white shadow-[0_6px_20px_-6px_rgb(61_124_245/.8)] transition hover:brightness-110">
            <Plus size={14} /> New email
          </Link>
        </div>
        {/* new page fades in; no exit animation, so quick clicks or Back can't leave it blank */}
        <div key={pathname} className="page-in">
          <PageBoundary>{children}</PageBoundary>
        </div>
      </main>

      {!(workspace && pathname === "/dashboard") && <WidgetRail route={pathname} />}
      <CommandPalette />
      <Shortcuts open={shortcutsOpen} setOpen={setShortcutsOpen} />
      <ContactDrawer />
      <ReplyDraft />

      {toast && <Toast key={toast.id} toast={toast} onDismiss={dismissToast} notify={notify} />}
    </div>
  );
}
