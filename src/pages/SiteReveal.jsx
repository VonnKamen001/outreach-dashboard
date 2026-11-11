import { motion, useReducedMotion } from "framer-motion";

export default function SiteReveal({ as: Element = "div", delay = 0, children, ...props }) {
  const reduced = useReducedMotion();
  const Component = motion[Element];
  return (
    <Component {...props}
      initial={reduced ? false : { opacity: 0.3, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduced ? 0 : 0.23, delay: reduced ? 0 : delay, ease: "easeOut" }}>
      {children}
    </Component>
  );
}
