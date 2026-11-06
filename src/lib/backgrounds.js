// Background choices for the dashboard. The first one is the default.
export const thumbOf = (b) => b.file.replace("/backgrounds/", "/backgrounds/thumbs/");
export const BACKGROUNDS = [
  { id: "la-jolla", name: "La Jolla sunset", file: "/backgrounds/la-jolla.jpg", base: "#6b4a33" },
  { id: "pine-forest", name: "Pine forest", file: "/backgrounds/pine-forest.jpg", base: "#513c25" },
  { id: "alpine-village", name: "Alpine village", file: "/backgrounds/alpine-village.jpg", base: "#594744" },
  { id: "lakeside-sunset", name: "Lakeside sunset", file: "/backgrounds/lakeside-sunset.jpg", base: "#745444" },
  { id: "mountain-valley", name: "Mountain valley", file: "/backgrounds/mountain-valley.jpg", base: "#695245" },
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
