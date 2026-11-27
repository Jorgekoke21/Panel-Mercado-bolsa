import { utils, write } from "xlsx";
import { COMMODITY_CATALOG, COMMODITY_INSTRUMENTS, commodityHref } from "./catalog";
import { commodityMetrics, periodTarget } from "./metrics";
import { commoditySeriesStatus, validateCommoditySeries } from "./validation";
import { OfficialWorkbookAdapter, parseOfficialWorkbook } from "@/providers/commodities/official-workbooks";
import { decodeObservations, encodeObservations } from "@/data/supabase/supabase-commodity-repository";
import { syncCommodities } from "@/sync/commodity-job";
import type { CommodityInstrument, CommoditySeries } from "@/domain/commodities";
import type { CommodityProviderAdapter } from "@/providers/commodities/ports";
import { commodityCopy, commodityName, instrumentHelp } from "@/i18n/commodities";
import { STATIC_RELATIONS } from "@/knowledge/relations";
import { commodityRationale } from "@/i18n/commodity-relations";
import { buildUniverse } from "@/knowledge/universe";
import { buildGazetteer, findMentions } from "@/news/entities";
import { parseQuestion } from "@/intelligence/ask-router";
import { askMarketRadar } from "@/services/intelligence";
import { MemoryNewsRepository } from "@/data/memory/memory-news-repository";
import { getCommodityRelations, getCompanyCommodityRelations } from "@/services/commodities";
import type { Repositories } from "@/services/market-rows";
import type { SecuritySummary } from "@/domain/reference";

const wti = COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === "wti")!;
const gold = COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === "gold")!;
function series(instrument = wti, count = 300): CommoditySeries {
  const observations = Array.from({ length: count }, (_, n) => ({ date: new Date(Date.UTC(2025, 0, n + 1)).toISOString().slice(0, 10), close: 100 + n, open: null, high: null, low: null, volume: null }));
  return { instrument, observations, retrievedAt: "2026-09-30T12:00:00Z", provenance: { source: instrument.provider, sourceLabel: instrument.provider, dataset: instrument.id, asOf: observations.at(-1)?.date ?? "2026-01-01", isDelayed: true, isDemo: false } };
}
function workbook(rows: unknown[][], name: string) {
  const w = utils.book_new(); utils.book_append_sheet(w, utils.aoa_to_sheet(rows), name);
  return new Uint8Array(write(w, { type: "buffer", bookType: "xlsx" }));
}
describe("Commodity identity, mappings and licenses", () => {
  it("contains exactly the eight requested commodities and no agricultural expansion", () => {
    expect(COMMODITY_CATALOG.map((c) => c.slug)).toEqual(["gold", "silver", "wti", "brent", "natural-gas", "copper", "uranium", "lithium"]);
    expect(new Set(COMMODITY_INSTRUMENTS.map((i) => i.id)).size).toBe(6);
    expect(COMMODITY_INSTRUMENTS.every((i) => i.commoditySlug !== i.id && i.currency === "USD")).toBe(true);
    expect(COMMODITY_INSTRUMENTS.some((i) => /GLD|SLV|URA|LIT/.test(i.providerSymbol))).toBe(false);
    expect(COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === "uranium")).toBeUndefined();
  });
  it("retains raw physical units without normalization or conversion", () => {
    expect(wti.priceUnit).toBe("barrel"); expect(gold.priceUnit).toBe("troy_ounce");
    expect(COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === "copper")!.priceUnit).toBe("metric_tonne");
    expect(COMMODITY_INSTRUMENTS.every((i) => i.licenseClass && i.sourceUrl.startsWith("https://"))).toBe(true);
  });
  it("makes a proxy explicit and refuses undocumented continuous futures", () => {
    const proxy = series({ ...wti, instrumentType: "PROXY", name: "Explicit ETF proxy" });
    expect(commoditySeriesStatus(proxy)).toBe("PROXY");
    const continuous: CommodityInstrument = { ...wti, instrumentType: "CONTINUOUS_FUTURE" };
    expect(() => validateCommoditySeries(series(continuous), continuous)).toThrow(/rollover/);
    expect(instrumentHelp("es", "CONTINUOUS_FUTURE")).toContain("rollover");
  });
  it("rejects silent unit, provider, instrument and provenance changes", () => {
    for (const field of ["priceUnit", "provider", "instrumentType", "providerSymbol"] as const) {
      expect(() => validateCommoditySeries({ ...series(), instrument: { ...wti, [field]: "WRONG" } }, wti)).toThrow(/mismatch/);
    }
    expect(() => validateCommoditySeries({ ...series(), provenance: { ...series().provenance, source: "other" } }, wti)).toThrow(/attribution/);
    expect(() => validateCommoditySeries({ ...series(), provenance: { ...series().provenance, isDemo: true } }, wti)).toThrow(/Demo/);
  });
  it("rejects duplicate sessions, bad timestamps and invalid OHLC", () => {
    const s = series(wti, 2);
    expect(() => validateCommoditySeries({ ...s, observations: [s.observations[0]!, s.observations[0]!] }, wti)).toThrow(/duplicate/);
    expect(() => validateCommoditySeries({ ...s, observations: [{ ...s.observations[0]!, open: 100 }] }, wti)).toThrow(/OHLC/);
    expect(() => validateCommoditySeries({ ...s, provenance: { ...s.provenance, asOf: "2025-02-31" } }, wti)).toThrow(/asOf/);
  });
  it("round-trips compact null-bearing series and rejects corrupt payloads", () => {
    const s = series(wti, 4);
    expect(decodeObservations(encodeObservations(s.observations))).toEqual(s.observations);
    expect(() => decodeObservations([["2026-09-29", "missing", null, null, null, null]])).toThrow(/Invalid/);
  });
});
describe("Official structured downloads", () => {
  const dailyRows = [["Back", "Data 1"], ["Sourcekey", "RWTC"], ["Date", "WTI (Dollars per Barrel)"], [45000, 80], [45001, ".."], [45002, 0], [45003, -10]];
  it("validates EIA metadata, preserves zero/negative prices, and never fabricates OHLC", () => {
    const bars = parseOfficialWorkbook(workbook(dailyRows, "Data 1"), wti);
    expect(bars.map((b) => b.close)).toEqual([80, 0, -10]);
    expect(bars.every((b) => b.open === null && b.volume === null)).toBe(true);
    expect(() => parseOfficialWorkbook(workbook(dailyRows, "Data 1"), { ...wti, providerSymbol: "RBRTE" })).toThrow(/source key/);
    expect(() => parseOfficialWorkbook(workbook(dailyRows, "Data 1"), { ...wti, priceUnit: "MMBtu" })).toThrow(/unit/);
  });
  it("labels month-end average periods without creating daily sessions", () => {
    const bars = parseOfficialWorkbook(workbook([["Pink Sheet"], [null, "Gold"], [null, "($/troy oz)"], ["2024M02", 2000], ["2024M03", "…"], ["2024M04", 2200]], "Monthly Prices"), gold);
    expect(bars.map((b) => b.date)).toEqual(["2024-02-29", "2024-04-30"]);
  });
  it("uses one download per workbook, attributes datasets, and handles network failure", async () => {
    const fetcher = vi.fn(async () => new Response(workbook(dailyRows, "Data 1") as unknown as BodyInit));
    const adapter = new OfficialWorkbookAdapter("eia", fetcher as typeof fetch);
    const s = await adapter.history(wti, "2020-01-01"); await adapter.history(wti, "2020-01-01");
    expect(fetcher).toHaveBeenCalledTimes(1); expect(s.provenance.dataset).toBe(wti.id); expect(s.provenance.isDemo).toBe(false);
    const bad = new OfficialWorkbookAdapter("eia", (async () => new Response("no", { status: 503 })) as typeof fetch);
    await expect(bad.history(wti, "2020-01-01")).rejects.toThrow(/503/);
  });
});
describe("Returns and reusable technical indicators", () => {
  it("uses calendar boundaries and clamps leap dates", () => {
    expect(periodTarget("2024-03-31", "1M")).toBe("2024-02-29");
    expect(periodTarget("2024-02-29", "1Y")).toBe("2023-02-28");
    expect(periodTarget("2026-09-30", "YTD")).toBe("2025-12-31");
  });
  it("calculates daily returns, seeded averages, RSI and MACD from actual closes", () => {
    const s = series(); const m = commodityMetrics(s);
    expect(m.returns["1D"]).toBeCloseTo(399 / 398 - 1); expect(m.rsi).toBe(100);
    expect(m.averages[20]!.sma).toBe(389.5); expect(m.averages[200]!.ema).not.toBeNull();
    expect(m.macd.signal).not.toBeNull(); expect(m.volatility).not.toBeNull();
    expect(m.atr).toBeNull(); expect(m.high52w).toBeNull(); // Only 300 days, not 52 weeks.
  });
  it("requires real high/low for ATR and a full year for 52W", () => {
    const s = series(wti, 400); s.observations = s.observations.map((b) => ({ ...b, open: b.close, high: b.close + 1, low: b.close - 1 }));
    const m = commodityMetrics(s); expect(m.atr).toBeCloseTo(2); expect(m.high52w).toBe(500); expect(m.rangeBasis).toBe("OHLC");
  });
  it("does not relabel monthly observations as daily returns or daily technicals", () => {
    const m = commodityMetrics(series(gold)); expect(m.returns["1D"]).toBeNull(); expect(m.returns["1W"]).toBeNull();
    expect(m.rsi).toBeNull(); expect(m.atr).toBeNull(); expect(m.high52w).toBeNull(); expect(m.overlays).toEqual([]);
    expect(commoditySeriesStatus(series(gold))).toBe("PARTIAL");
  });
  it("uses the previous month's average even when that month has more days", () => {
    const monthly = series(gold, 3);
    ["2026-09-30", "2026-10-31", "2026-11-30"].forEach((date, index) => { monthly.observations[index]!.date = date; });
    expect(commodityMetrics(monthly).returns["1M"]).toBeCloseTo(102 / 101 - 1);
    monthly.observations.splice(1, 1);
    expect(commodityMetrics(monthly).returns["1M"]).toBeNull();
  });
  it("keeps missing, short history and stale boundaries null", () => {
    expect(commodityMetrics(null).close).toBeNull(); expect(commodityMetrics(series(wti, 5)).rsi).toBeNull();
    const s = series(wti, 2); s.observations[1]!.date = "2025-02-01";
    expect(commodityMetrics(s).returns["1D"]).toBeNull();
  });
});
describe("Incremental commodity sync", () => {
  function setup() {
    const data = new Map<string, CommoditySeries>(); let writes = 0;
    const store = { read: async (id: string) => data.get(id) ?? null, write: async (s: CommoditySeries) => { data.set(s.instrument.id, s); writes++; } };
    const adapters: CommodityProviderAdapter[] = ["eia", "world-bank"].map((provider) => ({ provider, metadata: (id) => COMMODITY_INSTRUMENTS.find((i) => i.id === id) ?? null, history: async (i) => series(i) }));
    return { data, store, adapters, writes: () => writes };
  }
  it("is idempotent and retains unsupported assets as MISSING", async () => {
    const t = setup(); const first = await syncCommodities(t.store, t.adapters, { since: "2020-01-01" });
    const second = await syncCommodities(t.store, t.adapters, { since: "2020-01-01" });
    expect(first.succeeded).toBe(6); expect(first.missing).toEqual(["uranium", "lithium"]); expect(second.written).toBe(0); expect(t.writes()).toBe(6);
  });
  it("does not block other assets on one provider failure and resumes later", async () => {
    const t = setup(); const original = t.adapters[0]!.history;
    t.adapters[0]!.history = async (i, since) => { if (i.commoditySlug === "wti") throw new Error("temporary outage"); return original(i, since); };
    const failed = await syncCommodities(t.store, t.adapters, { since: "2020-01-01" }); expect(failed.succeeded).toBe(5); expect(failed.failed[0]?.slug).toBe("wti");
    t.adapters[0]!.history = original;
    const resumed = await syncCommodities(t.store, t.adapters, { since: "2020-01-01", slug: "wti" }); expect(resumed.succeeded).toBe(1); expect(t.data.size).toBe(6);
    await expect(syncCommodities(t.store, t.adapters, { since: "2020-01-01", slug: "fake" })).rejects.toThrow(/Unknown/);
  });
  it("refuses unit mismatches before they can replace valid storage", async () => {
    const t = setup(); t.adapters[0]!.history = async (i) => series({ ...i, priceUnit: "troy_ounce" });
    const result = await syncCommodities(t.store, t.adapters, { since: "2020-01-01", slug: "wti" });
    expect(result.failed).toHaveLength(1); expect(t.data.size).toBe(0);
  });
  it("keeps the latest stored data if the provider returns an older workbook", async () => {
    const t = setup();
    await syncCommodities(t.store, t.adapters, { since: "2020-01-01", slug: "wti" });
    t.adapters[0]!.history = async (instrument) => series(instrument, 299);
    const result = await syncCommodities(t.store, t.adapters, { since: "2020-01-01", slug: "wti" });
    expect(result.failed[0]?.message).toContain("older edition");
    expect(t.data.get(wti.id)?.observations).toHaveLength(300);
    expect(t.writes()).toBe(1);
  });
});
const universe = buildUniverse([]), gazetteer = buildGazetteer(universe);
describe("News entities, graph relationships and Ask grounding", () => {
  it("recognizes commodities and keeps specific oil routes navigable", () => {
    expect(findMentions(gazetteer, "Copper demand and gold prices increased").flatMap((m) => m.nodes)).toContain("commodity:copper");
    expect(findMentions(gazetteer, "WTI futures prices fell").flatMap((m) => m.nodes)).toContain("commodity:wti");
    expect(commodityHref("gold")).toBe("/commodity/gold"); expect(commodityHref("crude_oil")).toBe("/commodities#energy");
    expect(parseQuestion("What is happening with Brent?", gazetteer, universe).nodes).toContain("commodity:brent");
  });
  it("has an existing AI → data centers → copper path and translated mechanisms", () => {
    expect(STATIC_RELATIONS.some((r) => r.from === "factor:ai_demand" && r.to === "factor:data_centers")).toBe(true);
    const r = STATIC_RELATIONS.find((r) => r.from === "factor:data_centers" && r.to === "commodity:copper")!;
    expect(commodityRationale("es", r)).toContain("cobre"); expect(r.evidence.kind).toBe("economic_mechanism");
  });
  const node = (code: string) => ({ id: code, taxonomyCode: "GICS", code, name: code, slug: code });
  const security = { companyId: "fcx", companyName: "Freeport", companySlug: "freeport", ticker: "FCX", securityId: "fcx-s", isPrimary: true, shareClass: null, currency: "USD", headquarters: { city: null, region: null, countryCode: "US", countryName: "United States" }, exchange: { id: "XNYS", mic: "XNYS", name: "NYSE", acronym: "NYSE", countryCode: "US" }, securityName: "Freeport", classification: { taxonomyCode: "GICS", sector: node("15"), industryGroup: node("1510"), industry: node("151040"), subIndustry: node("15104025") } } satisfies SecuritySummary;
  function repos() {
    return { reference: { listSecurities: async () => [security], listIndices: async () => [] }, news: new MemoryNewsRepository(), commodities: { get: async (slug: string) => { const c = COMMODITY_CATALOG.find((c) => c.slug === slug)!; return { commodity: c, series: slug === "gold" ? series(gold) : null, status: slug === "gold" ? "PARTIAL" : "MISSING" }; } } } as unknown as Repositories;
  }
  it("never upgrades industry membership into documented company exposure; reverse traversal works", async () => {
    const r = repos(); const relations = await getCommodityRelations(r, ["commodity:copper"]);
    expect(relations.driverPaths.some((path) => path.relations[0]?.from === "factor:ai_demand" && path.relations.at(-1)?.to === "commodity:copper")).toBe(true);
    expect(relations.driverPaths.every((path) => new Set(path.relations.map((edge) => edge.from)).size === path.relations.length && path.relations.every((edge) => STATIC_RELATIONS.some((r) => r.id === edge.id)))).toBe(true);
    expect(relations.companies.find((c) => c.id === "fcx")?.documented).toBe(false);
    expect((await getCompanyCommodityRelations(r, "fcx")).map((c) => c.slug)).toContain("copper");
  });
  it("Ask names the monthly benchmark, has grounded data and inference, and does not invent a daily move", async () => {
    const answer = await askMarketRadar(repos(), "¿Por qué está subiendo el oro?", new Date("2026-09-30"), "es");
    expect(answer.answer.text).toContain("BENCHMARK"); expect(answer.unknowns.join(" ")).toContain("Serie mensual");
    expect(answer.claims.some((c) => c.kind === "MARKET_DATA")).toBe(true); expect(answer.claims.some((c) => c.kind === "INFERENCE")).toBe(true);
    expect(answer.claims.filter((c) => c.kind !== "UNKNOWN").every((c) => c.evidenceIds.every((id) => answer.evidence.some((e) => e.id === id)))).toBe(true);
    expect(answer.blocks.some((b) => b.kind === "table" && b.provenanceKind === "INFERENCE")).toBe(true);
  });
  it("Ask reports missing uranium rather than a fabricated spot quotation", async () => {
    const answer = await askMarketRadar(repos(), "What is happening with uranium?", new Date("2026-09-30"), "en");
    expect(answer.answer.text).toContain("DATA NOT AVAILABLE"); expect(answer.claims.some((c) => c.kind === "UNKNOWN")).toBe(true);
  });
});
describe("Bilingual commodity vocabulary", () => {
  it("has matching ES/EN keys, names, unit meanings and instrument tooltips", () => {
    expect(Object.keys(commodityCopy("es"))).toEqual(Object.keys(commodityCopy("en")));
    expect(commodityName("es", "gold")).toBe("Oro"); expect(commodityName("en", "gold")).toBe("Gold");
    expect(commodityCopy("es").units.metric_tonne).toBe("tonelada métrica");
    for (const type of ["SPOT", "FUTURE", "CONTINUOUS_FUTURE", "BENCHMARK", "INDEX", "PROXY"] as const) expect(instrumentHelp("es", type).length).toBeGreaterThan(20);
  });
});
