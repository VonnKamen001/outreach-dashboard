import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useInView, useReducedMotion, useSpring } from "framer-motion";
import { CalendarDays, Columns3, Inbox, LayoutDashboard, MessageSquareReply, Pause, Play } from "lucide-react";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import Logo from "../components/Logo.jsx";

const tabs = [
  { title: "Overview", icon: LayoutDashboard },
  { title: "Replies", icon: Inbox },
  { title: "Pipeline", icon: Columns3 },
  { title: "Calendar", icon: CalendarDays },
];
const contacts = [
  { initials: "AC", name: "Ava Chen", firm: "Moelis", avatar: "bg-indigo-100 text-indigo-800" },
  { initials: "JP", name: "Jordan Park", firm: "Goldman Sachs", avatar: "bg-sky-100 text-sky-800" },
  { initials: "PS", name: "Priya Shah", firm: "Houlihan Lokey", avatar: "bg-emerald-100 text-emerald-800" },
];
const statuses = [
  { label: "Follow up Thursday", color: "bg-amber-50 text-amber-900" },
  { label: "Replied", color: "bg-blue-50 text-blue-800" },
  { label: "Call scheduled", color: "bg-emerald-50 text-emerald-800" },
];
const replies = [
  ["Jordan Park", "Happy to chat. What does next week look like?"],
  ["Ava Chen", "Thanks for reaching out. Could you send a few times?"],
];
const events = [
  ["Tuesday · 3:00 PM", "Networking call with Priya Shah"],
  ["Thursday · 10:30 AM", "Coffee chat with Jordan Park"],
];

function PipelineRows({ step, reduced }) {
  return (
    <ul className="divide-y divide-slate-100">
      {contacts.map(({ initials, name, firm, avatar }, index) => {
        const status = statuses[(step + index) % statuses.length];
        return (
          <motion.li key={name} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduced ? 0 : index * 0.045, duration: reduced ? 0 : 0.16 }}
            className="flex items-center gap-2 py-2">
            <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[8px] font-semibold ${avatar}`} aria-hidden="true">{initials}</span>
            <div className="min-w-0 flex-1 text-[11px] leading-tight">
              <p className="font-semibold">{name}</p>
              <p className="text-[10px] text-slate-600">{firm}</p>
            </div>
            <motion.span key={status.label} initial={reduced ? false : { opacity: 0.4, y: 2 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.17 }} className={`rounded-full px-2 py-1 text-right text-[9px] font-semibold ${status.color}`}>
              {status.label}
            </motion.span>
          </motion.li>
        );
      })}
    </ul>
  );
}

export default function DashboardPreview() {
  const [active, setActive] = useState("Overview");
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [notification, setNotification] = useState(false);
  const preview = useRef(null);
  const inView = useInView(preview);
  const reduced = useReducedMotion();
  const playing = !reduced && !paused;
  const rotateX = useSpring(0, { stiffness: 225, damping: 32 });
  const rotateY = useSpring(0, { stiffness: 225, damping: 32 });

  const tilt = (event) => {
    if (reduced || event.pointerType !== "mouse" || !window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - left) / width;
    const y = (event.clientY - top) / height;
    rotateX.set((0.5 - y) * 6);
    rotateY.set((x - 0.5) * 8);
    event.currentTarget.style.setProperty("--glare-x", `${x * 100}%`);
    event.currentTarget.style.setProperty("--glare-y", `${y * 100}%`);
  };

  const resetTilt = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep((value) => value + 1);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [playing, inView]);

  useEffect(() => {
    if (!playing || !inView || active !== "Overview" || step % 3 !== 1) return;
    setNotification(true);
    const timer = window.setTimeout(() => setNotification(false), 2600);
    return () => { window.clearTimeout(timer); setNotification(false); };
  }, [active, inView, playing, step]);

  const overview = active === "Overview";
  const pipeline = overview || active === "Pipeline";
  return (
    <figure ref={preview} className="site-preview relative min-w-0" onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt}>
      <motion.div style={reduced ? undefined : { rotateX, rotateY }} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-28px_#39588c75]">
        <div className="flex items-center justify-between gap-2 bg-[var(--p-deep)] px-3 py-3 text-white sm:px-4">
          <div className="flex items-center gap-2 text-xs font-semibold"><Logo size={16} /> Alex’s Outreach</div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-white/15 px-2 py-1 text-[10px] font-medium">{active}</span>
            {!reduced && <button type="button" aria-label={paused ? "Play sample activity" : "Pause sample activity"} onClick={() => setPaused((value) => !value)}
              className="grid size-7 place-items-center rounded-md hover:bg-white/15">
              {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
            </button>}
          </div>
        </div>
        <div className="grid min-w-0 sm:grid-cols-[112px_minmax(0,1fr)]">
          <div role="group" aria-label="Dashboard preview views" className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50 p-2 text-[10px] text-slate-600 sm:grid-cols-1 sm:content-start sm:border-b-0 sm:border-r sm:text-[11px]">
            {tabs.map(({ icon: Icon, title }) => (
              <button type="button" key={title} aria-pressed={active === title} onClick={() => setActive(title)}
                className={`flex min-h-9 flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-left sm:flex-row sm:justify-start sm:gap-2 sm:px-2 ${active === title ? "bg-indigo-100 font-semibold text-indigo-900" : "hover:bg-indigo-50"}`}>
                <Icon size={13} aria-hidden="true" /> {title}
              </button>
            ))}
          </div>
          <motion.div key={active} initial={reduced ? false : { opacity: 0.65, y: 3 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.16 }} className="min-h-[278px] min-w-0 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[15px] font-semibold">{overview ? "Outreach overview" : active === "Pipeline" ? "Contact pipeline" : active === "Replies" ? "Recent replies" : "Upcoming calls"}</p>
              <span className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-900">This week</span>
            </div>
            {overview && <dl className="mb-4 grid grid-cols-3 gap-1.5 sm:gap-2">
              {[[6, "Emails sent"], [4, "Replies to answer"], [2, "Calls booked"]].map(([count, label]) => (
                <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <dt className="text-[10px] leading-tight text-slate-600">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums leading-none"><AnimatedNumber value={count} /></dd>
                </div>
              ))}
            </dl>}
            {overview && <p className="border-b border-slate-200 pb-1.5 text-xs font-semibold">Contact pipeline</p>}
            {pipeline ? <PipelineRows step={step} reduced={reduced} /> : (
              <ul className="grid gap-2">
                {(active === "Replies" ? replies : events).map(([label, text]) => (
                  <li key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="font-semibold">{label}</p>
                    <p className="mt-1 leading-snug text-slate-600">{text}</p>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        </div>
        <AnimatePresence>
          {notification && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 3 }}
            transition={{ duration: 0.18 }} className="pointer-events-none absolute bottom-2 right-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-lg bg-[var(--p-deep)] px-3 py-2 text-[11px] font-medium text-white shadow-lg">
            <MessageSquareReply size={14} aria-hidden="true" /> New reply from Ava Chen
          </motion.div>}
        </AnimatePresence>
        <div className="site-preview-glare" aria-hidden="true" />
      </motion.div>
      <figcaption className="mt-3 text-right text-xs text-slate-600">Dashboard preview · Sample data</figcaption>
    </figure>
  );
}
