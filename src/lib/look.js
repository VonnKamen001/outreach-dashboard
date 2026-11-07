import { useEffect, useState } from "react";

// Looks: "workspace" (default), "glass" (frosted panels over a photo) and "studio" (solid dark-green panels).
export const LOOKS = [
  { id: "workspace", name: "Workspace", note: "Light mint page, white cards, dark-green icon bar" },
  { id: "glass", name: "Glass", note: "Frosted panels over your background photo" },
  { id: "studio", name: "Studio", note: "Solid dark panels with green accents" },
];
const current = () => document.documentElement.dataset.look || "workspace";

export function setLook(id) {
  const look = LOOKS.some((l) => l.id === id) ? id : "workspace";
  document.documentElement.dataset.look = look;
  try { localStorage.setItem("ui-look", look); } catch {}
  window.dispatchEvent(new Event("lookchange"));
}

export function useLook() {
  const [look, set] = useState(current);
  useEffect(() => {
    const on = () => set(current());
    window.addEventListener("lookchange", on);
    return () => window.removeEventListener("lookchange", on);
  }, []);
  return look;
}
