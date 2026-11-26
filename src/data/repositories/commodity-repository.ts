import type { CommodityRecord, CommoditySeries } from "@/domain/commodities";

/** Storage port; the repository never downloads from a price provider. */
export interface CommodityRepository {
  list(): Promise<CommodityRecord[]>;
  get(slug: string): Promise<CommodityRecord | null>;
}
export interface CommoditySyncStore {
  read(instrumentId: string): Promise<CommoditySeries | null>;
  write(series: CommoditySeries): Promise<void>;
}
