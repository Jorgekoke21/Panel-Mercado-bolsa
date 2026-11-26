import { z } from "zod";

export const BUSINESS_FIELDS = ["activity", "products", "revenue", "customers", "segments", "geography", "drivers", "strengths", "dependencies", "competitors", "risks", "history"] as const;
export type BusinessField = (typeof BUSINESS_FIELDS)[number];
export const localizedTextSchema = z.object({ en: z.string().min(1).max(1800), es: z.string().min(1).max(1800).nullable() });
export const businessClaimSchema = z.object({
  text: localizedTextSchema,
  kind: z.enum(["company_statement", "documented", "interpretation"]),
  presentation: z.enum(["excerpt", "synthesis"]).optional(),
  sourceId: z.string(),
  section: z.enum(["1", "1A", "7"]),
  paragraph: z.string(),
  quote: z.string().min(20).max(2400),
});
export type BusinessClaim = z.infer<typeof businessClaimSchema>;
export const businessSourceSchema = z.object({
  id: z.string(), cik: z.string().regex(/^\d{10}$/), accession: z.string().regex(/^\d{10}-\d{2}-\d{6}$/),
  form: z.literal("10-K"), url: z.url().refine((v) => new URL(v).hostname === "www.sec.gov"),
  filedAt: z.iso.date(), periodEnd: z.iso.date().nullable(), retrievedAt: z.iso.datetime(),
  hash: z.string().regex(/^[a-f0-9]{64}$/), sections: z.array(z.enum(["1", "1A", "7"])),
});
export type BusinessSource = z.infer<typeof businessSourceSchema>;
export const segmentMetricSchema = z.object({
  name: localizedTextSchema, value: z.number().nonnegative(), unit: z.enum(["USD", "percent"]),
  periodStart: z.iso.date().nullable(), periodEnd: z.iso.date(), sourceId: z.string(), paragraph: z.string(), quote: z.string().min(20).max(2400),
});
export const businessProfileSchema = z.object({
  version: z.literal(1), companyId: z.uuid(), updatedAt: z.iso.datetime(),
  status: z.enum(["partial", "ready"]), method: z.enum(["extractive", "local_ai"]), model: z.string().nullable(),
  pipelineVersion: z.string(), sources: z.array(businessSourceSchema).min(1).max(3),
  sections: z.record(z.enum(BUSINESS_FIELDS), z.array(businessClaimSchema).max(6)),
  segmentMetrics: z.array(segmentMetricSchema).max(20),
});
export type BusinessProfile = z.infer<typeof businessProfileSchema>;
export interface BusinessProfileState {
  profile: BusinessProfile | null;
  status: "pending" | "partial" | "ready" | "failed" | "unsupported" | "unavailable";
  checkedAt: string | null;
  error: string | null;
}

export const BUSINESS_LABELS: Record<"es" | "en", Record<BusinessField, string>> = {
  es: { activity: "Qué hace", products: "Qué vende", revenue: "Cómo gana dinero", customers: "Quién le compra", segments: "Segmentos de negocio", geography: "Dónde opera", drivers: "Motores económicos", strengths: "Fortalezas declaradas", dependencies: "De qué depende", competitors: "Competencia", risks: "Riesgos", history: "Historia y contexto" },
  en: { activity: "What it does", products: "What it sells", revenue: "How it makes money", customers: "Who buys from it", segments: "Business segments", geography: "Where it operates", drivers: "Economic drivers", strengths: "Stated strengths", dependencies: "What it depends on", competitors: "Competition", risks: "Risks", history: "History & context" },
};

export function businessText(claim: { text: { en: string; es: string | null } }, locale: "es" | "en") {
  return locale === "es" ? claim.text.es ?? claim.text.en : claim.text.en;
}

export function isBusinessStale(profile: BusinessProfile, now = new Date()): boolean {
  const filing = profile.sources[0];
  return !!filing && now.getTime() - Date.parse(filing.filedAt) > 400 * 86_400_000;
}
