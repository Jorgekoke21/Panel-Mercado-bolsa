import type { CommodityInstrument, CommoditySeries, CommodityStatus } from "@/domain/commodities";

export function validateCommoditySeries(series: CommoditySeries, expected: CommodityInstrument) {
  for (const field of ["id", "commoditySlug", "provider", "providerSymbol", "instrumentType", "currency", "priceUnit", "frequency"] as const) {
    if (series.instrument[field] !== expected[field]) throw new Error(`Commodity ${field} mismatch`);
  }
  if (expected.instrumentType === "CONTINUOUS_FUTURE" && !expected.rolloverMethod) throw new Error("Continuous futures require a documented rollover methodology");
  if (series.provenance.isDemo) throw new Error("Demo prices are not allowed in the real commodity repository");
  if (series.provenance.source !== expected.provider || series.provenance.dataset !== expected.id) throw new Error("Commodity attribution mismatch");
  if (!series.observations.length || !Number.isFinite(Date.parse(series.retrievedAt))) throw new Error("Invalid commodity dataset timestamps");
  let previous = "";
  for (const b of series.observations) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !Number.isFinite(Date.parse(b.date)) || new Date(b.date).toISOString().slice(0, 10) !== b.date || b.date <= previous) throw new Error("Invalid or duplicate commodity session");
    if (!Number.isFinite(b.close) || [b.open, b.high, b.low, b.volume].some((v) => v !== null && !Number.isFinite(v))) throw new Error("Non-finite commodity observation");
    const ohlcCount = [b.open, b.high, b.low].filter((v) => v !== null).length;
    if (ohlcCount !== 0 && ohlcCount !== 3) throw new Error("Incomplete commodity OHLC observation");
    if (b.high !== null && b.low !== null && (b.high < Math.max(b.open!, b.close, b.low) || b.low > Math.min(b.open!, b.close))) throw new Error("Inconsistent commodity OHLC");
    if (b.volume !== null && b.volume < 0) throw new Error("Negative volume");
    previous = b.date;
  }
  if (series.provenance.asOf !== previous) throw new Error("Commodity asOf does not match latest session");
}
export function commoditySeriesStatus(series: CommoditySeries | null): CommodityStatus {
  if (!series?.observations.length) return "MISSING";
  if (series.instrument.instrumentType === "PROXY") return "PROXY";
  return series.instrument.frequency === "monthly" ? "PARTIAL" : "REAL";
}
