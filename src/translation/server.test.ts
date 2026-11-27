import { describe, expect, it, vi } from "vitest";
import { headlineProvider, LibreTranslateProvider, OllamaTranslateGemmaProvider } from "./server";

describe("local translation adapters", () => {
  it("uses the configured provider consistently for live pages and cache jobs", () => {
    vi.stubEnv("HEADLINE_TRANSLATION_PROVIDER", "libretranslate");
    try { expect(headlineProvider()).toBeInstanceOf(LibreTranslateProvider); }
    finally { vi.unstubAllEnvs(); }
  });

  it("clarifies tariff evasion before translation without modifying the original headline", async () => {
    const original = "Mexico urges partners to crack down on tariff dodging";
    const fetcher = vi.fn(async (_url: URL, init: RequestInit) => {
      expect(JSON.parse(String(init.body)).q).toEqual(["Mexico urges partners to crack down on tariff evasion"]);
      return new Response(JSON.stringify({ translatedText: ["México insta a combatir la evasión arancelaria"] }));
    });
    expect(await new LibreTranslateProvider("finance-2", "http://127.0.0.1:5000", fetcher as typeof fetch).translateBatch([original], "en", "es")).toEqual(["México insta a combatir la evasión arancelaria"]);
    expect(original).toContain("tariff dodging");
  });
  it("calls TranslateGemma with the documented translation prompt", async () => {
    const fetcher = vi.fn(async (_url: URL, init: RequestInit) => {
      const request = JSON.parse(String(init.body));
      expect(request.model).toBe("translategemma:4b");
      expect(request.stream).toBe(false);
      expect(request.messages[0].content).toContain("English (en) to Spanish (es)");
      expect(request.messages[0].content).toContain("\n\n\nNvidia launches");
      return new Response(JSON.stringify({ message: { content: "Nvidia anuncia una recompra" } }), { status: 200 });
    });
    const adapter = new OllamaTranslateGemmaProvider("translategemma:4b", "http://127.0.0.1:11434", fetcher as typeof fetch);
    expect(await adapter.translateBatch(["Nvidia launches"], "en", "es")).toEqual(["Nvidia anuncia una recompra"]);
    expect(adapter.batchSize).toBe(1);
  });

  it("keeps LibreTranslate as a free provider behind the same interface", async () => {
    const fetcher = vi.fn(async (_url: URL, init: RequestInit) => {
      expect(JSON.parse(String(init.body))).toMatchObject({ q: ["Hello"], source: "en", target: "es" });
      return new Response(JSON.stringify({ translatedText: ["Hola"] }), { status: 200 });
    });
    const adapter = new LibreTranslateProvider("argos-v1", "http://127.0.0.1:5000", fetcher as typeof fetch);
    expect(await adapter.translateBatch(["Hello"], "en", "es")).toEqual(["Hola"]);
  });
});
