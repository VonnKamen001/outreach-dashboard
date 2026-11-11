import { Fragment } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, Check, Clock, Columns3, Inbox, LayoutDashboard, Mail, MessageSquareReply } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { DEMO } from "../lib/api.js";

const container = "mx-auto w-full max-w-[1184px] px-5 sm:px-8";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--p-deep)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--p-deep-2)]";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[var(--p-deep)] transition hover:border-[var(--p-ink)] hover:bg-slate-50";
const card = "rounded-2xl border border-slate-200 bg-white";
const navigation = [["/", "Home"], ["/features", "Features"], ["/pricing", "Pricing"]];
const features = [
  { icon: Mail, title: "Send from Gmail", description: "Personalize a networking email template and send it from your connected Gmail account." },
  { icon: MessageSquareReply, title: "Track replies", description: "See who wrote back and which conversations are waiting for your answer." },
  { icon: Clock, title: "Follow up on time", description: "See who is due for a follow-up and pick up the conversation where you left it." },
  { icon: CalendarDays, title: "Keep track of calls", description: "See networking calls and recruiting dates alongside your outreach." },
];
const planIncludes = ["Gmail sending and email templates", "Contact pipeline and reply tracking", "Follow-up reminders and calendar"];
const sampleContacts = [
  { initials: "AC", name: "Ava Chen", firm: "Moelis", status: "Follow up Thursday", color: "bg-amber-50 text-amber-900", avatar: "bg-indigo-100 text-indigo-800" },
  { initials: "JP", name: "Jordan Park", firm: "Goldman Sachs", status: "Replied", color: "bg-blue-50 text-blue-800", avatar: "bg-sky-100 text-sky-800" },
  { initials: "PS", name: "Priya Shah", firm: "Houlihan Lokey", status: "Call scheduled", color: "bg-emerald-50 text-emerald-800", avatar: "bg-emerald-100 text-emerald-800" },
];

function Brand() {
  return (
    <Link to="/" className="inline-flex w-fit items-center gap-2.5 rounded-md text-sm font-semibold text-[var(--p-deep)]">
      <span className="grid size-8 place-items-center rounded-lg bg-[var(--p-deep)] text-white"><Logo size={18} /></span>
      Outreach Dashboard
    </Link>
  );
}

export function SiteLayout() {
  return (
    <div className="site-layout flex min-h-dvh flex-col text-[var(--p-text)]">
      <header className="border-b border-slate-200 bg-white">
        <div className={`${container} flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-4`}>
          <Brand />
          <Link to="/setup" className={`${primary} order-2 sm:order-3`}>Start setup <ArrowRight size={15} aria-hidden="true" /></Link>
          <nav aria-label="Website" className="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:order-2 sm:w-auto sm:gap-x-6">
            {navigation.map(([to, label]) => (
              <NavLink key={to} end to={to} className={({ isActive }) => `py-1 transition hover:text-[var(--p-ink)] ${isActive ? "font-semibold text-[var(--p-ink)]" : "text-slate-600"}`}>
                {label}
              </NavLink>
            ))}
            <Link to="/dashboard" className="py-1 text-slate-600 hover:text-[var(--p-ink)]">Dashboard</Link>
          </nav>
        </div>
      </header>
      <Outlet />
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className={`${container} flex flex-wrap items-center justify-between gap-4 py-7`}>
          <Brand />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            <Link to="/features" className="hover:underline">Features</Link>
            <Link to="/pricing" className="hover:underline">Pricing</Link>
            <a href="/privacy.html" className="hover:underline">Privacy</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function DashboardPreview() {
  return (
    <figure className="relative min-w-0">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-28px_#39588c75]">
        <div className="flex items-center justify-between gap-2 bg-[var(--p-deep)] px-3 py-3 text-white sm:px-4">
          <div className="flex items-center gap-2 text-xs font-semibold"><Logo size={16} /> Alex’s Outreach</div>
          <div className="rounded-md bg-white/15 px-2 py-1 text-[10px] font-medium">Overview</div>
        </div>
        <div className="grid min-w-0 sm:grid-cols-[112px_minmax(0,1fr)]">
          <div className="hidden space-y-1 border-r border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-600 sm:block">
            {[[LayoutDashboard, "Overview"], [Inbox, "Replies"], [Columns3, "Pipeline"], [CalendarDays, "Calendar"]].map(([Icon, title], index) => (
              <div key={title} className={`flex items-center gap-2 rounded-md px-2 py-2 ${index === 0 ? "bg-indigo-100 font-semibold text-indigo-900" : ""}`}><Icon size={13} aria-hidden="true" /> {title}</div>
            ))}
          </div>
          <div className="min-w-0 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[15px] font-semibold">Outreach overview</p>
              <span className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-900">This week</span>
            </div>
            <dl className="mb-4 grid grid-cols-3 gap-1.5 sm:gap-2">
              {[[6, "Emails sent"], [4, "Replies to answer"], [2, "Calls booked"]].map(([count, label]) => (
                <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <dt className="text-[10px] leading-tight text-slate-600">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold leading-none">{count}</dd>
                </div>
              ))}
            </dl>
            <p className="border-b border-slate-200 pb-1.5 text-xs font-semibold">Contact pipeline</p>
            <ul className="divide-y divide-slate-100">
              {sampleContacts.map(({ initials, name, firm, status, color, avatar }) => (
                <li key={name} className="flex items-center gap-2 py-2">
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[8px] font-semibold ${avatar}`} aria-hidden="true">{initials}</span>
                  <div className="min-w-0 flex-1 text-[11px] leading-tight">
                    <p className="font-semibold">{name}</p>
                    <p className="text-[10px] text-slate-600">{firm}</p>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${color}`}>{status}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-right text-xs text-slate-600">Dashboard preview</figcaption>
    </figure>
  );
}

function FeatureCards({ items, className = "", heading: Heading = "h2" }) {
  return (
    <div className={`grid gap-4 ${className}`}>
      {items.map(({ icon: Icon, title, description }) => (
        <article key={title} className={`${card} p-5 sm:p-6`}>
          <span className="grid size-10 place-items-center rounded-lg bg-indigo-50 text-[var(--p-ink)]"><Icon size={19} aria-hidden="true" /></span>
          <Heading className="mt-4 text-base font-semibold">{title}</Heading>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        </article>
      ))}
    </div>
  );
}

export function Homepage() {
  const reduced = useReducedMotion();
  const entrance = (delay, y = 9) => ({
    initial: reduced ? false : { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduced ? 0 : delay, duration: reduced ? 0 : 0.22, ease: "easeOut" },
  });
  return (
    <main>
      <section className="site-hero border-b border-slate-200" aria-labelledby="homepage-title">
        <div className={`${container} grid items-center gap-10 py-12 md:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] md:gap-10 lg:gap-14 lg:py-20`}>
          <div>
            <h1 id="homepage-title" className="max-w-[11em] text-balance text-[39px] font-semibold leading-[1.04] tracking-[-0.055em] text-[var(--p-deep)] sm:text-[54px] lg:text-[62px]">
              {"Manage your internship outreach".split(" ").map((word, index) => (
                <Fragment key={word}>{index > 0 && " "}<motion.span className="inline-block" {...entrance(index * 0.045, 8)}>{word}</motion.span></Fragment>
              ))}
            </h1>
            <motion.p {...entrance(0.14)} className="mt-5 max-w-[31rem] text-base leading-relaxed text-slate-600 sm:text-lg">
              Send networking emails from Gmail, track who replies, and see who needs a follow-up.
            </motion.p>
            <motion.div {...entrance(0.19)} className="mt-7 flex flex-wrap gap-3">
              <Link to="/setup" className={primary}>Start setup <ArrowRight size={16} aria-hidden="true" /></Link>
              {DEMO && <Link to="/dashboard" className={secondary}>Explore the demo</Link>}
            </motion.div>
            {DEMO && <p className="mt-3 text-xs text-slate-600">The demo uses sample data. No email is sent.</p>}
          </div>
          <motion.div {...entrance(0.23, 14)} className="min-w-0"><DashboardPreview /></motion.div>
        </div>
      </section>
      <section className={`${container} py-11 sm:py-14`} aria-labelledby="workflow-title">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
          <h2 id="workflow-title" className="text-[27px] font-semibold tracking-tight text-[var(--p-deep)] sm:text-[34px]">From first email to follow-up</h2>
          <Link to="/features" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--p-ink)] hover:underline">See all features <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <FeatureCards items={features.slice(0, 3)} className="sm:grid-cols-3" heading="h3" />
      </section>
      <section className="border-t border-slate-200 bg-slate-50" aria-labelledby="homepage-pricing">
        <div className={`${container} flex flex-wrap items-center justify-between gap-5 py-9 sm:py-12`}>
          <div>
            <h2 id="homepage-pricing" className="text-2xl font-semibold tracking-tight text-[var(--p-deep)]">One plan for $5 a month</h2>
            <p className="mt-1.5 text-sm text-slate-600">Gmail sending, reply tracking, and follow-up reminders in one workspace.</p>
          </div>
          <Link to="/pricing" className={secondary}>See pricing <ArrowRight size={15} aria-hidden="true" className="ml-2" /></Link>
        </div>
      </section>
    </main>
  );
}

export function Features() {
  return (
    <main className={`${container} py-12 sm:py-16`}>
      <h1 className="mb-7 text-[40px] font-semibold leading-tight tracking-tight text-[var(--p-deep)] sm:text-[50px]">Outreach features</h1>
      <FeatureCards items={features} className="sm:grid-cols-2" />
      <Link to="/pricing" className={`${primary} mt-7`}>See pricing <ArrowRight size={17} aria-hidden="true" /></Link>
    </main>
  );
}

export function Pricing() {
  return (
    <main className="site-hero flex-1">
      <div className="mx-auto w-full max-w-[530px] px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="text-center text-[40px] font-semibold leading-tight tracking-tight text-[var(--p-deep)] sm:text-[50px]">Pricing</h1>
        <section aria-labelledby="outreach-plan" className={`${card} mt-7 p-6 shadow-[0_24px_70px_-40px_#39588c80] sm:p-8`}>
          <h2 id="outreach-plan" className="text-lg font-semibold">Outreach plan</h2>
          <p className="mt-3 text-[52px] font-semibold leading-none tracking-tight text-[var(--p-deep)]">$5<span className="ml-1.5 text-base font-medium tracking-normal text-slate-600">/ month</span></p>
          <ul className="my-6 grid gap-3 border-t border-slate-200 pt-5 text-sm">
            {planIncludes.map((item) => (
              <li key={item} className="flex items-center gap-3"><Check size={17} className="shrink-0 text-[var(--p-ink)]" aria-hidden="true" /> {item}</li>
            ))}
          </ul>
          <Link to="/setup" className={`${primary} w-full`}>Start setup <ArrowRight size={17} aria-hidden="true" /></Link>
          <p className="mt-3 text-center text-[13px] text-slate-600">Subscriptions are not open yet.</p>
        </section>
      </div>
    </main>
  );
}
