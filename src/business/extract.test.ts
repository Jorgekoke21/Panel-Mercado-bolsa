import { extractiveProfile, extractSegmentRevenue, validateGrounding } from "./extract";
import { localModelUrl, synthesizeLocal } from "./local-model";
import { extractNarrative } from "@/providers/sec/narrative";
import type { BusinessSource } from "@/domain/business";

const document = extractNarrative(`<h2>Item 1. Business</h2><p>${"We design memory products for customers and sell our products through distributors. ".repeat(12)}</p><h2>Item 1A. Risk Factors</h2><p>${"We face risks from suppliers and cyclical demand across international countries. ".repeat(12)}</p><h2>Item 1B. Comments</h2>`);
const source: BusinessSource = { id: "0000000001-26-000001", cik: "0000000001", accession: "0000000001-26-000001", url: "https://www.sec.gov/Archives/edgar/data/1/000000000126000001/report.htm", form: "10-K", filedAt: "2026-02-01", periodEnd: "2025-12-31", retrievedAt: "2026-09-30T12:00:00.000Z", hash: document.hash, sections: ["1", "1A"] };
export const fixtureProfile = () => extractiveProfile("00000000-0000-4000-8000-000000000001", source, document, source.retrievedAt);
describe("Business grounding", () => {
  it("extracts only explicit segment revenue with its exact fiscal period and rejects altered metrics", () => {
    const evidence = extractNarrative(`<h2>Item 1. Business</h2><p>These business units are our reportable segments.</p><p>•Cloud Memory Business Unit (“CMBU”): Memory for cloud customers.</p><p>Total reported CMBU revenue was $13.44 billion in 2025, $3.77 billion in 2024, and $1.86 billion in 2023.</p><p>Total reported DRAM revenue was $28.58 billion in 2025, $17.60 billion in 2024, and $10.98 billion in 2023.</p><p>${"We sell products to our customers and operate manufacturing facilities. ".repeat(9)}</p><h2>Item 1A. Risk Factors</h2>`);
    const filing = { ...source, hash: evidence.hash };
    const metrics = extractSegmentRevenue(filing, evidence);
    expect(metrics).toHaveLength(1);
    expect(metrics[0]).toMatchObject({ value: 13.44e9, unit: "USD", periodEnd: "2025-12-31", periodStart: null });
    expect(extractSegmentRevenue({ ...filing, periodEnd: "2026-01-31" }, evidence)).toEqual([]);
    const profile = extractiveProfile(fixtureProfile().companyId, filing, evidence, filing.retrievedAt);
    expect(() => validateGrounding(profile, evidence)).not.toThrow();
    profile.segmentMetrics[0]!.value *= 1000;
    expect(() => validateGrounding(profile, evidence)).toThrow(/quantitative/);
  });
  it("retains issuer language, leaves unknown fields empty and never creates metrics", () => {
    const profile = fixtureProfile();
    expect(profile.sections.products[0]?.text.en).toContain("memory products");
    expect(profile.sections.competitors).toEqual([]);
    expect(profile.sections.strengths).toEqual([]);
    expect(profile.segmentMetrics).toEqual([]);
    expect(profile.method).toBe("extractive");
    expect(() => validateGrounding(profile, document)).not.toThrow();
  });
  it("rejects invented quotes, paragraph references, source ids and numbers", () => {
    for (const patch of [{ quote: "Invented evidence about subscription revenues" }, { paragraph: "1:p999" }, { sourceId: "unknown" }, { text: { en: "Revenue grew 97%", es: null } }]) {
      const profile = fixtureProfile();
      Object.assign(profile.sections.products[0]!, patch);
      expect(() => validateGrounding(profile, document)).toThrow();
    }
  });
  it("rejects invented product acronyms and mistranslated sales", () => {
    const p = fixtureProfile();
    p.sections.products[0]!.text = { en: "It makes DRAM and NAND memory.", es: null };
    expect(() => validateGrounding(p, document)).toThrow(/acronym/);
    const translated = fixtureProfile();
    translated.sections.products[0]!.text.es = "Vemos productos de memoria para clientes mediante un canal de venta directa.";
    expect(() => validateGrounding(translated, document)).toThrow(/sales translation/);
  });
  it("never permits a remote/paid model endpoint", () => {
    expect(localModelUrl("http://127.0.0.1:11434").hostname).toBe("127.0.0.1");
    for (const url of ["https://api.openai.com", "http://127.0.0.1.attacker.net", "http://user:secret@localhost:11434", "file:///model"]) expect(() => localModelUrl(url)).toThrow();
  });
  it("discards ungrounded model content and retains original evidence", async () => {
    const original = fixtureProfile();
    const claim = { ...original.sections.activity[0]!, text: { en: "Invented sales of 99 billion", es: null } };
    const fetcher = vi.fn(async () => Response.json({ message: { content: JSON.stringify({ claims: [{ field: "revenue", claim }] }) } })) as unknown as typeof fetch;
    const result = await synthesizeLocal(original, document, { model: "local", url: "http://localhost:11434", fetcher });
    expect(result.sections.revenue).toEqual(original.sections.revenue);
    expect(JSON.stringify(result)).not.toContain("99 billion");
    expect(result.method).toBe("extractive");
  });
});
