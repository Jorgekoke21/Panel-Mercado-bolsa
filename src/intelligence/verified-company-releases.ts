import type { Locale } from "@/i18n/messages";
import type { FilingRecord } from "@/data/repositories/fundamentals-repository";

// Reviewable extracts from issuer releases. Match by issuer AND accession, never by ticker alone.
export const AGILENT_FY26 = {
  cik: "1090872", accession: "0001090872-26-000082", label: "T4 FY2026", end: "2026-10-31", published: "2026-11-23",
  url: "https://www.sec.gov/Archives/edgar/data/1090872/000109087226000082/exhibit991-q426pressrelease.htm",
  annualReport: "https://www.sec.gov/Archives/edgar/data/1090872/000109087225000087/a-20251031.htm",
  revenue: 2_040_000_000, revenueYoY: 0.096, coreGrowth: 0.083,
  operatingMargin: 0.25, priorOperatingMargin: 0.238, adjustedMargin: 0.30, priorAdjustedMargin: 0.272,
  eps: 1.59, priorEps: 1.53, adjustedEps: 1.86, priorAdjustedEps: 1.59,
  tariffMarginEffect: 0.012, tariffAdjustedEpsEffect: 0.07, adjustedEpsOutlook: [6.73, 6.86],
  annualRevenue: 7_551_000_000,
  segments: [
    { name: "Agilent CrossLab", revenue: 3_102_000_000, description: ["Servicios, consumibles y soluciones para el laboratorio.", "Lab services, consumables and laboratory solutions."] },
    { name: "Life Sciences and Diagnostics Markets", revenue: 3_000_000_000, description: ["Instrumentación y soluciones para ciencias de la vida y diagnóstico.", "Instruments and solutions for life sciences and diagnostics."] },
    { name: "Applied Markets", revenue: 1_449_000_000, description: ["Soluciones analíticas para mercados como alimentación, química y medioambiente.", "Analytical solutions for markets such as food, chemicals and the environment."] },
  ],
} as const;

export function verifiedCompanyRelease(cik: string, release: FilingRecord | null) {
  return Number(cik) === Number(AGILENT_FY26.cik) && release?.accessionNumber === AGILENT_FY26.accession ? AGILENT_FY26 : null;
}

export function agilentTitle(locale: Locale) {
  return locale === "es" ? "Suben las ventas y el margen. ¿Cuánto puede repetirse?" : "Sales and margin rose. How much could repeat?";
}
