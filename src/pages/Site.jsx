import { Fragment, useLayoutEffect, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { ArrowRight, CalendarDays, Check, Clock, Mail, MessageSquareReply } from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import OutreachWalkthrough from "./OutreachWalkthrough.jsx";
import SiteReveal from "./SiteReveal.jsx";
import DashboardPreview from "./DashboardPreview.jsx";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import Disclosure from "../components/Disclosure.jsx";
import Logo from "../components/Logo.jsx";
import { DEMO } from "../lib/api.js";

const container = "mx-auto w-full max-w-[1184px] px-5 sm:px-8";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--p-deep)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--p-deep-2)]";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[var(--p-deep)] transition hover:border-[var(--p-ink)] hover:bg-slate-50";
const card = "rounded-2xl border border-slate-200 bg-white";
const navigation = [["/", "Home"], ["/features", "Features"], ["/pricing", "Pricing"], ["/dashboard", "Dashboard"]];
const features = [
  { icon: Mail, effect: "mail", title: "Send from Gmail", description: "Personalize a networking email template and send it from your connected Gmail account." },
  { icon: MessageSquareReply, effect: "reply", title: "Track replies", description: "See who wrote back and which conversations are waiting for your answer." },
  { icon: Clock, effect: "clock", title: "Follow up on time", description: "See who is due for a follow-up and pick up the conversation where you left it." },
  { icon: CalendarDays, title: "Keep track of calls", description: "See networking calls and recruiting dates alongside your outreach." },
];
const planIncludes = ["Gmail sending and email templates", "Contact pipeline and reply tracking", "Follow-up reminders and calendar"];
const pricingQuestions = [
  ["What’s included in the plan?", "You get Gmail sending, reusable email templates, a contact pipeline, reply tracking, follow-up reminders, and a calendar."],
  ["Do I need to connect Gmail?", "Connect Gmail to send and track real email. The demo uses sample data and works without connecting an account."],
  ["Can I subscribe now?", "Subscriptions are not open yet. You can explore the demo or go through setup first."],
];
function Brand() {
  return (
    <Link to="/" className="inline-flex w-fit items-center gap-2.5 rounded-md text-sm font-semibold text-[var(--p-deep)]">
      <span className="grid size-8 place-items-center rounded-lg bg-[var(--p-deep)] text-white"><Logo size={18} /></span>
      Outreach Dashboard
    </Link>
  );
}

function SiteHeader() {
  const { pathname } = useLocation();
  const [hovered, setHovered] = useState(null);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12);
  const { scrollY } = useScroll();
  const reduced = useReducedMotion();
  useMotionValueEvent(scrollY, "change", (value) => setScrolled(value > 12));
  const underlined = hovered || pathname.replace(/\/$/, "") || "/";

  return (
    <header className={`site-header sticky top-0 z-30 border-b border-slate-200 ${scrolled ? "is-scrolled" : ""}`}>
      <div className={`${container} flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-4`}>
        <Brand />
        <Link to="/setup" className={`${primary} site-setup-cta order-2 sm:order-3`}>Start setup <ArrowRight size={15} aria-hidden="true" /></Link>
        <nav aria-label="Website" className="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:order-2 sm:w-auto sm:gap-x-6"
          onPointerLeave={() => setHovered(null)}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(null); }}>
          {navigation.map(([to, label]) => (
            <NavLink key={to} end to={to} className="site-nav-link relative py-1 font-medium text-slate-600 hover:text-[var(--p-ink)] aria-[current=page]:text-[var(--p-ink)]"
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(to); }} onFocus={() => setHovered(to)} onClick={() => setHovered(null)}>
              {label}
              {underlined === to && (
                <motion.span aria-hidden="true" layoutId={reduced ? undefined : "site-nav-underline"}
                  transition={{ duration: reduced ? 0 : 0.17, ease: "easeOut" }}
                  className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--p-ink)]" />
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteLayout() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [navigationType, pathname]);

  return (
    <div className="site-layout flex min-h-dvh flex-col text-[var(--p-text)]">
      <SiteHeader />
      <motion.div key={pathname} className="flex min-w-0 flex-1 flex-col"
        initial={reduced ? false : { opacity: 0.7 }} animate={{ opacity: 1 }}
        transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}>
        <Outlet />
      </motion.div>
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

function SampleStats() {
  return (
    <section className="border-b border-slate-200 bg-white" aria-labelledby="sample-activity-heading">
      <SiteReveal className={`${container} grid gap-3 py-6 sm:grid-cols-[1fr_2fr] sm:items-center`}>
        <h2 id="sample-activity-heading" className="text-sm font-semibold text-slate-600">Sample dashboard activity</h2>
        <dl className="grid grid-cols-3 divide-x divide-slate-200">
          {[[6, "", "Emails sent"], [17, "%", "Reply rate"], [2, "", "Calls booked"]].map(([value, suffix, label]) => (
            <div key={label} className="flex flex-col-reverse gap-0.5 px-2 first:pl-0 sm:px-5">
              <dt className="text-[11px] text-slate-600 sm:text-xs">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums text-[var(--p-deep)] sm:text-2xl"><AnimatedNumber value={value} suffix={suffix} /></dd>
            </div>
          ))}
        </dl>
      </SiteReveal>
    </section>
  );
}

function FeatureCards({ items, className = "", heading: Heading = "h2" }) {
  return (
    <div className={`grid gap-4 ${className}`}>
      {items.map(({ icon: Icon, effect, title, description }, index) => (
        <SiteReveal as="article" delay={index * 0.035} key={title} className={`${card} site-feature-card p-5 sm:p-6`}>
          <span data-icon={effect} className="site-feature-icon grid size-10 place-items-center rounded-lg bg-indigo-50 text-[var(--p-ink)]"><Icon size={19} aria-hidden="true" /></span>
          <Heading className="mt-4 text-base font-semibold">{title}</Heading>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        </SiteReveal>
      ))}
    </div>
  );
}

export function Homepage() {
  const reduced = useReducedMotion();
  const moveGlow = (event) => {
    if (reduced || event.pointerType !== "mouse" || !window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--hero-x", `${((event.clientX - left) / width - 0.5) * 34}px`);
    event.currentTarget.style.setProperty("--hero-y", `${((event.clientY - top) / height - 0.5) * 26}px`);
  };
  const entrance = (delay, y = 9) => ({
    initial: reduced ? false : { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduced ? 0 : delay, duration: reduced ? 0 : 0.22, ease: "easeOut" },
  });
  return (
    <main>
      <section className="site-hero relative isolate overflow-hidden border-b border-slate-200" aria-labelledby="homepage-title"
        onPointerMove={moveGlow} onPointerLeave={(event) => {
          event.currentTarget.style.removeProperty("--hero-x");
          event.currentTarget.style.removeProperty("--hero-y");
        }}>
        <div className="site-hero-atmosphere" aria-hidden="true"><div className="site-hero-glow" /></div>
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
              <Link to="/setup" className={`${primary} site-setup-cta`}>Start setup <ArrowRight size={16} aria-hidden="true" /></Link>
              {DEMO && <Link to="/dashboard" className={`${secondary} site-demo-cta`}>Explore the demo</Link>}
            </motion.div>
            {DEMO && <p className="mt-3 text-xs text-slate-600">The demo uses sample data. No email is sent.</p>}
          </div>
          <motion.div {...entrance(0.23, 14)} className="min-w-0"><DashboardPreview /></motion.div>
        </div>
      </section>
      <SampleStats />
      <section className={`${container} py-11 sm:py-14`} aria-labelledby="workflow-title">
        <SiteReveal className="mb-6 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
          <h2 id="workflow-title" className="text-[27px] font-semibold tracking-tight text-[var(--p-deep)] sm:text-[34px]">From first email to follow-up</h2>
          <Link to="/features" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--p-ink)] hover:underline">See all features <ArrowRight size={15} aria-hidden="true" /></Link>
        </SiteReveal>
        <FeatureCards items={features.slice(0, 3)} className="sm:grid-cols-3" heading="h3" />
      </section>
      <OutreachWalkthrough className={`${container} py-11 sm:py-14`} />
      <section className="border-t border-slate-200 bg-slate-50" aria-labelledby="homepage-pricing">
        <SiteReveal className={`${container} flex flex-wrap items-center justify-between gap-5 py-9 sm:py-12`}>
          <div>
            <h2 id="homepage-pricing" className="text-2xl font-semibold tracking-tight text-[var(--p-deep)]">One plan for $5 a month</h2>
            <p className="mt-1.5 text-sm text-slate-600">Gmail sending, reply tracking, and follow-up reminders in one workspace.</p>
          </div>
          <Link to="/pricing" className={secondary}>See pricing <ArrowRight size={15} aria-hidden="true" className="ml-2" /></Link>
        </SiteReveal>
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
        <section aria-labelledby="outreach-plan" className={`${card} site-price-card mt-7 p-6 shadow-[0_24px_70px_-40px_#39588c80] sm:p-8`}>
          <h2 id="outreach-plan" className="text-lg font-semibold">Outreach plan</h2>
          <p className="mt-3 text-[52px] font-semibold leading-none tracking-tight text-[var(--p-deep)]">$<AnimatedNumber value={5} /><span className="ml-1.5 text-base font-medium tracking-normal text-slate-600">/ month</span></p>
          <ul className="my-6 grid gap-3 border-t border-slate-200 pt-5 text-sm">
            {planIncludes.map((item) => (
              <li key={item} className="flex items-center gap-3"><Check size={17} className="shrink-0 text-[var(--p-ink)]" aria-hidden="true" /> {item}</li>
            ))}
          </ul>
          <Link to="/setup" className={`${primary} site-setup-cta w-full`}>Start setup <ArrowRight size={17} aria-hidden="true" /></Link>
          <p className="mt-3 text-center text-[13px] text-slate-600">Subscriptions are not open yet.</p>
        </section>
        <SiteReveal as="section" aria-labelledby="pricing-faq" className="mt-10">
          <h2 id="pricing-faq" className="mb-3 text-xl font-semibold tracking-tight text-[var(--p-deep)]">Frequently asked questions</h2>
          <div className="grid gap-2">
            {pricingQuestions.map(([question, answer]) => (
              <Disclosure key={question} label={question} className={`${card} px-4`} buttonClassName="py-3 text-sm font-semibold">
                <p className="pb-4 pr-3 text-sm leading-relaxed text-slate-600">{answer}</p>
              </Disclosure>
            ))}
          </div>
        </SiteReveal>
      </div>
    </main>
  );
}
