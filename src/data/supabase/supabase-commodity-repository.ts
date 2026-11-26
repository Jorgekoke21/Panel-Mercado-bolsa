import type { MarketRadarSupabase } from "./server-client";
import type { Json } from "./database.types";
import { COMMODITY_CATALOG, COMMODITY_INSTRUMENTS } from "@/commodities/catalog";
import type { CommodityRepository, CommoditySyncStore } from "@/data/repositories/commodity-repository";
import type { CommodityObservation, CommodityRecord, CommoditySeries } from "@/domain/commodities";
import type { Provenance } from "@/domain/provenance";
import { commoditySeriesStatus, validateCommoditySeries } from "@/commodities/validation";

/** Compact tuples: date, close, open, high, low, volume. Null is preserved. */
export function encodeObservations(bars: CommodityObservation[]): NonNullable<Json> {
  return bars.map((b) => [b.date, b.close, b.open, b.high, b.low, b.volume]);
}
export function decodeObservations(payload: Json): CommodityObservation[] {
  if (!Array.isArray(payload)) throw new Error("Invalid commodity series payload");
  return payload.map((row) => {
    if (!Array.isArray(row) || row.length !== 6 || typeof row[0] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row[0]) || typeof row[1] !== "number" || !Number.isFinite(row[1]) || row.slice(2).some((v) => v !== null && (typeof v !== "number" || !Number.isFinite(v)))) throw new Error("Invalid commodity observation");
    return { date: row[0], close: row[1], open: row[2] as number | null, high: row[3] as number | null, low: row[4] as number | null, volume: row[5] as number | null };
  }).sort((a, b) => a.date.localeCompare(b.date));
}
export class SupabaseCommodityRepository implements CommodityRepository, CommoditySyncStore {
  constructor(private readonly db: MarketRadarSupabase) {}
  async read(id: string): Promise<CommoditySeries | null> {
    const { data, error } = await this.db.from("commodity_price_series").select("*").eq("instrument_id", id).maybeSingle();
    if (error) throw new Error(`Commodity series: ${error.message}`);
    if (!data) return null;
    const instrument = COMMODITY_INSTRUMENTS.find((i) => i.id === id);
    if (!instrument) throw new Error("Unknown stored commodity instrument");
    const series = { instrument, observations: decodeObservations(data.observations), retrievedAt: data.retrieved_at, provenance: data.provenance as unknown as Provenance };
    validateCommoditySeries(series, instrument);
    return series;
  }
  async get(slug: string): Promise<CommodityRecord | null> {
    const commodity = COMMODITY_CATALOG.find((c) => c.slug === slug);
    if (!commodity) return null;
    const instrument = COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === slug);
    if (!instrument) return { commodity, series: null, status: "MISSING" };
    const series = await this.read(instrument.id);
    return { commodity, series, status: commoditySeriesStatus(series) };
  }
  async list() { return Promise.all(COMMODITY_CATALOG.map(async (c) => (await this.get(c.slug))!)); }
  async write(series: CommoditySeries) {
    const { instrument } = series;
    validateCommoditySeries(series, instrument);
    const { error: metaError } = await this.db.from("commodity_instruments").upsert({ id: instrument.id, commodity_slug: instrument.commoditySlug, provider: instrument.provider, provider_symbol: instrument.providerSymbol, instrument_type: instrument.instrumentType, currency: instrument.currency, price_unit: instrument.priceUnit, frequency: instrument.frequency, metadata: instrument as unknown as NonNullable<Json> }, { onConflict: "id" });
    if (metaError) throw new Error(metaError.message);
    const { error } = await this.db.from("commodity_price_series").upsert({ instrument_id: instrument.id, observations: encodeObservations(series.observations), provenance: series.provenance as unknown as NonNullable<Json>, retrieved_at: series.retrievedAt, as_of: series.provenance.asOf }, { onConflict: "instrument_id" });
    if (error) throw new Error(error.message);
  }
}
