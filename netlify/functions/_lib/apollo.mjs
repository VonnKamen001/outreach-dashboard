// Apollo: search people by title and location (no credits), then look up one person's email (uses credits).
import { getKey } from "./keys.mjs";

const API = "https://api.apollo.io/api/v1";

export class ApolloError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

async function call(path, body) {
  const key = await getKey("apollo");
  if (!key) throw new ApolloError("Apollo isn't connected.", "not_connected");
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json", "cache-control": "no-cache" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const msg = String(data.error || data.message || "");
  if (res.status === 401) throw new ApolloError("Apollo rejected the saved key.", "bad_key");
  if (res.status === 403) throw new ApolloError("Apollo needs a master API key for people search. Make one in Apollo → Settings → Integrations → API and reconnect.", "needs_master");
  if (res.status === 402 || /credit/i.test(msg)) throw new ApolloError("Apollo is out of credits.", "no_credits");
  if (res.status === 429) throw new ApolloError("Apollo's rate limit was hit.", "rate_limited");
  if (!res.ok) throw new ApolloError(msg || `Apollo error ${res.status}`, "apollo_error");
  return data;
}

export async function searchPeople({ titles = [], location, page = 1, perPage = 25 }) {
  const data = await call("/mixed_people/api_search", {
    person_titles: titles, person_locations: location ? [location] : [], page, per_page: perPage,
  });
  return (data.people || []).map((p) => ({
    apolloId: p.id, first_name: p.first_name || "", title: p.title || "", firm: p.organization?.name || "", hasEmail: p.has_email !== false,
  }));
}

export async function enrich(apolloId) {
  const data = await call("/people/match", { id: apolloId, reveal_personal_emails: false });
  const p = data.person;
  if (!p) return null;
  const email = p.email && !/email_not_unlocked|domain\.com$/i.test(p.email) ? p.email.toLowerCase() : null;
  return {
    apolloId, email, emailStatus: p.email_status || null,
    first_name: p.first_name || "", last_name: p.last_name || "", title: p.title || "",
    firm: p.organization?.name || "", domain: p.organization?.primary_domain || null,
    linkedin: p.linkedin_url ? p.linkedin_url.replace(/^http:\/\//i, "https://") : null,
  };
}
