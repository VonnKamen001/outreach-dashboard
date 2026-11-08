// Color themes for the Workspace look. Each one sets a handful of CSS variables the look is built from.
export const PALETTES = [
  { id: "forest", name: "Forest", deep: "#0f2a21", deep2: "#13392b", soft: "#bdf0d6", soft2: "#e3f6ec", strong: "#0f9f6e", strong2: "#34d399", strong3: "#a7e9c9", ink: "#0f3a2c", warm: "#f2883a", warmSoft: "#ffd2ae", warmTint: "#fff2e6", tint1: "#d3efe2", tint2: "#e3f3ec", base: "#f1f6f3", text: "#10231c", dbase: "#0a1913", dpanel: "#10241c", dtile: "#132b22", dtile2: "#18352a", glow: "#1b5440", glow2: "#0f3327" },
  { id: "midnight", name: "Midnight", deep: "#111b3d", deep2: "#1c2c5e", soft: "#cfdcff", soft2: "#e6edff", strong: "#3b6ef5", strong2: "#6d93ff", strong3: "#b9cbff", ink: "#16296b", warm: "#ff7a59", warmSoft: "#ffc9b8", warmTint: "#fff0eb", tint1: "#dbe5fb", tint2: "#e8eefc", base: "#f2f5fb", text: "#121a33", dbase: "#0a0f22", dpanel: "#111a35", dtile: "#15203f", dtile2: "#1b294f", glow: "#24407e", glow2: "#142554" },
  { id: "plum", name: "Plum", deep: "#2a1438", deep2: "#401f55", soft: "#ead6fb", soft2: "#f4eafd", strong: "#8b5cf6", strong2: "#a98bfa", strong3: "#d8c8fd", ink: "#3f1d5a", warm: "#f59e0b", warmSoft: "#fcd9a0", warmTint: "#fff5e3", tint1: "#ece0f8", tint2: "#f3ecfa", base: "#f8f5fb", text: "#1f1129", dbase: "#140a1c", dpanel: "#1d1029", dtile: "#241433", dtile2: "#2d1a40", glow: "#57307a", glow2: "#321a48" },
  { id: "espresso", name: "Espresso", deep: "#2a1c12", deep2: "#3f2a1b", soft: "#f2dcc0", soft2: "#f9eee0", strong: "#b86b32", strong2: "#d99b66", strong3: "#edcfae", ink: "#4a2d16", warm: "#2f8f7a", warmSoft: "#b7e2d6", warmTint: "#e8f6f1", tint1: "#f0e3d2", tint2: "#f6eee3", base: "#faf6f0", text: "#24180f", dbase: "#140d08", dpanel: "#1e150e", dtile: "#261b12", dtile2: "#302218", glow: "#5a3a22", glow2: "#33220f" },
  { id: "graphite", name: "Graphite", deep: "#17181b", deep2: "#2a2c31", soft: "#e2f59a", soft2: "#f1fad0", strong: "#65a30d", strong2: "#a3d635", strong3: "#d6ee9c", ink: "#2f3d0a", warm: "#f97316", warmSoft: "#fed2b0", warmTint: "#fff1e6", tint1: "#e6e8e2", tint2: "#eef0ea", base: "#f5f5f2", text: "#17181b", dbase: "#0d0e10", dpanel: "#16171a", dtile: "#1c1d21", dtile2: "#24262b", glow: "#3a3d44", glow2: "#202226" },
  { id: "ocean", name: "Ocean", deep: "#0b2c33", deep2: "#11434c", soft: "#bfeeee", soft2: "#e1f7f7", strong: "#0e97a5", strong2: "#3cc4cf", strong3: "#a9e3e7", ink: "#0b3d44", warm: "#f2883a", warmSoft: "#ffd2ae", warmTint: "#fff2e6", tint1: "#d4eef0", tint2: "#e5f4f5", base: "#f1f7f7", text: "#0d2327", dbase: "#071a1e", dpanel: "#0d252a", dtile: "#102d33", dtile2: "#153840", glow: "#1a5862", glow2: "#0e353c" },
];
export const DEFAULT_PALETTE = "forest";
export const paletteById = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];

const KEYS = ["deep", "deep2", "soft", "soft2", "strong", "strong2", "strong3", "ink", "warm", "warmSoft", "warmTint", "tint1", "tint2", "base", "text", "dbase", "dpanel", "dtile", "dtile2", "glow", "glow2"];
const cssName = (k) => `--p-${k.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`)}`;

export function applyPalette(id) {
  const p = paletteById(id);
  const css = KEYS.map((k) => `${cssName(k)}:${p[k]}`).join(";");
  const root = document.documentElement.style;
  for (const k of KEYS) root.setProperty(cssName(k), p[k]);
  document.documentElement.dataset.palette = p.id;
  try { localStorage.setItem("ws-palette", p.id); localStorage.setItem("ws-palette-vars", css); } catch {}
  window.dispatchEvent(new Event("palettechange"));
}
