// POST /api/apollo/find {first_name, last_name, firm, domain} → looks up a work email with Apollo.
// Each successful match uses Apollo credits.
import { getKey } from "./_lib/keys.mjs";
import { protect } from "./_lib/http.mjs";
import { json } from "./_lib/session.mjs";

export default protect(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const key = await getKey("apollo");
  if (!key) return json({ error: "Connect Apollo in Settings to look up emails.", code: "not_connected" }, 409);

  const { first_name = "", last_name = "", firm = "", domain = "" } = await req.json().catch(() => ({}));
  if (!first_name.trim() || !(firm.trim() || domain.trim())) return json({ error: "Add at least a first name and a firm." }, 400);

  const body = {
    first_name: first_name.trim(), last_name: last_name.trim(),
    ...(domain.trim() ? { domain: domain.trim() } : { organization_name: firm.trim() }),
    reveal_personal_emails: false,
  };
  const res = await fetch("https://api.apollo.io/api/v1/people/match", {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json", "cache-control": "no-cache" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) return json({ error: "Apollo rejected the saved key. Reconnect Apollo in Settings.", code: "reconnect" }, 401);
  if (res.status === 429) return json({ error: "Apollo's rate limit was hit. Wait a minute and try again." }, 429);
  if (!res.ok) return json({ error: data.error || `Apollo error ${res.status}` }, 502);

  const p = data.person;
  if (!p?.email || /email_not_unlocked/.test(p.email)) {
    return json({ found: false, message: p ? "Apollo found the person but no work email." : "Apollo couldn't find a match. Try adding the last name or the firm's website." });
  }
  return json({
    found: true,
    email: p.email,
    emailStatus: p.email_status || null,
    name: p.name || [p.first_name, p.last_name].filter(Boolean).join(" "),
    first_name: p.first_name || first_name,
    title: p.title || "",
    firm: p.organization?.name || firm,
    linkedin: p.linkedin_url || null,
  });
});

export const config = { path: "/api/apollo/find" };
