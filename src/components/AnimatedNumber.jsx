import { useEffect, useRef } from "react";
import { useInView, useReducedMotion } from "framer-motion";

export default function AnimatedNumber({ value, suffix = "", digits = 1 }) {
  const node = useRef(null);
  const last = useRef(0);
  const visible = useInView(node, { once: true });
  const reduced = useReducedMotion();
  const format = (number) => String(Math.round(number)).padStart(digits, "0") + suffix;
  const label = format(value);

  useEffect(() => {
    if (!node.current) return;
    if (reduced) {
      node.current.textContent = label;
      last.current = value;
      return;
    }
    if (!visible || last.current === value) return;
    const from = last.current;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const progress = Math.min((now - start) / 240, 1);
      last.current = from + (value - from) * (1 - (1 - progress) ** 3);
      if (node.current) node.current.textContent = String(Math.round(last.current)).padStart(digits, "0") + suffix;
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [digits, label, reduced, suffix, value, visible]);

  return <><span className="sr-only">{label}</span><span ref={node} aria-hidden="true">{reduced ? label : format(0)}</span></>;
}
