import { ArrowRight, CalendarDays, Check, Clock, Mail, MessageSquareReply } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Avatar } from "../components/Card.jsx";
import Logo from "../components/Logo.jsx";
import { DEMO } from "../lib/api.js";

const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--p-deep)] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_-12px_#111b3d] transition hover:bg-[var(--p-deep-2)]";
const card = "rounded-[26px] border border-white/80 bg-white/95 shadow-[0_20px_55px_-35px_#243c76]";
const features = [
  { icon: Mail, title: "Send from Gmail", description: "Start with a networking email template, personalize it, and send it from your connected Gmail account." },
  { icon: MessageSquareReply, title: "Track replies", description: "See who wrote back, which replies need an answer, and where each contact stands." },
  { icon: Clock, title: "Stay on top of follow-ups", description: "See who is due for a follow-up and pick up the conversation with the right context." },
  { icon: CalendarDays, title: "Keep track of calls", description: "See upcoming networking calls and recruiting dates alongside your outreach." },
];

export function SiteLayout() {
  return (
    <div className="site-layout flex min-h-dvh flex-col text-[var(--p-text)]">
      <header className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--p-deep)]/10 px-5 py-4 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2 rounded-md text-sm font-semibold text-[var(--p-deep)]">
          <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--p-deep)] text-white"><Logo size={18} /></span>
          Outreach Dashboard
        </Link>
        <nav aria-label="Website" className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3">
          {[["/", "Home"], ["/features", "Features"], ["/pricing", "Pricing"]].map(([to, label]) => (
            <NavLink key={to} end to={to} className={({ isActive }) => `rounded-full px-2.5 py-2 text-sm font-medium transition hover:bg-white/65 ${isActive ? "bg-white/75 text-[var(--p-ink)]" : ""}`}>
              {label}
            </NavLink>
          ))}
          <Link to="/dashboard" className="rounded-full border border-[var(--p-deep)]/20 px-3 py-2 text-sm font-semibold transition hover:bg-white/75">Dashboard</Link>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}

export function Homepage() {
  return (
    <main className="mx-auto grid w-full max-w-[1120px] flex-1 content-center items-center gap-9 px-5 py-12 sm:px-8 md:grid-cols-[1.25fr_1fr] md:gap-14">
      <div>
        <h1 className="text-balance text-[38px] font-semibold leading-[1.04] tracking-[-0.045em] text-[var(--p-ink)] sm:text-[52px]">
          Manage your internship outreach
        </h1>
        <p className="mt-4 max-w-[34em] text-base leading-relaxed text-[var(--p-deep-2)] sm:text-[17px]">
          Send networking emails from Gmail, track who replies, and see who needs a follow-up.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link to={DEMO ? "/dashboard" : "/setup"} className={primary}>
            {DEMO ? "Explore the demo" : "Start setup"} <ArrowRight size={17} aria-hidden="true" />
          </Link>
          {DEMO && <Link to="/setup" className="rounded-sm py-2 text-sm font-semibold text-[var(--p-ink)] underline underline-offset-4">Start setup</Link>}
        </div>
        {DEMO && <p className="mt-4 text-[13px] text-[var(--p-deep-2)]">Uses sample data. No email is sent.</p>}
      </div>
      <section aria-labelledby="sample-contact" className={`${card} w-full max-w-[390px] p-5 sm:p-6 md:justify-self-end`}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-600">Sample contact</p>
        <div className="mt-4 flex items-center gap-3">
          <Avatar name="Ava Chen" size={44} />
          <div>
            <h2 id="sample-contact" className="text-[17px] font-semibold leading-tight">Ava Chen</h2>
            <p className="text-[13px] text-slate-600">Analyst at Moelis</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4">
          <p className="flex items-center gap-2.5 text-[13px] text-slate-600"><Mail size={16} aria-hidden="true" /> Email sent Monday</p>
          <p className="flex items-center gap-2.5 rounded-xl border border-[var(--p-deep)]/15 bg-[var(--p-deep)]/10 px-3 py-2.5 text-[13px] font-semibold"><Clock size={16} aria-hidden="true" /> Follow up Thursday</p>
        </div>
      </section>
    </main>
  );
}

export function Features() {
  return (
    <main className="mx-auto w-full max-w-[960px] px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-[38px] font-semibold leading-tight tracking-tight text-[var(--p-ink)] sm:text-[48px]">Outreach features</h1>
      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        {features.map(({ icon: Icon, title, description }) => (
          <section key={title} className={`${card} p-6`}>
            <Icon size={22} className="text-[var(--p-ink)]" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
          </section>
        ))}
      </div>
      <Link to="/pricing" className={`${primary} mt-7`}>See pricing <ArrowRight size={17} aria-hidden="true" /></Link>
    </main>
  );
}

export function Pricing() {
  return (
    <main className="mx-auto w-full max-w-[600px] px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-[38px] font-semibold leading-tight tracking-tight text-[var(--p-ink)] sm:text-[48px]">Pricing</h1>
      <section aria-labelledby="outreach-plan" className={`${card} mt-6 p-6 sm:p-8`}>
        <h2 id="outreach-plan" className="text-lg font-semibold">Outreach plan</h2>
        <p className="mt-2 text-[48px] font-semibold leading-none tracking-tight text-[var(--p-ink)]">$5<span className="ml-1.5 text-base font-medium tracking-normal text-slate-600">/ month</span></p>
        <ul className="my-6 grid gap-3 border-t border-slate-200 pt-5 text-sm">
          {["Gmail sending and email templates", "Contact pipeline and reply tracking", "Follow-up reminders and calendar"].map((item) => (
            <li key={item} className="flex items-center gap-3"><Check size={17} className="shrink-0 text-[var(--p-ink)]" aria-hidden="true" /> {item}</li>
          ))}
        </ul>
        <Link to="/setup" className={primary}>Start setup <ArrowRight size={17} aria-hidden="true" /></Link>
        <p className="mt-3 text-[13px] text-slate-600">Subscriptions are not open yet.</p>
      </section>
    </main>
  );
}
