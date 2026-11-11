import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";

export default function Disclosure({ label, children, className = "", buttonClassName = "" }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  return (
    <div className={className}>
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls={id}
        className={`flex w-full items-center justify-between gap-2 rounded-xl text-left ${buttonClassName}`}>
        {label}
        <ChevronDown size={15} aria-hidden="true" className={`shrink-0 opacity-70 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={id}>
        <AnimatePresence initial={false}>
          {open && <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={reduced ? { duration: 0 } : { height: { type: "spring", stiffness: 520, damping: 42, mass: 0.65 }, opacity: { duration: 0.12 } }}
            className="overflow-hidden">
            {children}
          </motion.div>}
        </AnimatePresence>
      </div>
    </div>
  );
}
