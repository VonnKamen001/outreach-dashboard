// Small input cleaners for anything saved from the browser.
export const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const date = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
export const time = (v) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : "");
export const list = (v, max = 12, len = 40) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => str(String(x), len)).filter(Boolean).slice(0, max);
