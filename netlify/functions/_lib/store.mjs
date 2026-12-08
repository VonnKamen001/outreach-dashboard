// Netlify Blobs: a private key/value store that functions can use with no setup.
//
// Every signed-in person gets their own space. Each request runs "as" one user (see runAs, used by
// protect() and the scheduled jobs), and every key is quietly prefixed with that user's folder.
// The owner keeps the original, unprefixed keys, so the data from before accounts existed stays theirs.
// A few keys are shared by the whole site (GLOBAL below). Reading or writing anything else with no
// user set throws, so a forgotten runAs can never fall through into someone else's data.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { OWNER_EMAIL } from "./config.mjs";

const store = () => getStore({ name: "outreach", consistency: "strong" });
const als = new AsyncLocalStorage();

// Site-wide keys: the encryption key, the session key, the list of users, and the Google app credentials.
const GLOBAL = /^(vault\/key|site\/|users\/index$|keys\/google$)/;

export const isOwnerEmail = (email) => Boolean(email) && email.toLowerCase() === OWNER_EMAIL;
export function userFor(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) throw new Error("A user needs an email");
  const owner = isOwnerEmail(e);
  return { email: e, owner, prefix: owner ? "" : `u/${createHash("sha256").update(e).digest("hex").slice(0, 24)}/` };
}

export const runAs = (user, fn) => als.run(user, fn);
export const currentUser = () => als.getStore() || null;

function scoped(key) {
  if (GLOBAL.test(key)) return key;
  const u = als.getStore();
  if (!u) throw new Error(`No signed-in user for "${key}"`);
  return u.prefix + key;
}

export async function getJSON(key, fallback) {
  const value = await store().get(scoped(key), { type: "json" });
  return value ?? fallback;
}

export const setJSON = (key, value) => store().setJSON(scoped(key), value);
export const remove = (key) => store().delete(scoped(key));

// Files (like pitch decks) are kept as raw bytes next to a little metadata.
export const setBytes = (key, bytes, metadata = {}) => store().set(scoped(key), bytes, { metadata });
export const getBytes = (key) => store().getWithMetadata(scoped(key), { type: "arrayBuffer" });

/* ───────────── the list of people who have signed in (for the scheduled jobs) ───────────── */

export async function rememberUser(user) {
  const list = (await store().get("users/index", { type: "json" })) || [];
  if (list.some((u) => u.email === user.email)) return;
  list.push({ email: user.email, since: new Date().toISOString() });
  await store().setJSON("users/index", list);
}

// Everyone the scheduled jobs should work for. The owner is always included, even before signing in again.
export async function everyone() {
  const list = (await store().get("users/index", { type: "json" })) || [];
  const emails = new Set([OWNER_EMAIL, ...list.map((u) => u.email)]);
  return [...emails].map(userFor);
}

// Runs a job once per user, one after another, so one person's failure doesn't stop the rest.
export async function forEachUser(job) {
  const results = [];
  for (const user of await everyone()) {
    try {
      results.push({ user: user.owner ? "owner" : user.prefix.slice(2, 8), ...(await runAs(user, job)) });
    } catch (err) {
      results.push({ user: user.owner ? "owner" : user.prefix.slice(2, 8), error: err.message });
    }
  }
  return results;
}
