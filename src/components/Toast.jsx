import { useEffect, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";

export default function Toast({ toast, onDismiss, notify }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (hovered || focused || busy) return;
    const timer = setTimeout(() => onDismiss(toast.id), toast.undo ? 8000 : 3600);
    return () => clearTimeout(timer);
  }, [toast, onDismiss, hovered, focused, busy]);

  const undo = async () => {
    setBusy(true);
    try {
      await toast.undo();
      notify("Undone");
    } catch (error) {
      notify(error.message, { error: true });
    }
  };
  const Icon = toast.error ? AlertCircle : Check;
  return (
    <div className="dashboard-toast panel fixed inset-x-0 bottom-5 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-2xl px-3 py-2 text-[13px]"
      onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)} onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <Icon size={15} aria-hidden="true" className={`shrink-0 ${toast.error ? "text-[var(--warn)]" : "text-[var(--good)]"}`} />
      <span role={toast.error ? "alert" : "status"}>{toast.text}</span>
      {toast.undo && <button onClick={undo} disabled={busy} className="tile shrink-0 rounded-lg px-2.5 py-1.5 font-semibold">{busy ? "Undoing…" : "Undo"}</button>}
      <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification" className="muted grid size-8 shrink-0 place-items-center rounded-lg hover:bg-[var(--tile-hover)]"><X size={15} /></button>
    </div>
  );
}
