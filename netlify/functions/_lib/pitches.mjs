// Stock pitches: what you'd say in a 3-slide, 3-minute pitch, plus the finished deck file.
import { randomUUID } from "node:crypto";
import { str } from "./clean.mjs";
import { getJSON, remove, setJSON } from "./store.mjs";

const KEY = "pitches";
export const DECK_TYPES = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const MAX_DECK = 5 * 1024 * 1024; // Netlify functions take requests up to about 6 MB
const STATUS = ["Draft", "Ready", "Pitched"];
const num = (v) => { const n = Number(String(v ?? "").replace(/[$,%x\s]/gi, "")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null; };

export const listPitches = () => getJSON(KEY, []);

export function cleanPitch(p = {}, old = {}) {
  const ticker = str(p.ticker, 12).toUpperCase().replace(/[^A-Z0-9.\-]/g, "");
  return {
    id: old.id || str(p.id, 60) || randomUUID(),
    ticker,
    company: str(p.company, 80),
    sector: str(p.sector, 60),
    call: p.call === "Short" ? "Short" : "Long",
    price: num(p.price),
    target: num(p.target),
    horizon: str(p.horizon, 40),
    overview: str(p.overview, 2000),
    thesis: (Array.isArray(p.thesis) ? p.thesis : []).slice(0, 3).map((x) => str(String(x ?? ""), 400)),
    comps: (Array.isArray(p.comps) ? p.comps : []).slice(0, 8).map((c) => ({
      name: str(c?.name, 60), ticker: str(c?.ticker, 12).toUpperCase(),
      evEbitda: num(c?.evEbitda), pe: num(c?.pe), evRev: num(c?.evRev),
    })),
    catalysts: str(p.catalysts, 1500),
    risks: str(p.risks, 1500),
    notes: str(p.notes, 3000),
    status: STATUS.includes(p.status) ? p.status : "Draft",
    deck: old.deck || null,
    createdAt: old.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function savePitch(p) {
  const all = await listPitches();
  const i = all.findIndex((x) => x.id === p?.id);
  const next = cleanPitch(p, i >= 0 ? all[i] : {});
  if (!next.ticker && !next.company) throw Object.assign(new Error("Add a ticker or company name."), { status: 400 });
  if (i >= 0) all[i] = next; else { if (all.length >= 100) throw Object.assign(new Error("You can keep up to 100 pitches."), { status: 400 }); all.unshift(next); }
  await setJSON(KEY, all);
  return next;
}

export async function deletePitch(id) {
  const all = await listPitches();
  await setJSON(KEY, all.filter((x) => x.id !== id));
  await remove(`decks/${id}`).catch(() => {});
}

export async function setDeck(id, deck) {
  const all = await listPitches();
  const p = all.find((x) => x.id === id);
  if (!p) throw Object.assign(new Error("That pitch doesn't exist anymore."), { status: 404 });
  p.deck = deck;
  p.updatedAt = new Date().toISOString();
  await setJSON(KEY, all);
  return p;
}

// Checks the file really is a PDF or PowerPoint, not just named like one.
export function deckKind(bytes, name) {
  const b = new Uint8Array(bytes.slice(0, 4));
  const ext = String(name).toLowerCase().split(".").pop();
  if (ext === "pdf" && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "pdf";
  if (ext === "pptx" && b[0] === 0x50 && b[1] === 0x4b) return "pptx";
  return null;
}
