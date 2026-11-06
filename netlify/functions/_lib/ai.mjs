// One short call to Claude with the saved AI key.
import { anthropicKey } from "./keys.mjs";

export const MODEL = () => process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";

export async function askClaude(prompt, maxTokens = 700) {
  const key = await anthropicKey();
  if (!key) throw Object.assign(new Error("Connect an AI key in Settings to use this."), { status: 503, code: "no_api_key" });
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message || `Anthropic API error ${res.status}`), { status: 502, code: "ai_error" });
  return (data.content || []).map((c) => c.text || "").join("").trim();
}
