// Netlify Blobs: a private key/value store that functions can use with no setup.
import { getStore } from "@netlify/blobs";

const store = () => getStore({ name: "outreach", consistency: "strong" });

export async function getJSON(key, fallback) {
  const value = await store().get(key, { type: "json" });
  return value ?? fallback;
}

export const setJSON = (key, value) => store().setJSON(key, value);
export const remove = (key) => store().delete(key);

// Files (like pitch decks) are kept as raw bytes next to a little metadata.
export const setBytes = (key, bytes, metadata = {}) => store().set(key, bytes, { metadata });
export const getBytes = (key) => store().getWithMetadata(key, { type: "arrayBuffer" });
