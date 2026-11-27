import { MARKET_OVERVIEW } from "@/config/market-overview";
import { dashboardRankings } from "@/config/rankings";
import { PRIMARY_UNIVERSE } from "@/config/universe";
import type { BenchmarkDefinition, BenchmarkQuote } from "@/domain/market-data";
import type { Provenance } from "@/domain/provenance";
import type { TimeRange } from "@/domain/time-range";
import type { CommodityRepository } from "@/data/repositories/commodity-repository";
import type { CommodityRecord } from "@/domain/commodities";
import { sectorPath, withRange } from "@/lib/routes";
import { buildHeatmap, type HeatmapData } from "./heatmap";
import { applyGroupIndexReturns, LEVEL_KIND } from "./group-index-returns";
import {
  attachMarketData,
  type ClassificationGroup,
  computeRankings,
  groupByClassification,
  groupStats,
  type RankingResult,
  type Repositories,
} from "./market-rows";

export interface BenchmarkItem {
  definition: BenchmarkDefinition;
  quote: BenchmarkQuote | null;
}

export interface DashboardData {
  range: TimeRange;
  universe: { label: string; indexSlug: string; securities: number };
  benchmarks: { items: BenchmarkItem[]; provenance: Provenance };
  heatmap: HeatmapData;
  sectors: ClassificationGroup[];
  universeStats: ReturnType<typeof groupStats>;
  rankings: RankingResult[];
  marketProvenance: Provenance;
}

/** Commodity context is optional: an unavailable series must not hide equity data. */
export async function getDashboardCommodityContext(repository?: CommodityRepository): Promise<CommodityRecord[]> {
  if (!repository) return [];
  const slugs = ["wti", "brent", "natural-gas"];
  const results = await Promise.allSettled(slugs.map((slug) => repository.get(slug)));
  return results.flatMap((result, index) => {
    if (result.status === "rejected") {
      console.warn(`Dashboard commodity context unavailable: ${slugs[index]}`, result.reason);
      return [];
    }
    return result.value ? [result.value] : [];
  });
}

export async function getBenchmarks(repos: Repositories, definitions: readonly BenchmarkDefinition[] = MARKET_OVERVIEW) {
  const { data, provenance } = await repos.marketData.getBenchmarkQuotes(definitions);
  const byId = new Map(data.map((q) => [q.benchmarkId, q]));
  return { items: definitions.map((definition) => ({ definition, quote: byId.get(definition.id) ?? null })), provenance };
}

export async function getDashboardMarketRows(repos: Repositories) {
  const securities = await repos.reference.listSecurities({ indexSlug: PRIMARY_UNIVERSE.indexSlug });
  return attachMarketData(repos, securities);
}

export async function getDashboardData(repos: Repositories, range: TimeRange): Promise<DashboardData> {
  const [{ rows, provenance }, benchmarks] = await Promise.all([
    getDashboardMarketRows(repos),
    getBenchmarks(repos),
  ]);
  const sectors = groupByClassification(rows, "sector", range);
  const universeStats = groupStats(rows, range);
  await applyGroupIndexReturns(repos, [
    { kind: "index", key: PRIMARY_UNIVERSE.indexSlug, performance: universeStats.performance },
    ...sectors.map((g) => ({ kind: LEVEL_KIND.sector, key: g.id, performance: g.stats.performance })),
  ]);
  return {
    range,
    universe: { label: PRIMARY_UNIVERSE.label, indexSlug: PRIMARY_UNIVERSE.indexSlug, securities: rows.length },
    benchmarks,
    heatmap: buildHeatmap(rows, range, "sector", (slug) => withRange(sectorPath(slug), range)),
    sectors,
    universeStats,
    rankings: computeRankings(rows, dashboardRankings(range)),
    marketProvenance: provenance,
  };
}
