import type { Provenance } from "./provenance";
import type { NodeKey } from "@/knowledge/types";

export type InstrumentType = "SPOT" | "FUTURE" | "CONTINUOUS_FUTURE" | "BENCHMARK" | "INDEX" | "PROXY";
export type CommodityFamily = "precious" | "energy" | "industrial" | "strategic";
export type CommodityStatus = "REAL" | "PARTIAL" | "PROXY" | "MISSING";
export interface Commodity {
  slug: string;
  canonicalSymbol: string;
  family: CommodityFamily;
  /** Stable existing News Engine nodes; oil variants share the crude-oil context. */
  nodes: readonly NodeKey[];
}
export interface CommodityInstrument {
  id: string;
  commoditySlug: string;
  provider: string;
  providerSymbol: string;
  name: string;
  instrumentType: InstrumentType;
  currency: string;
  priceUnit: "troy_ounce" | "barrel" | "MMBtu" | "metric_tonne" | "lb_U3O8";
  contractUnit: string | null;
  exchange: string | null;
  region: string;
  frequency: "daily" | "monthly";
  sourceUrl: string;
  licenseClass: string;
  rolloverMethod: string | null;
}
export interface CommodityObservation {
  date: string;
  close: number;
  open: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
}
export interface CommoditySeries {
  instrument: CommodityInstrument;
  observations: CommodityObservation[];
  provenance: Provenance;
  retrievedAt: string;
}
export interface CommodityRecord {
  commodity: Commodity;
  series: CommoditySeries | null;
  status: CommodityStatus;
  /** Errors are not silently converted into ordinary missing coverage. */
  error?: string;
}
export const COMMODITY_PERIODS = ["1D", "1W", "1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y"] as const;
export type CommodityPeriod = typeof COMMODITY_PERIODS[number];
