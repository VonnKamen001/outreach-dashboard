// Known finance firms by email domain, with a tier. Shared by the browser and the functions.
export const TIERS = ["Bulge bracket", "Elite boutique", "Middle market", "Boutique", "Commercial bank", "Buy side", "Other"];

const F = (name, tier, ...domains) => domains.map((d) => [d, { name, tier }]);

const KNOWN = new Map([
  ...F("Goldman Sachs", "Bulge bracket", "gs.com", "goldmansachs.com"),
  ...F("J.P. Morgan", "Bulge bracket", "jpmorgan.com", "jpmchase.com", "jpmorganchase.com"),
  ...F("Morgan Stanley", "Bulge bracket", "morganstanley.com", "ms.com"),
  ...F("BofA Securities", "Bulge bracket", "bofa.com", "bankofamerica.com"),
  ...F("Citi", "Bulge bracket", "citi.com", "citigroup.com"),
  ...F("Barclays", "Bulge bracket", "barclays.com"),
  ...F("Deutsche Bank", "Bulge bracket", "db.com"),
  ...F("UBS", "Bulge bracket", "ubs.com"),
  ...F("Wells Fargo", "Bulge bracket", "wellsfargo.com", "wf.com"),
  ...F("RBC Capital Markets", "Bulge bracket", "rbccm.com", "rbc.com"),
  ...F("Evercore", "Elite boutique", "evercore.com"),
  ...F("Lazard", "Elite boutique", "lazard.com"),
  ...F("PJT Partners", "Elite boutique", "pjtpartners.com"),
  ...F("Centerview Partners", "Elite boutique", "centerview.com", "centerviewpartners.com"),
  ...F("Moelis", "Elite boutique", "moelis.com"),
  ...F("Perella Weinberg", "Elite boutique", "pwpartners.com"),
  ...F("Guggenheim", "Elite boutique", "guggenheimpartners.com"),
  ...F("Qatalyst", "Elite boutique", "qatalyst.com"),
  ...F("Houlihan Lokey", "Middle market", "hl.com"),
  ...F("Jefferies", "Middle market", "jefferies.com"),
  ...F("William Blair", "Middle market", "williamblair.com"),
  ...F("Harris Williams", "Middle market", "harriswilliams.com"),
  ...F("Piper Sandler", "Middle market", "psc.com", "pipersandler.com"),
  ...F("Baird", "Middle market", "rwbaird.com", "baird.com"),
  ...F("Raymond James", "Middle market", "raymondjames.com"),
  ...F("Lincoln International", "Middle market", "lincolninternational.com"),
  ...F("Stifel", "Middle market", "stifel.com"),
  ...F("KeyBanc", "Middle market", "key.com"),
  ...F("Cowen / TD", "Middle market", "tdsecurities.com", "cowen.com"),
  ...F("Lazard Middle Market", "Middle market", "lazardmm.com"),
  ...F("Blackstone", "Buy side", "blackstone.com"),
  ...F("KKR", "Buy side", "kkr.com"),
  ...F("Apollo", "Buy side", "apollo.com"),
  ...F("Carlyle", "Buy side", "carlyle.com"),
  ...F("Bain Capital", "Buy side", "baincapital.com"),
  ...F("PIMCO", "Buy side", "pimco.com"),
  ...F("Capital Group", "Buy side", "capgroup.com"),
]);

export function knownFirm(email = "") {
  const domain = String(email).split("@")[1]?.toLowerCase() || "";
  if (!domain) return null;
  if (KNOWN.has(domain)) return KNOWN.get(domain);
  // match subdomains like mail.gs.com
  for (const [d, f] of KNOWN) if (domain.endsWith(`.${d}`)) return f;
  return null;
}

const byName = new Map([...KNOWN.values()].map((f) => [f.name.toLowerCase(), f.tier]));

export function guessTier(firmName = "") {
  return byName.get(firmName.toLowerCase()) || "";
}

// The email domain for a firm name we know, e.g. "Houlihan Lokey" → "hl.com".
export function domainForFirm(firmName = "") {
  const want = firmName.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!want) return null;
  for (const [domain, f] of KNOWN) {
    const have = f.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (have === want || (want.length > 4 && (have.startsWith(want) || want.startsWith(have)))) return domain;
  }
  return null;
}
