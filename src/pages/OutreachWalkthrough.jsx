import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { CalendarDays, Check, Mail, MailOpen, MessageSquareReply, PenLine, Send } from "lucide-react";
import SiteReveal from "./SiteReveal.jsx";

const steps = [
  { title: "Write the email", status: "Draft", icon: PenLine, detail: "Start with a template and add a personal reason for reaching out." },
  { title: "Send from Gmail", status: "Sent from Gmail", icon: Send, detail: "Send from your connected inbox and track the contact in your pipeline." },
  { title: "Mark it opened", status: "Marked opened", icon: MailOpen, detail: "Move the contact to Opened when you know they’ve read your note." },
  { title: "Get a reply", status: "Replied", icon: MessageSquareReply, detail: "See who wrote back and pick up the conversation." },
  { title: "Schedule a call", status: "Call scheduled", icon: CalendarDays, detail: "Put the call on your calendar and keep the contact’s history together." },
];

export default function OutreachWalkthrough({ className = "" }) {
  const track = useRef(null);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 72%", "end 80%"] });
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    if (!reduced) setActive(Math.min(Math.floor(progress * steps.length), steps.length - 1));
  });
  const { icon: Icon, status } = steps[active];
  const progress = active / (steps.length - 1);

  return (
    <section className="border-t border-slate-200 bg-slate-50" aria-labelledby="how-it-works">
      <div className={className}>
        <SiteReveal className="mb-6">
          <h2 id="how-it-works" className="text-[27px] font-semibold tracking-tight text-[var(--p-deep)] sm:text-[34px]">How it works</h2>
        </SiteReveal>
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.12fr)_minmax(0,.88fr)] md:gap-12">
          <div className="site-walkthrough-card sticky top-32 z-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_16px_42px_-30px_#39588c] sm:top-24 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-[var(--p-deep)]"><Mail size={17} aria-hidden="true" /> Sample outreach</p>
              <span className="text-xs text-slate-600">Step {active + 1} of {steps.length}</span>
            </div>
            <div className="mt-3 min-h-[140px] text-xs leading-relaxed sm:text-sm">
              <p className="text-slate-600">To <span className="font-medium text-[var(--p-text)]">Ava Chen</span></p>
              <p className="mt-1 font-semibold">Quick question about your path to Moelis</p>
              <motion.div key={active} initial={reduced ? false : { opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0 : 0.19 }} className="mt-3">
                {active < 3 && <p className="text-slate-700">
                  Hi Ava, I’m exploring investment banking internships and would love to hear how you got started.{" "}
                  <motion.span initial={active === 0 && !reduced ? { opacity: 0 } : false} animate={{ opacity: 1 }}
                    transition={{ duration: reduced ? 0 : 0.16, delay: active === 0 && !reduced ? 0.12 : 0 }}>
                    Would you have 15 minutes for a quick call?
                  </motion.span>
                </p>}
                {active === 3 && <p className="rounded-lg bg-blue-50 p-2 text-blue-900"><strong className="block">Ava replied</strong> Happy to chat. Does Thursday work?</p>}
                {active === 4 && <p className="rounded-lg bg-emerald-50 p-2 text-emerald-900"><strong>Networking call with Ava</strong><br />Thursday at 3:00 PM</p>}
              </motion.div>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--p-ink)]">
              <Icon size={15} aria-hidden="true" /> {status}
            </div>
            <div role="progressbar" aria-label="Outreach pipeline progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={active}
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-indigo-100">
              <motion.div initial={false} animate={{ scaleX: progress }} transition={{ duration: reduced ? 0 : 0.22 }}
                style={reduced ? { scaleX: progress } : undefined} className="h-full origin-left rounded-full bg-[var(--p-ink)]" />
            </div>
          </div>
          <ol ref={track} className="grid gap-3">
            {steps.map(({ title: label, detail, icon: StepIcon }, index) => (
              <li key={label} className="site-walkthrough-step">
                <button type="button" onClick={() => setActive(index)} aria-pressed={active === index}
                  className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left ${active === index ? "border-indigo-200 bg-white shadow-sm" : "border-transparent hover:bg-white/70"}`}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-[var(--p-ink)]">
                    {index < active ? <Check size={15} aria-hidden="true" /> : <StepIcon size={15} aria-hidden="true" />}
                  </span>
                  <span><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{detail}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
