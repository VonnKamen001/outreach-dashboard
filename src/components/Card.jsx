import { motion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight, GripVertical } from "lucide-react";

export function Tile({ title, right, className = "", children, lift = true }) {
  return (
    <motion.section
      whileHover={lift ? { y: -3 } : undefined}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={`tile flex flex-col rounded-[20px] p-4 ${className}`}
    >
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-[13px] font-medium">{title}</h2>}
          {right ?? <GripVertical size={14} className="faint" />}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function Delta({ value, className = "" }) {
  const down = String(value).trim().startsWith("-");
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={`tabular inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${down ? "bg-white/10 text-[var(--warn)]" : "bg-accent/20 text-[var(--ink)]"} ${className}`}>
      <Icon size={10} strokeWidth={2.5} />{String(value).replace(/^[-+]/, "")}
    </span>
  );
}

export function Chip({ children, onClick, active }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${active ? "tile" : "muted hover:text-[var(--ink)]"}`}>
      {children}
    </button>
  );
}

const STATUS = {
  Sent: { dot: "bg-[var(--ink-faint)]", label: "Sent" },
  Opened: { dot: "bg-[var(--ink-faint)]", label: "Sent" },
  Replied: { dot: "bg-[var(--warn)]", label: "Replied" },
  "Call Scheduled": { dot: "bg-accent", label: "Call set" },
  "Call Done": { dot: "bg-[var(--p-strong-3)]", label: "Call done" },
  Referral: { dot: "bg-[var(--good)]", label: "Referral / Interview" },
  Closed: { dot: "bg-[var(--ink-soft)]", label: "Closed" },
  Bounced: { dot: "bg-[#f87171]", label: "Bounced" },
  Owe: { dot: "bg-[#f87171]", label: "You owe a reply" },
  Waiting: { dot: "bg-[var(--ink-faint)]", label: "Waiting on them" },
};

export function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.Sent;
  return (
    <span className="tile inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium">
      <i className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />{s.label}
    </span>
  );
}

export function Avatar({ name, size = 30 }) {
  // shades of blue, so faces sit with the Midnight colors
  const tones = [[222, 62, 52], [214, 72, 58], [230, 45, 36], [205, 68, 46], [226, 85, 66], [218, 42, 28], [210, 55, 40]];
  const [h, sat, lit] = tones[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white"
      style={{ width: size, height: size, background: `hsl(${h} ${sat}% ${lit}%)` }}
      aria-hidden
    >
      {name.split(" ").map((p) => p[0]).join("")}
    </span>
  );
}
