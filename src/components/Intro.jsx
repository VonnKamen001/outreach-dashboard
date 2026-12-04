// Workspace opening: a dot sends out ripples, a little network of contacts forms around it,
// pulls back into the logo, the logo flies to its corner, and the screen opens like an envelope.
import { useEffect, useState } from "react";
import { DEMO } from "../lib/api.js";

const NODES = [[14, 128], [58, 160], [101, 116], [146, 168], [194, 132], [238, 158], [284, 120], [330, 150]].map(([deg, r]) => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, len: r };
});
const WORD = "Callback";

export default function Intro({ children, force = false, skip = false }) {
  // once per browser session, right after setup, and on every load in the demo
  const [on, setOn] = useState(() => { try { return !skip && (force || DEMO || !sessionStorage.getItem("introSeen")); } catch { return false; } });
  useEffect(() => {
    if (!on) return;
    try { sessionStorage.setItem("introSeen", "1"); } catch {}
    const t = setTimeout(() => setOn(false), 3200);
    return () => clearTimeout(t);
  }, [on]);
  return (
    <>
      {children}
      {on && (
        <div className="intro" aria-hidden>
          <div className="intro-half intro-top" />
          <div className="intro-half intro-bottom" />
          <div className="intro-seam" />
          <div className="intro-stage">
            {[0, 1, 2].map((i) => <span key={i} className="intro-ripple" style={{ animationDelay: `${0.25 + i * 0.22}s` }} />)}
            <svg className="intro-net" viewBox="-200 -200 400 400" width="400" height="400">
              {NODES.map((n, i) => (
                <g key={i}>
                  <line x1="0" y1="0" x2={n.x} y2={n.y} className="intro-line" style={{ strokeDasharray: n.len, strokeDashoffset: n.len, animationDelay: `${0.55 + i * 0.06}s` }} />
                  <circle cx={n.x} cy={n.y} r={i % 3 === 0 ? 5 : 3.5} className="intro-node" style={{ animationDelay: `${0.85 + i * 0.06}s`, transformOrigin: `${n.x}px ${n.y}px` }} />
                </g>
              ))}
            </svg>
            <p className="intro-word">
              {[...WORD].map((ch, i) => <span key={i} style={{ animationDelay: `${0.6 + i * 0.045}s` }}>{ch}</span>)}
            </p>
          </div>
          <svg className="intro-mark" viewBox="0 0 24 24" width="56" height="56" fill="none">
            <circle cx="6.5" cy="17.5" r="2.7" fill="currentColor" />
            <path className="intro-arc" d="M6.5 10.5a7 7 0 0 1 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" pathLength="1" />
            <path className="intro-arc intro-arc2" d="M6.5 4a13.5 13.5 0 0 1 13.5 13.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" pathLength="1" opacity=".55" />
          </svg>
        </div>
      )}
    </>
  );
}
