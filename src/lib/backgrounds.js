// Background choices for the dashboard. The first one is the default.
export const thumbOf = (b) => b.file.replace("/backgrounds/", "/backgrounds/thumbs/");
export const BACKGROUNDS = [
  { id: "la-jolla", name: "La Jolla sunset", file: "/backgrounds/la-jolla.jpg", base: "#6b4a33" },
  { id: "pacific-blue-hour", name: "Pacific blue hour", file: "/backgrounds/pacific-blue-hour.jpg", base: "#1b2650" },
  { id: "torrey-pines-morning", name: "Torrey Pines morning", file: "/backgrounds/torrey-pines-morning.jpg", base: "#8fa39b" },
  { id: "anza-borrego-dusk", name: "Anza-Borrego dusk", file: "/backgrounds/anza-borrego-dusk.jpg", base: "#5f3354" },
  { id: "bay-lights", name: "Bay lights", file: "/backgrounds/bay-lights.jpg", base: "#0b1020" },
];
export const DEFAULT_BACKGROUND = BACKGROUNDS[0].id;
export const backgroundById = (id) => BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];

// Paint the chosen background right away (and remember it for the next page load).
export function applyBackground(id) {
  const b = backgroundById(id);
  const root = document.documentElement;
  root.style.setProperty("--bg-image", `url("${b.file}")`);
  root.style.setProperty("--bg-base", b.base);
  try { localStorage.setItem("background", b.id); } catch {}
}
