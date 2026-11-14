import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useOutreach } from "../lib/data.jsx";

const shortcuts = [
  ["Search people, firms and pages", ["⌘ / Ctrl", "K"]],
  ["Compose an email", ["C"]],
  ["Go to the pipeline", ["G", "P"]],
  ["Open or close the island", ["I"]],
  ["Show keyboard shortcuts", ["?"]],
];

export default function Shortcuts({ open, setOpen }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { palette, setPalette, drawer, draftFor } = useOutreach();
  const dialog = useRef(null);
  const prefixUntil = useRef(0);

  useEffect(() => {
    prefixUntil.current = 0;
    const keydown = (event) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || dialog.current?.open) return;
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "k") {
        event.preventDefault();
        setPalette(true);
        return;
      }
      const editing = event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable], [role='textbox']");
      if (editing || palette || drawer || draftFor || event.metaKey || event.ctrlKey || event.altKey) {
        prefixUntil.current = 0;
        return;
      }
      const sequence = performance.now() < prefixUntil.current;
      prefixUntil.current = 0;
      if (key === "g" && !event.shiftKey) {
        prefixUntil.current = performance.now() + 900;
      } else if (key === "p" && sequence && !event.shiftKey) {
        event.preventDefault();
        navigate("/pipeline");
      } else if (key === "c" && !event.shiftKey) {
        event.preventDefault();
        if (pathname !== "/compose") navigate("/compose");
      } else if (key === "?") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [drawer, draftFor, navigate, palette, pathname, setOpen, setPalette]);

  useEffect(() => {
    const element = dialog.current;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="shortcuts-heading"
      className="panel fixed inset-0 m-auto w-[min(420px,calc(100%-2rem))] rounded-[22px] p-5 text-[var(--ink)] backdrop:bg-black/35"
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="shortcuts-heading" className="text-base font-semibold">Keyboard shortcuts</h2>
        <button onClick={() => dialog.current.close()} aria-label="Close keyboard shortcuts" className="tile grid size-8 place-items-center rounded-full"><X size={15} /></button>
      </div>
      <dl className="divide-y divide-[var(--edge)]">
        {shortcuts.map(([action, keys]) => (
          <div key={action} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
            <dt>{action}</dt>
            <dd className="flex shrink-0 items-center gap-1">{keys.map((key) => <kbd key={key} className="tile rounded-md px-1.5 py-0.5 text-[11px]">{key}</kbd>)}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
