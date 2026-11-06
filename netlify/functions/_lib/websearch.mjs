// Backup when Apollo can't help: Brave web search finds public LinkedIn profiles through the search engine
// (LinkedIn itself is never opened), then the person's email or the firm's email format.
import { getKey } from "./keys.mjs";
import { domainForFirm } from "../../../src/lib/firms.js";

export class SearchError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

export async function brave(q, count = 10, key) {
  key ||= await getKey("brave");
  if (!key) throw new SearchError("Add a Brave Search key to use web search.", "not_connected");
  const res = await fetch(`https://api.search.brave.com/res/v1/web/search?${new URLSearchParams({ q, count: String(count) })}`, {
    headers: { accept: "application/json", "X-Subscription-Token": key },
  });
  if (res.status === 401 || res.status === 403) throw new SearchError("Brave rejected the search key.", "bad_key");
  if (res.status === 429) throw new SearchError("Brave's search limit was hit.", "rate_limited");
  if (!res.ok) throw new SearchError(`Brave search error ${res.status}`, "search_error");
  const data = await res.json().catch(() => ({}));
  return (data.web?.results || []).map((r) => ({ title: r.title || "", url: r.url || "", text: `${r.title || ""} ${r.description || ""} ${(r.extra_snippets || []).join(" ")}`.replace(/<[^>]+>/g, "") }));
}

const clean = (s = "") => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

// "Jane Doe - Investment Banking Analyst - Houlihan Lokey | LinkedIn"
function parseProfile(r) {
  if (!/linkedin\.com\/in\//i.test(r.url)) return null;
  const parts = r.title.replace(/\s*\|\s*LinkedIn.*$/i, "").split(/\s+[-–|]\s+/).map((s) => s.trim()).filter(Boolean);
  const name = (parts[0] || "").replace(/,.*$/, "").replace(/\s*\(.*?\)\s*/g, " ").trim();
  const words = name.split(/\s+/);
  if (words.length < 2 || words.length > 4) return null;
  const firm = parts.length >= 3 ? parts[parts.length - 1] : (parts[1] || "").split(/\s+at\s+/i)[1] || "";
  const title = parts.length >= 3 ? parts[1] : (parts[1] || "").split(/\s+at\s+/i)[0] || "";
  if (!firm) return null;
  return { first_name: words[0], last_name: words[words.length - 1], title, firm, linkedin: r.url.split("?")[0] };
}

export async function findPeopleWeb({ titles, locations = [], want = 5, skip = new Set() }) {
  const out = [];
  // every location with every title, mixed so each place gets a turn
  const queries = locations.flatMap((loc, i) => titles.slice(0, 3).map((t, j) => ({ t, loc, order: j * 10 + i }))).sort((a, b) => a.order - b.order).slice(0, 8);
  for (const { t, loc } of queries) {
    if (out.length >= want) break;
    const rs = await brave(`site:linkedin.com/in "${t}" "${loc}"`, 20);
    for (const r of rs) {
      const p = parseProfile(r);
      if (p && !skip.has(p.linkedin) && !out.some((x) => x.linkedin === p.linkedin)) out.push(p);
      if (out.length >= want) break;
    }
  }
  return out;
}

const SKIP_HOSTS = /linkedin|wikipedia|bloomberg|crunchbase|glassdoor|indeed|zoominfo|rocketreach|facebook|twitter|x\.com|instagram|youtube|reuters|wsj|pitchbook/i;

export async function firmDomain(firm) {
  const known = domainForFirm(firm);
  if (known) return known;
  const rs = await brave(`${firm} official website`, 5);
  for (const r of rs) {
    try {
      const host = new URL(r.url).hostname.replace(/^www\./, "");
      if (!SKIP_HOSTS.test(host)) return host;
    } catch {}
  }
  return null;
}

/* ───────────── email formats ───────────── */

export const FORMATS = {
  "first.last": (f, l) => `${f}.${l}`,
  flast: (f, l) => `${f[0]}${l}`,
  firstlast: (f, l) => `${f}${l}`,
  first_last: (f, l) => `${f}_${l}`,
  "f.last": (f, l) => `${f[0]}.${l}`,
  firstl: (f, l) => `${f}${l[0]}`,
  first: (f) => f,
  lastf: (f, l) => `${l}${f[0]}`,
};

export function formatOf(local, first, last) {
  const f = clean(first), l = clean(last);
  if (!f || !l) return null;
  for (const [name, make] of Object.entries(FORMATS)) if (make(f, l) === local.toLowerCase()) return name;
  return null;
}
export const makeEmail = (format, first, last, domain) => {
  const f = clean(first), l = clean(last);
  return f && l && FORMATS[format] ? `${FORMATS[format](f, l)}@${domain}` : null;
};

// Reads phrases like "first.last (ex. jane.doe@hl.com)" from email-format pages in search results.
function formatFromText(text) {
  const t = text.toLowerCase();
  if (/first\.last|firstname\.lastname|\[first\]\.\[last\]/.test(t)) return "first.last";
  if (/first_last|firstname_lastname/.test(t)) return "first_last";
  if (/first initial last|\bflast\b|\[f\]\[last\]|first_initial last/.test(t)) return "flast";
  if (/firstlast|firstnamelastname/.test(t)) return "firstlast";
  return null;
}

// Tries, in order: the person's own email in search results, a format you've already had delivered at that
// firm, then the firm's published email format. Returns {email, how} or null.
export async function findEmailWeb(p, { knownFormats = {} } = {}) {
  const domain = p.domain || (await firmDomain(p.firm));
  if (!domain) return null;
  const name = `${p.first_name} ${p.last_name}`;
  const at = new RegExp(`[a-z0-9._%+-]+@${domain.replace(/\./g, "\\.")}`, "gi");

  const own = await brave(`"${name}" "@${domain}"`, 10);
  const f = clean(p.first_name), l = clean(p.last_name);
  for (const r of own) {
    for (const e of r.text.match(at) || []) {
      const local = e.split("@")[0].toLowerCase();
      if (local.includes(l) || (local.includes(f) && local.length <= f.length + 2)) return { email: e.toLowerCase(), how: "web", domain };
    }
  }
  if (knownFormats[domain]) return { email: makeEmail(knownFormats[domain], p.first_name, p.last_name, domain), how: "your format", domain };

  const fmt = await brave(`${p.firm} email format "@${domain}"`, 10);
  for (const r of fmt) {
    const format = formatFromText(r.text);
    if (format) return { email: makeEmail(format, p.first_name, p.last_name, domain), how: "firm format", domain };
  }
  return null;
}
