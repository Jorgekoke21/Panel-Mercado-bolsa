import type { CommodityInstrument, CommoditySeries, CommodityObservation } from "@/domain/commodities";

export interface CommodityPriceSource {
  history(instrument: CommodityInstrument, since: string): Promise<CommoditySeries>;
}
export interface CommodityMetadataSource { metadata(id: string): CommodityInstrument | null }
export interface CommodityQuoteSource {
  /** Latest published observation, never advertised as a live trade. */
  quote(instrument: CommodityInstrument): Promise<CommodityObservation | null>;
}
export interface CommodityProviderAdapter extends CommodityPriceSource, CommodityMetadataSource {
  provider: string;
}
