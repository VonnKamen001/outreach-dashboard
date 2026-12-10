// "How do I get this key?" — numbered steps, what it costs, and buttons straight to the right page.
import { ExternalLink } from "lucide-react";
import { KEY_GUIDES } from "../lib/keyGuides.js";

export default function KeyGuide({ id, open = false }) {
  const g = KEY_GUIDES[id];
  if (!g) return null;
  return (
    <details open={open} className="tile rounded-[14px] px-3 py-2 text-[12px]">
      <summary className="cursor-pointer select-none font-medium text-accent marker:text-accent">
        How to get this key <span className="faint font-normal">· {g.time}</span>
      </summary>
      <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 leading-relaxed">
        {g.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <p className="faint mt-2 leading-relaxed">{g.cost}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {g.links.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-medium text-white">
            {l.label} <ExternalLink size={11} />
          </a>
        ))}
      </div>
    </details>
  );
}
