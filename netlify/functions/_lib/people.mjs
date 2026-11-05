// Helpers for turning email addresses into people/firms, and spotting likely outreach.
import { knownFirm } from "../../../src/lib/firms.js";

export const PERSONAL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "icloud.com", "me.com", "mac.com", "hotmail.com",
  "outlook.com", "live.com", "msn.com", "aol.com", "proton.me", "protonmail.com", "comcast.net",
]);

const AUTOMATED = /^(no-?reply|do-?not-?reply|noreply|support|help|info|billing|receipts?|orders?|notifications?|alerts?|team|hello|contact|admissions|registrar|privacy|security|mailer-daemon|postmaster)([.+_-]|@|$)/i;

const OUTREACH = /intern|coffee|\bchat\b|network|recruit|analyst|associate|banking|\bib\b|investment|finance|private equity|hedge fund|opportunit|resume|résumé|informational|introduc|career|advice|superday|application|position|alum|reaching out|quick call|\b1[05] min|learn more about|your experience|your path/i;

export function parseAddressList(value = "") {
  const out = [];
  const re = /(?:"?([^"<,]*?)"?\s*<([^<>\s]+@[^<>\s]+)>)|([^\s,<>"]+@[^\s,<>"]+)/g;
  let m;
  while ((m = re.exec(value))) {
    const email = (m[2] || m[3]).trim().toLowerCase();
    const name = (m[1] || "").trim().replace(/^'+|'+$/g, "");
    out.push({ email, name });
  }
  return out;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function nameFromAddress({ name, email }) {
  if (name && !name.includes("@")) return name;
  const local = email.split("@")[0].replace(/\d+/g, "");
  const parts = local.split(/[._-]+/).filter((p) => p.length > 1);
  return parts.length ? parts.map(cap).join(" ") : "";
}

export const firstNameOf = (addr) => nameFromAddress(addr).split(/\s+/)[0] || "";

export function domainOf(email) {
  return (email.split("@")[1] || "").toLowerCase();
}

export function firmFromEmail(email) {
  const known = knownFirm(email);
  if (known) return known.name;
  const domain = domainOf(email);
  if (!domain || PERSONAL_DOMAINS.has(domain)) return "";
  const labels = domain.split(".");
  // handle two-part suffixes like co.uk / com.au
  const twoPart = labels.length > 2 && labels[labels.length - 2].length <= 3 && labels[labels.length - 1].length === 2;
  const label = labels[labels.length - (twoPart ? 3 : 2)] || labels[0];
  if (domain.endsWith(".edu")) return label.toUpperCase();
  return label.length <= 3 ? label.toUpperCase() : cap(label);
}

// Returns { likely, reason } for a sent message.
export function classify({ to, subject = "", snippet = "", isReply, recipients }) {
  const domain = domainOf(to.email);
  if (AUTOMATED.test(to.email)) return { likely: false, reason: "Automated address" };
  if (isReply) return { likely: false, reason: "Your reply to their email" };
  if (OUTREACH.test(`${subject} ${snippet}`)) return { likely: true, reason: "Mentions recruiting or networking" };
  if (recipients > 3) return { likely: false, reason: "Group email" };
  if (PERSONAL_DOMAINS.has(domain)) return { likely: false, reason: "Personal address" };
  if (domain.endsWith(".edu")) return { likely: false, reason: "School address" };
  return { likely: true, reason: "Work address" };
}

export function decodeEntities(s = "") {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
