import { WatchButton } from "@/components/watchlist/watch-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityGrid, EntityPage } from "@/components/entity/entity-page";
import {
  BreadthSection,
  ComponentsSection,
  EntityContext,
  PerformanceSection,
} from "@/components/entity/sections";
import { CompanyTable } from "@/components/market/company-table";
import { Heatmap } from "@/components/market/heatmap";
import { IndexKindBadge, SyntheticBadge } from "@/components/market/index-badge";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { RankingTable } from "@/components/market/ranking-table";
import { SectorRotationMatrix } from "@/components/market/sector-rotation-matrix";
import { formatMoneyAggregate } from "@/components/market/sector-card";
import { TimeRangeSelector } from "@/components/market/time-range-selector";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { ComparisonPanel } from "@/components/market/comparison-panel";
import { getRepositories } from "@/data/registry";
import { getEntityContext } from "@/services/news";
import { getComparison } from "@/services/relative-performance";
import { getGroupFundamentals } from "@/services/group-fundamentals";
import { GroupFundamentalsPanel } from "@/components/market/group-fundamentals-panel";
import { parseTimeRange, TIME_RANGES } from "@/domain/time-range";
import { formatInteger, formatNumber } from "@/lib/format";
import { companiesPath, indexPath, sectorPath } from "@/lib/routes";
import { getIndexPageData } from "@/services/markets";
import { getServerMessages } from "@/i18n/server";
import { classificationLabel } from "@/i18n/classification";
import { localizeEntityContext } from "@/translation/server";

export async function generateMetadata({ params }: PageProps<"/index/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: slug };
}

export default async function IndexPage({ params, searchParams }: PageProps<"/index/[slug]">) {
  const { locale, messages } = await getServerMessages();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const range = parseTimeRange(query.range);
  const data = await getIndexPageData(getRepositories(), slug, range);
  if (!data) notFound();
  const { index, constituents, benchmark } = data;
  const repos = getRepositories();
  const es = locale === "es";
  const [comparison, fundamentals, rawContext] = await Promise.all([
    constituents ? getComparison(repos, [
      { kind: "index", key: index.slug, label: index.name + " constituents", detail: "synthetic, not the official index level" },
      ...constituents.sectors.map((group) => ({ kind: "sector" as const, key: group.id, label: group.name, detail: "sector" })),
    ]) : null,
    constituents ? getGroupFundamentals(repos, constituents.rows.map(({ summary }) => summary)) : null,
    getEntityContext(repos, { kind: "index", slug: index.slug }),
  ]);
  const context = await localizeEntityContext(rawContext, locale);
  return (
    <EntityPage>
      <EntityHeader
        locale={locale}
        title={index.name}
        actions={<WatchButton target={{ kind: "market", href: indexPath(index.slug), title: index.name, detail: index.code }} />}
        code={index.code}
        badges={<IndexKindBadge kind={index.kind} />}
        meta={
          <>
            <span>{index.provider}</span>
            {index.currency && <span>{index.currency}</span>}
            <span>{constituents ? formatInteger(constituents.rows.length, locale) + (es ? " componentes" : " constituents") : messages.market.constituentsNotTracked}</span>
          </>
        }
        aside={constituents && <>
          <span className="text-xs text-fg-muted">{es ? "Periodo de las métricas" : "Metrics period"}</span>
          <TimeRangeSelector current={range} basePath={indexPath(index.slug)} label={es ? "Periodo de las métricas" : "Metrics period"} wrap />
        </>}
      />

      {constituents ? (
        <EntityGrid
          main={
            <>
              <ComparisonPanel title={es ? "Componentes frente a sectores" : "Constituents vs sectors"} data={comparison} />
              <DetailGroup label={es ? "Todos los periodos" : "All periods"}>
                <PerformanceSection
                  title={es ? "Rendimiento de los componentes" : "Constituent returns"}
                  provenance={constituents.provenance}
                  locale={locale}
                  badges={<SyntheticBadge methodology="cap_weight" />}
                  lines={[{ label: es ? "Agregado de componentes" : "Constituents aggregate", returns: constituents.stats.performance.capWeighted, emphasis: true }]}
                />
              </DetailGroup>
            </>
          }
          aside={
            <>
              <BreadthSection breadth={constituents.stats.breadth} range={range} provenance={constituents.provenance} locale={locale} />
              {fundamentals && <GroupFundamentalsPanel data={fundamentals} scope={index.shortName ?? index.name} locale={locale} />}
            </>
          }
        />
      ) : (
        <Panel title={es ? "Cobertura del índice" : "Index coverage"}>
          <EmptyState compact title={es ? "Componentes sin seguimiento" : "Constituents not tracked"} description={es ? "Este índice aún no dispone de series de componentes ni de amplitud." : "Constituent series and breadth are unavailable for this index."} />
        </Panel>
      )}
      {benchmark?.item.quote && !benchmark.provenance.isDemo && (
        <DetailGroup label={es ? "Cotización del índice" : "Index quote"}>
          <div className="flex flex-wrap items-center gap-2 px-2 py-1.5 text-sm">
            <span className="num font-semibold">{formatNumber(benchmark.item.quote.value, 2, locale)}</span>
            <PerformanceBadge value={benchmark.item.quote.change1D} label="1D" />
            <DataProvenanceBadge provenance={benchmark.provenance} />
          </div>
        </DetailGroup>
      )}

      {constituents && (
        <>
          <EntityGrid
            main={
              <Panel
                title={locale === "es" ? "Mapa de calor de componentes" : "Constituent heatmap"}
                subtitle={locale === "es" ? "sector → empresa · tamaño: capitalización verificada" : "sector → company · size: verified market cap"}
                actions={<DataProvenanceBadge provenance={constituents.provenance} />}
              >
                <Heatmap data={constituents.heatmap} locale={locale} />
              </Panel>
            }
            aside={
              <Panel title={locale === "es" ? "Desglose por sector" : "Sector breakdown"} subtitle={`${constituents.sectors.length} ${messages.common.sectors.toLowerCase()}`} actions={<SyntheticBadge methodology="cap_weight" />}>
                <ul className="flex flex-col py-1 text-2xs">
                  {constituents.sectors.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 px-2.5 py-0.75 hover:bg-surface-hover">
                      <Link href={sectorPath(s.slug)} className="truncate text-fg-secondary hover:text-link">
                        {classificationLabel(locale, s.name)}
                      </Link>
                      <span className="num flex shrink-0 gap-3 font-mono text-fg-muted">
                        <span>{formatInteger(s.stats.performance.count, locale)}</span>
                        <span className="w-16 text-right">{formatMoneyAggregate(s.stats.performance.marketCap, locale)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            }
          />

          <Panel title={locale === "es" ? "Rotación sectorial" : "Sector rotation"} subtitle={locale === "es" ? "componentes agrupados por sector" : "constituents grouped by sector"} actions={<><SyntheticBadge methodology="cap_weight" /><DataProvenanceBadge provenance={constituents.provenance} /></>}>
            <SectorRotationMatrix groups={constituents.sectors} ranges={TIME_RANGES} href={sectorPath} label={locale === "es" ? "Rendimiento sectorial por periodo" : "Sector returns by period"} locale={locale} />
          </Panel>

          <DetailGroup label="Rankings">
            <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,25rem),1fr))] gap-2">
              {constituents.rankings.map((ranking) => (
                <RankingTable key={ranking.definition.id} ranking={ranking} provenance={constituents.provenance} locale={locale} />
              ))}
            </div>
          </DetailGroup>

          <ComponentsSection
            title={locale === "es" ? "Componentes" : "Constituents"}
            subtitle={`${formatInteger(constituents.rows.length, locale)} · ${locale === "es" ? "mayor capitalización primero" : "largest first"}`}
            actions={
              <Link href={companiesPath({ index: index.slug })} className="text-2xs font-semibold text-link uppercase hover:underline">
                {locale === "es" ? "Ver en Empresas" : "Open in Companies"}
              </Link>
            }
          >
            <CompanyTable
              rows={constituents.rows}
              locale={locale}
              columns={["company", "sector", "industry", "exchange", "price", "change", "marketCap"]}
              range={range}
              caption={`${index.name} ${locale === "es" ? "componentes" : "constituents"}`}
              marketDataIsDemo={constituents.provenance.isDemo}
            />
          </ComponentsSection>
        </>
      )}

      <EntityContext kind="index" name={index.name} events={context.events} impacts={context.impacts} href={context.newsHref} locale={locale} />
    </EntityPage>
  );
}
