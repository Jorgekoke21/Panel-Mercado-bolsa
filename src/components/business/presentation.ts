import type { BusinessClaim, BusinessField, BusinessProfile } from "@/domain/business";

/** Compatible with the repository's Node 20.9 minimum; preserves input order. */
export function groupBusinessRows<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row); else groups.set(key, [row]);
  }
  return groups;
}

/** Selection only: no generated prose, database writes or changes to original claims. */
export function selectBusinessClaims(profile: BusinessProfile | null, field: BusinessField): BusinessClaim[] {
  if (!profile) return [];
  let claims = [...profile.sections[field]];
  if (field === "history") return claims.filter((c) => !/\b(Mr\.?|Ms\.?|he|she|chief|president|director|executive|board|positions|cofounded|co-founded|compete|competes|competitors|leases|employees)\b/i.test(c.text.en) && /\b(founded|incorporated|established|acquisition|acquired|divest|spin.off|merger|expanded|expansion)\b/i.test(c.text.en));
  if (field === "activity") {
    // Existing product claims sometimes contain the strongest description of the issuer.
    // Reusing their citation corrects selection without regenerating stored profiles.
    claims.push(...profile.sections.products.filter((c) => /(?:the company|we) (designs?|develops?|manufactures?|markets?)|our product portfolio|global delivery model/i.test(c.text.en)));
    claims = claims.filter((c) => !/equal opportunity|inclusion|diversity|employees|human capital|workforce|well.being|health and safety|learning program|our purpose|our mission|sustainable world|number of patents/i.test(c.text.en));
    const score = (c: BusinessClaim) => /(?:the company|we) (designs?|develops?).{0,30}(manufactur|market)|our product portfolio|is organized into.{0,35}business segments/i.test(c.text.en) ? 50 : /is a.{0,65}(bank|retailer|holding company|provider|manufacturer)|global delivery model/i.test(c.text.en) ? 40 : /jurisdictions|restrictions|regulations|tariffs|website at/i.test(c.text.en) ? -20 : 0;
    claims.sort((a, b) => score(b) - score(a));
  }
  if (field === "products") {
    claims = claims.filter((c) => !/learning program|following.{0,100}:\s*$/i.test(c.text.en) && (!/success depends|intellectual property|patents|manufacturing infrastructure/i.test(c.text.en) || /products (include|are)|we (offer|sell)|product portfolio/i.test(c.text.en)));
    const score = (c: BusinessClaim) => (c.presentation === "synthesis" && c.text.en.length < 250 ? 25 : 0) + (/(?:company|segment) (designs|develops|manufactures)|products are|devices|broad portfolio/i.test(c.text.en) ? 30 : /products include|services (include|comprise)|platform (provides|enables)|portfolio of fee.based/i.test(c.text.en) ? 20 : 0);
    claims.sort((a, b) => score(b) - score(a));
  }
  return claims.filter((c, i, all) => all.findIndex((v) => v.text.en === c.text.en) === i);
}

/** Visible excerpts end with an ellipsis; full claim and exact quote remain in the drawer. */
export function claimPreview(text: string, max = 230): string {
  if (text.length <= max) return text;
  const sentence = text.slice(0, max).match(/^.{50,}?[.!?](?=\s|$)/)?.[0];
  return sentence ?? `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

const terms = [/\bDRAM\b/, /\bNAND\b/, /\bHBM\b/, /\bNOR\b/, /\bOEMs?\b/, /\bSSD\b/];
export function documentedTerms(claims: BusinessClaim[]): string[] {
  return terms.flatMap((pattern) => claims.some((c) => pattern.test(c.text.en) && pattern.test(c.quote)) ? [pattern.source.replace(/\\b/g, "").replace("s?", "")] : []);
}

const locations = [
  ["Taiwan", "Taiwán"], ["Singapore", "Singapur"], ["Japan", "Japón"], ["United States", "Estados Unidos"], ["Malaysia", "Malasia"], ["China", "China"], ["India", "India"], ["United Kingdom", "Reino Unido"], ["Canada", "Canadá"], ["Mexico", "México"], ["Germany", "Alemania"], ["France", "Francia"], ["Brazil", "Brasil"], ["Australia", "Australia"], ["Europe", "Europa"], ["Asia", "Asia"], ["North America", "Norteamérica"], ["Latin America", "Latinoamérica"], ["Africa", "África"], ["Middle East", "Oriente Medio"], ["Indonesia", "Indonesia"], ["South Korea", "Corea del Sur"], ["Italy", "Italia"], ["Spain", "España"], ["Ireland", "Irlanda"], ["Switzerland", "Suiza"],
] as const;
export function geographicMentions(claims: BusinessClaim[]) {
  return locations.flatMap(([en, es]) => {
    const claim = claims.find((c) => new RegExp(`\\b${en}\\b`, "i").test(c.text.en) && new RegExp(`\\b${en}\\b`, "i").test(c.quote));
    return claim ? [{ en, es, claim }] : [];
  });
}

export function riskCategory(claim: BusinessClaim) {
  const text = claim.text.en;
  if (/export|tariff|geopolit|war|China|sanction/i.test(text)) return "geopolitical";
  if (/regulat|legislat|compliance|legal/i.test(text)) return "regulatory";
  if (/supply chain|supplier|raw material/i.test(text)) return "supply";
  if (/cyclical|demand|price volatility|market conditions/i.test(text)) return "market";
  if (/competit/i.test(text)) return "competitive";
  if (/liquidity|debt|currency|credit|interest rate/i.test(text)) return "financial";
  if (/technology|cyber|patent|innovation/i.test(text)) return "technology";
  if (/manufactur|operation|production/i.test(text)) return "operational";
  return "otherRisk";
}
