// Encrypts the Gmail refresh token before it is written to Blobs (AES-256-GCM).
// The key is derived from GMAIL_CLIENT_SECRET, which lives only in Netlify env vars.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getJSON as _get, setJSON as _set } from "./store.mjs";

const key = (secret = process.env.GMAIL_CLIENT_SECRET) => {
  if (!secret) throw new Error("GMAIL_CLIENT_SECRET is not set");
  return createHash("sha256").update(`${secret}:outreach-gmail-token`).digest();
};

export function seal(text, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function unseal(sealed, secret) {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

/* ───────────── keys people paste in (Apollo, Anthropic) ───────────── */
// Encrypted with ENCRYPTION_SECRET if set, otherwise with a random key generated once per site.
async function vaultKey(src) {
  if (src === "env") {
    if (!process.env.ENCRYPTION_SECRET) throw new Error("ENCRYPTION_SECRET was removed");
    return createHash("sha256").update(`${process.env.ENCRYPTION_SECRET}:outreach-vault`).digest();
  }
  let k = await _get("vault/key", null);
  if (!k) { k = randomBytes(32).toString("base64"); await _set("vault/key", k); }
  return Buffer.from(k, "base64");
}

export async function sealSecret(text) {
  const src = process.env.ENCRYPTION_SECRET ? "env" : "blob";
  const key = await vaultKey(src);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return { src, v: [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".") };
}

export async function unsealSecret(sealed) {
  try {
    const key = await vaultKey(sealed.src);
    const [iv, tag, body] = sealed.v.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch {
    return null; // key changed or data damaged: treat as not connected
  }
}
