// Stock deck watchlist: up to 9 tickers with an optional note on why you're watching each.
// GET /api/watchlist[?list=crypto] → { items }
// POST /api/watchlist { action: "add", ticker, note } | { action: "remove", ticker } | { action: "note", ticker, note } | { action: "move", ticker, to }
import { str } from "./_lib/clean.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";
import { getJSON, setJSON } from "./_lib/store.mjs";

export const MAX_WATCH = 9;
// Plain tickers (AAPL, BRK.B) or TradingView's EXCHANGE:TICKER form (NASDAQ:CRDO).
const TICKER = /^([A-Z]{2,12}:)?[A-Z0-9][A-Z0-9.\-]{0,11}$/;
const clean = (t) => String(t || "").trim().toUpperCase().replace(/\s+/g, "");

export default protect(async (req) => {
  const KEY = new URL(req.url).searchParams.get("list") === "crypto" ? "watchlist-crypto" : "watchlist";
  const items = await getJSON(KEY, []);
  if (req.method === "GET") return json({ items });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const ticker = clean(body.ticker);
  const i = items.findIndex((x) => x.ticker === ticker);

  if (body.action === "add") {
    if (!TICKER.test(ticker)) return json({ error: "That doesn't look like a ticker. Try something like AAPL or NASDAQ:CRDO." }, 400);
    if (i >= 0) return json({ error: `${ticker} is already in your deck.` }, 400);
    if (items.length >= MAX_WATCH) return json({ error: `Your deck holds up to ${MAX_WATCH} stocks. Remove one first.` }, 400);
    items.unshift({ ticker, note: str(body.note, 160), addedAt: new Date().toISOString() });
  } else if (body.action === "remove") {
    if (i >= 0) items.splice(i, 1);
  } else if (body.action === "note") {
    if (i < 0) return json({ error: "That stock isn't in your deck." }, 404);
    items[i].note = str(body.note, 160);
  } else if (body.action === "move") {
    if (i < 0) return json({ error: "That stock isn't in your deck." }, 404);
    const [it] = items.splice(i, 1);
    items.splice(Math.max(0, Math.min(items.length, Number(body.to) || 0)), 0, it);
  } else return json({ error: "Unknown action." }, 400);

  await setJSON(KEY, items);
  return json({ ok: true, items });
});

export const config = { path: "/api/watchlist" };
