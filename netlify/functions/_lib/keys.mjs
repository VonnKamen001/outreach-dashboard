// Stored API keys for services people connect during setup.
import { getJSON, remove, setJSON } from "./store.mjs";
import { sealSecret, unsealSecret } from "./seal.mjs";

const path = (service) => `keys/${service}`;

export async function saveKey(service, key) {
  await setJSON(path(service), { ...(await sealSecret(key)), connectedAt: new Date().toISOString(), last4: key.slice(-4) });
}
export async function getKey(service) {
  const rec = await getJSON(path(service), null);
  return rec ? unsealSecret(rec) : null;
}
export async function keyInfo(service) {
  const rec = await getJSON(path(service), null);
  return rec ? { connected: true, connectedAt: rec.connectedAt, last4: rec.last4 } : { connected: false };
}
export const removeKey = (service) => remove(path(service));

// The AI key can come from Netlify's settings or from setup.
export async function anthropicKey() {
  return process.env.ANTHROPIC_API_KEY || (await getKey("anthropic"));
}
