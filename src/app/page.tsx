import Link from "next/link";
import { SyntheticBadge } from "@/components/market/index-badge";
import { BreadthPanel } from "@/components/market/breadth-panel";
import { Heatmap } from "@/components/market/heatmap";
import { MarketTicker } from "@/components/market/market-ticker";
import { PublishedContext } from "@/components/market/published-context";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { RankingTable } from "@/components/market/ranking-table";
import { TimeRangeSelector } from "@/components/market/time-range-selector";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { parseTimeRange } from "@/domain/time-range";
import type { CommodityRecord } from "@/domain/commodities";
import { indexPath, rankingsPath, sectorPath, withRange } from "@/lib/routes";
import { getDashboardData } from "@/services/dashboard";
import { getServerMessages } from "@/i18n/server";
import { timeRangeLabel } from "@/i18n/domain";
import { classificationLabel } from "@/i18n/classification";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const { locale, messages } = await getServerMessages();
  const range = parseTimeRange((await searchParams).range);
  const repositories = getRepositories();
  const commodities = repositories.commodities;
  const [data, context] = await Promise.all([
    getDashboardData(repositories, range),
    commodities ? Promise.all(["wti", "brent", "natural-gas"].map((slug) => commodities.get(slug))) : Promise.resolve<(CommodityRecord | null)[]>([]),
  ]);
  const periodLabel = locale === "es" ? "Periodo del panel" : "Dashboard period";
  const sectorsByReturn = [...data.sectors].sort(
    (a, b) => (b.stats.performance.capWeighted[range] ?? -Infinity) - (a.stats.performance.capWeighted[range] ?? -Infinity),
  );
  const maxAbs = Math.max(0.0001, ...sectorsByReturn.map((s) => Math.abs(s.stats.performance.capWeighted[range] ?? 0)));

  return (
    <div className="flex min-w-0 flex-col gap-3 p-3 lg:p-4">
      {!data.benchmarks.provenance.isDemo && <MarketTicker items={data.benchmarks.items} provenance={data.benchmarks.provenance} locale={locale} />}

      <section aria-labelledby="dashboard-period" className="flex flex-wrap items-center justify-between gap-2 rounded-card border-2 border-border-brand bg-surface px-3 py-2.5">
        <div>
          <h1 id="dashboard-period" className="text-sm font-bold text-fg">{periodLabel}</h1>
          <p className="text-xs text-fg-secondary">
            {locale === "es" ? "Cambia la variación en el mapa, los sectores, la amplitud y los rankings de subidas y caídas." : "Changes returns in the map, sectors, breadth, and top gainers and losers."}
          </p>
        </div>
        <TimeRangeSelector current={range} basePath="/" label={periodLabel} wrap />
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel
          tone="market"
          surface="data"
          className="self-start"
          title={locale === "es" ? `Mapa ${data.universe.label}` : `${data.universe.label} map`}
          subtitle={locale === "es" ? `${data.universe.securities} valores · variación ${range} · tamaño: capitalización verificada` : `${data.universe.securities} securities · ${range} change · size: verified market cap`}
          actions={<DataProvenanceBadge provenance={data.marketProvenance} />}
        >
          {data.heatmap.groups.length > 0 ? (
            <Heatmap data={data.heatmap} locale={locale} />
          ) : (
            <EmptyState title={locale === "es" ? "No hay valores en el universo" : "No securities in the universe"} description={locale === "es" ? "Ejecuta la carga inicial (npm run db:reset) para importar los componentes del S&P 500." : "Run the seed (npm run db:reset) to load the S&P 500 constituents."} />
          )}
        </Panel>

        <div className="flex min-w-0 flex-col gap-3">
          <Panel
            title={messages.common.sectors}
            subtitle={range}
            actions={<SyntheticBadge methodology="cap_weight" />}
          >
            <ul className="flex flex-col py-1">
              {sectorsByReturn.map((sector) => {
                const value = sector.stats.performance.capWeighted[range] ?? null;
                const width = value === null ? 0 : (Math.abs(value) / maxAbs) * 50;
                return (
                  <li key={sector.id}>
                    <Link href={withRange(sectorPath(sector.slug), range)} className="grid grid-cols-[minmax(0,8.5rem)_1fr_4.5rem] items-center gap-2 px-2.5 py-0.75 hover:bg-surface-hover">
                      <span className="truncate text-[12px] text-fg-secondary">{classificationLabel(locale, sector.name)}</span>
                      <span className="relative h-2" aria-hidden>
                        <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
                        {value !== null && (
                          <span
                            className={value >= 0 ? "absolute inset-y-0 left-1/2 bg-positive/70" : "absolute inset-y-0 right-1/2 bg-negative/70"}
                            style={{ width: `${width}%` }}
                          />
                        )}
                      </span>
                      <PerformanceBadge value={value} label={timeRangeLabel(locale, range)} className="text-2xs" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <BreadthPanel title={`${data.universe.label} ${messages.market.breadth}`} breadth={data.universeStats.breadth} range={range} provenance={data.marketProvenance} locale={locale} />
        </div>
      </div>

      <section id="rankings" aria-label={locale === "es" ? "Rankings del mercado" : "Market rankings"} className="grid min-w-0 scroll-mt-20 grid-cols-[repeat(auto-fill,minmax(min(100%,25rem),1fr))] gap-2">
        {data.rankings.map((ranking) => (
          <RankingTable key={ranking.definition.id} ranking={ranking} provenance={data.marketProvenance} locale={locale} detailsHref={rankingsPath(ranking.definition.id, range)} />
        ))}
      </section>

      {context.some((record) => record?.series) && <PublishedContext records={context.filter((record): record is CommodityRecord => record !== null)} locale={locale} />}

      <p className="px-0.5 text-[10px] text-fg-muted">
        {locale === "es" ? "Universo: componentes actuales de " : "Universe: current constituents of the "}<Link href={indexPath(data.universe.indexSlug)} className="underline hover:text-link">{data.universe.label}</Link>. {locale === "es" ? "Las cifras sectoriales son índices sintéticos de MarketRadar ponderados por capitalización (capitalización al cierre anterior; solo capitalizaciones verificadas), no niveles oficiales de índices." : "Sector figures are MarketRadar synthetic cap-weighted indices of those constituents (previous-close caps, verified caps only), not official index levels."}
      </p>
    </div>
  );
}
