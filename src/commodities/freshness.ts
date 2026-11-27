import type { CommodityInstrument } from "@/domain/commodities";

/** Allow for the EIA's weekly batch and for the Pink Sheet's next monthly release. */
export function isCommodityObservationStale(date: string, frequency: CommodityInstrument["frequency"], now: Date): boolean {
  const graceDays = frequency === "daily" ? 10 : 42;
  return now.getTime() - Date.parse(date) > graceDays * 86_400_000;
}
