import { Link } from "react-router-dom";
import { Download, PenLine } from "lucide-react";

// Shown wherever there's no outreach yet.
export default function Empty({ title = "No outreach yet", note, compact }) {
  return (
    <div className={`tile grid place-items-center rounded-[20px] text-center ${compact ? "p-6" : "min-h-[38vh] p-8"}`}>
      <div className="max-w-sm">
        <h2 className="display text-[22px] leading-tight">{title}</h2>
        <p className="muted mt-1.5 text-[12px]">
          {note || "Import the networking emails you've already sent from Gmail, or write a new one. Everything here fills in from your real emails."}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link to="/import" className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:brightness-110">
            <Download size={13} /> Import from Gmail
          </Link>
          <Link to="/compose" className="tile flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium">
            <PenLine size={13} /> Write an email
          </Link>
        </div>
      </div>
    </div>
  );
}
