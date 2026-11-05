import { useEffect, useState } from "react";

// Smoky glass is the default; "light" switches to frosted daylight glass.
export function useTheme() {
  const [light, setLight] = useState(() => document.documentElement.classList.contains("light"));
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    try { localStorage.setItem("theme", light ? "light" : "dark"); } catch {}
  }, [light]);
  return [light, () => setLight((l) => !l)];
}
