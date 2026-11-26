import { businessProfileSchema, BUSINESS_FIELDS, type BusinessClaim, type BusinessField, type BusinessProfile, type BusinessSource } from "@/domain/business";
import type { NarrativeDocument, NarrativeParagraph } from "@/providers/sec/narrative";

export const BUSINESS_PIPELINE_VERSION = "business-3";
const patterns: Record<BusinessField, RegExp> = {
  activity: /\b(we (are|design|develop|manufacture|provide|operate)|company (is|provides)|principal (business|activity)|business consists|is a .{0,80}(retailer|bank|manufacturer|provider|company))\b/i,
  products: /\b(products?|services?|platforms?|brands?)\b/i,
  revenue: /\b(revenues?|sales|subscription|licens(?:e|ing)|fees|net interest|premiums|royalties)\b/i,
  customers: /\b(customers?|clients?|consumers?|distributors?|end.users?)\b/i,
  segments: /\b(segments?|business units?|operating divisions?)\b/i,
  geography: /\b(geograph|countries|international|United States|Europe|Asia|China)\b/i,
  drivers: /\b(demand|growth|margins?|capacity|innovation|scale|profitability)\b/i,
  strengths: /\b(patents?|intellectual property|competitive advantage|barriers? to entry)\b/i,
  dependencies: /\b(suppliers?|supply chain|depend|raw materials|interest rates|commodity prices)\b/i,
  competitors: /\b(competitors?|competition|compete)\b/i,
  risks: /\b(risk|adversely|uncertainty|cyclical|concentration)\b/i,
  history: /\b(founded|incorporated (in|under)|established in|acquired|acquisition)\b/i,
};

function relevance(field: BusinessField, text: string): number {
  let score = 0;
  if (/refer to|see (part|item)|order of presentation|information contained|annual report|forward.looking|table of contents|not incorporated by reference|not necessarily indicative/i.test(text)) score -= 20;
  if (/leader|excellence|enrich life|commitment/i.test(text)) score -= 2;
  if (field === "activity" && /we (design|develop|manufacture|provide|operate)|is a .{0,80}(retailer|bank|manufacturer|provider)/i.test(text)) score += 5;
  if (field === "products" && /portfolio|we (sell|offer|provide)|products (are|include)|services (include|comprise)/i.test(text)) score += 5;
  if (field === "revenue" && /we sell|subscription|licens|fees|interest income|premiums|royalties|contracts|net sales/i.test(text)) score += 5;
  if (field === "customers" && /customers (include|are)|sell.*to|sales.*to|OEM|distributor/i.test(text)) score += 4;
  if (field === "segments" && /business unit|reportable segments/i.test(text)) score += 5;
  if (field === "competitors" && /including|Samsung|competitors (include|are)/i.test(text)) score += 3;
  if (field === "risks" && /volatility|concentration|cyclical|adversely affect/i.test(text)) score += 4;
  if (field === "history" && /founded|incorporated in|established in/i.test(text)) score += 4;
  return score;
}

function sentences(p: NarrativeParagraph): string[] {
  // Avoid cutting decimals, Inc. and abbreviated names. Extractive mode makes no new claims.
  return p.text.split(/(?<=[.!?])\s+(?=[A-Z])/).filter((s) => s.length >= 60 && s.length <= 650 && !/\|/.test(s));
}

export function extractiveProfile(companyId: string, source: BusinessSource, document: NarrativeDocument, now: string): BusinessProfile {
  const all = Object.values(document.sections).flat();
  const sections = Object.fromEntries(BUSINESS_FIELDS.map((field) => {
    const ordered = field === "risks" ? [...(document.sections["1A"] ?? [])] : field === "drivers" ? [...(document.sections["7"] ?? []), ...(document.sections["1"] ?? [])] : [...(document.sections["1"] ?? [])];
    const used = new Set<string>();
    const claims: BusinessClaim[] = [];
    const candidates = ordered.flatMap((p) => sentences(p).filter((text) => patterns[field].test(text)).map((text) => ({ p, text, score: relevance(field, text) }))).filter((c) => c.score > -10).sort((a, b) => b.score - a.score);
    for (const { p, text } of candidates) {
        if (used.has(text)) continue;
        used.add(text);
        claims.push({ text: { en: text, es: null }, kind: "company_statement", presentation: "excerpt", sourceId: source.id, section: p.section, paragraph: p.id, quote: text });
        if (claims.length >= (field === "products" || field === "segments" ? 5 : 3)) break;
    }
    return [field, claims];
  })) as BusinessProfile["sections"];
  if (!all.length) throw new Error("No supported narrative sections found; profile not published");
  const profile = businessProfileSchema.parse({ version: 1, companyId, updatedAt: now, status: "partial", method: "extractive", model: null, pipelineVersion: BUSINESS_PIPELINE_VERSION, sources: [source], sections, segmentMetrics: [] });
  profile.segmentMetrics = extractSegmentRevenue(source, document);
  return profile;
}

/** Conservative prose extraction: explicit USD revenue, year and declared segment acronym only. */
export function extractSegmentRevenue(source: BusinessSource, document: NarrativeDocument): BusinessProfile["segmentMetrics"] {
  const business = document.sections["1"] ?? [];
  if (!source.periodEnd || !business.some((p) => /reportable segments/i.test(p.text))) return [];
  const names = new Map<string, string>();
  for (const p of business) {
    const m = p.text.match(/(?:^|•)([\w &-]+Business Unit)\s*\([“"]([A-Z]{2,8})[”"]\)/);
    if (m) names.set(m[2]!, m[1]!.trim());
  }
  const metrics: BusinessProfile["segmentMetrics"] = [];
  for (const p of business) {
    const match = p.text.match(/Total reported ([A-Z]{2,8}) revenue was \$([\d.]+) (billion|million) in (\d{4})[^.]*\./);
    if (!match || !names.has(match[1]!) || match[4] !== source.periodEnd.slice(0, 4)) continue;
    const value = Number(match[2]) * (match[3] === "billion" ? 1e9 : 1e6);
    if (!Number.isFinite(value)) continue;
    metrics.push({ name: { en: names.get(match[1]!)!, es: null }, value, unit: "USD", periodStart: null, periodEnd: source.periodEnd, sourceId: source.id, paragraph: p.id, quote: match[0] });
  }
  return metrics;
}

const normalize = (v: string) => v.replace(/\s+/g, " ").trim();
/** Mechanical grounding gate. Semantic correctness still requires review; UI discloses AI synthesis. */
export function validateGrounding(profile: BusinessProfile, document: NarrativeDocument): void {
  const paragraphs = new Map(Object.values(document.sections).flat().map((p) => [p.id, p]));
  const sources = new Set(profile.sources.map((s) => s.id));
  for (const claim of Object.values(profile.sections).flat()) {
    const p = paragraphs.get(claim.paragraph);
    if (!sources.has(claim.sourceId) || !p || p.section !== claim.section || !normalize(p.text).includes(normalize(claim.quote))) throw new Error(`Untraceable business claim: ${claim.paragraph}`);
    // No new numeric assertion in a synthesis. Translations may change decimal punctuation only.
    for (const text of [claim.text.en, claim.text.es ?? ""]) {
      const numbers = text.match(/\d+(?:[.,]\d+)*/g) ?? [];
      const quoteNumbers = (claim.quote.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
      if (numbers.some((n) => !quoteNumbers.includes(n.replace(/[.,]/g, "")))) throw new Error(`Unsupported number: ${claim.paragraph}`);
      const acronyms = text.match(/\b[A-Z][A-Z0-9]{1,}\b/g) ?? [];
      for (const acronym of acronyms) {
        if (["EE", "UU"].includes(acronym)) continue;
        if (!new RegExp(`\\b${acronym}s?\\b`).test(claim.quote)) throw new Error(`Unsupported product or acronym: ${acronym}`);
      }
    }
    if (claim.text.es && /\b(sell|sells|selling)\b/i.test(claim.text.en) && (/^\s*Vemos\b/i.test(claim.text.es) || !/vend|venta|comerciali|distribu/i.test(claim.text.es))) throw new Error(`Inconsistent sales translation: ${claim.paragraph}`);
  }
  // Compare quantitative output against the deterministic extraction, including period and scale.
  // A model cannot add or alter metrics even when a number appears somewhere in a filing.
  const expected = extractSegmentRevenue(profile.sources[0]!, document);
  for (const metric of profile.segmentMetrics) {
    if (!expected.some((m) => m.sourceId === metric.sourceId && m.paragraph === metric.paragraph && m.value === metric.value && m.unit === metric.unit && m.periodEnd === metric.periodEnd && m.periodStart === metric.periodStart && m.name.en === metric.name.en && m.quote === metric.quote)) throw new Error("Unsupported quantitative segment metric");
  }
}
