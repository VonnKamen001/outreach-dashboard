// Workspace opening: the Outreach pill appears over the aurora, turns blocky,
// then breaks apart into drifting pixels while the dashboard fades in behind it.
// Plays once per browser session; skipped right after setup (setup ends with the same breakup).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pixelBreak } from "../lib/pixelBreak.js";

const HOLD_MS = 850; // how long the pill sits before breaking
const TIMING = { mosaic: 450, sweep: 900, fly: 950 };

export default function Intro({ children }) {
  const [on, setOn] = useState(() => {
    try { return !sessionStorage.getItem("introSeen") && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
  });
  const [phase, setPhase] = useState("hold"); // hold → breaking
  const pill = useRef(null);
  const stage = useRef(null);

  useEffect(() => {
    if (!on) return;
    try { sessionStorage.setItem("introSeen", "1"); } catch {}
    let gone = false;
    const done = () => { if (!gone) { gone = true; setOn(false); } };
    const t = setTimeout(() => {
      if (!pill.current || !stage.current) return done();
      pixelBreak(pill.current, stage.current, { ...TIMING, onDone: done });
      setPhase("breaking");
    }, HOLD_MS);
    const safety = setTimeout(done, HOLD_MS + TIMING.mosaic + TIMING.sweep + TIMING.fly + 1500); // never get stuck if frames pause
    return () => { clearTimeout(t); clearTimeout(safety); };
  }, [on]);

  return (
    <>
      {children}
      {on && createPortal(
        <>
          <div className={`intro ${phase === "breaking" ? "is-breaking" : ""}`} aria-hidden>
            <div ref={pill} className="engage-pill engage-pill--intro intro-pill">
              <svg data-mark viewBox="0 0 24 24" width="24" height="24" fill="none">
                <circle cx="6.5" cy="17.5" r="2.7" fill="currentColor" />
                <path d="M6.5 10.5a7 7 0 0 1 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M6.5 4a13.5 13.5 0 0 1 13.5 13.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />
              </svg>
              <span data-label>Outreach</span>
            </div>
          </div>
          <canvas ref={stage} aria-hidden className="intro-pixels" />
        </>,
        document.body,
      )}
    </>
  );
}
