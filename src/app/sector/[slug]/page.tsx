import { WatchButton } from "@/components/watchlist/watch-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailDisclosure } from "@/components/entity/detail-disclosure";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { BreadthSection, EntityContext } from "@/components/entity/sections";
import { ComparisonPanel } from "@/components/market/comparison-panel";
import { GroupFundamentalsPanel } from "@/components/market/group-fundamentals-panel";
import { Heatmap } from "@/components/market/heatmap";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { formatMoneyAggregate } from "@/components/market/sector-card";
import { TimeRangeSelector } from "@/components/market/time-range-selector";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { tabItemClass } from "@/components/ui/styles";
import { getRepositories } from "@/data/registry";
import { parseTimeRange, TIME_RANGES } from "@/domain/time-range";
import { classificationLabel } from "@/i18n/classification";
import { timeRangeLabel } from "@/i18n/domain";
import { getServerMessages } from "@/i18n/server";
import { formatInteger } from "@/lib/format";
import { companyPath, industryPath, sectorPath, withRange } from "@/lib/routes";
import { getSectorPageData } from "@/services/classification";
import { getGroupFundamentals } from "@/services/group-fundamentals";
import { getEntityContext } from "@/services/news";
import { getComparison } from "@/services/relative-performance";
import { localizeEntityContext } from "@/translation/server";
import { SectorCompanies } from "./companies";

const VIEWS = [
  ["overview", "Resumen", "Overview"],
  ["industries", "Industrias", "Industries"],
  ["companies", "Empresas", "Companies"],
  ["fundamentals", "Fundamentales", "Fundamentals"],
  ["news", "Noticias", "News"],
] as const;

export async function generateMetadata({ params }: PageProps<"/sector/[slug]">): Promise<Metadata> {
  const [{ slug }, { locale }] = await Promise.all([params, getServerMessages()]);
  const sector = await getRepositories().reference.getSectorBySlug(slug);
  return { title: sector ? classificationLabel(locale, sector.name) : slug };
}

export default async function SectorPage({ params, searchParams }: PageProps<"/sector/[slug]">) {
  const [{ locale, messages }, { slug }, query] = await Promise.all([getServerMessages(), params, searchParams]);
  const repos = getRepositories();
  const range = parseTimeRange(query.range);
  const view = VIEWS.find(([id]) => id === query.view)?.[0] ?? "overview";
  const data = await getSectorPageData(repos, slug, range);
  if (!data) notFound();

  const { sector, stats, provenance } = data;
  const es = locale === "es";
  const name = classificationLabel(locale, sector.name);
  const base = sectorPath(sector.slug);
  const viewPath = (id: typeof view) => id === "overview" ? base : base + "?view=" + id;
  const industries = data.industryGroups.flatMap((group) => group.industries).filter((industry) => industry.rows.length > 0);
  const [comparison, fundamentals, context] = await Promise.all([
    view === "overview" && data.rows.length > 0 ? getComparison(repos, [
      { kind: "sector", key: sector.id, label: sector.name, detail: "sector" },
      { kind: "index", key: "sp500", label: "S&P 500 constituents", detail: "synthetic, not the official S&P 500" },
    ]) : null,
    view === "fundamentals" ? getGroupFundamentals(repos, data.rows.map(({ summary }) => summary)) : null,
    view === "news" ? getEntityContext(repos, { kind: "sector", code: sector.code }).then((result) => localizeEntityContext(result, locale)) : null,
  ]);

  return (
    <EntityPage>
      <EntityHeader locale={locale} title={name} code={sector.taxonomyCode + " " + sector.code}
        actions={<WatchButton target={{ kind: "sector", href: base, title: name }} />}
        crumbs={[{ kind: "sector", label: messages.navigation.sectors, href: "/sectors" }]}
        meta={<DataProvenanceBadge provenance={provenance} />}
        aside={(view === "overview" || view === "industries") && (
          <>
            <span className="text-xs font-medium text-fg-muted">{es ? "Periodo de las métricas" : "Metrics period"}</span>
            <TimeRangeSelector current={range} basePath={viewPath(view)} label={es ? "Periodo de las métricas" : "Metrics period"} wrap />
          </>
        )}
      />

      <nav aria-label={es ? "Secciones del sector" : "Sector sections"} className="sticky top-14 z-10 flex min-w-0 flex-wrap gap-0.5 rounded-card border border-border-strong bg-surface p-1">
        {VIEWS.map(([id, spanish, english]) => (
          <Link key={id} href={withRange(viewPath(id), range)} prefetch={false} aria-current={id === view ? "page" : undefined}
            className={tabItemClass(id === view, "default", "max-sm:h-7 max-sm:px-2 max-sm:text-xs")}>
            {es ? spanish : english}
          </Link>
        ))}
      </nav>

      {view === "overview" && (
        <>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-card border border-border-strong bg-surface px-3 py-2.5 sm:grid-cols-4">
            <div><dt className="text-xs text-fg-muted" title={es ? "Ponderada por capitalización" : "Weighted by market cap"}>{es ? "Variación sectorial" : "Sector return"} · {range}</dt><dd><PerformanceBadge value={stats.performance.capWeighted[range]} label={timeRangeLabel(locale, range)} className="text-base font-semibold" /></dd></div>
            <div><dt className="text-xs text-fg-muted">{es ? "Capitalización verificada" : "Verified market cap"}</dt><dd className="num text-base font-semibold">{formatMoneyAggregate(stats.performance.marketCap, locale)}</dd></div>
            <div><dt className="text-xs text-fg-muted">{es ? "Empresas" : "Companies"}</dt><dd className="num text-base font-semibold"><Link href={withRange(viewPath("companies"), range)} className="hover:text-link hover:underline">{formatInteger(stats.companies, locale)}</Link></dd></div>
            <div><dt className="text-xs text-fg-muted">{messages.common.industries}</dt><dd className="num text-base font-semibold"><Link href={withRange(viewPath("industries"), range)} className="hover:text-link hover:underline">{formatInteger(industries.length, locale)}</Link></dd></div>
          </dl>

          {data.rows.length > 0 ? (
            <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.42fr)]">
              <ComparisonPanel title={es ? "Evolución del sector" : "Sector performance"} subtitle={es ? "Histórico · base 100" : "History · base 100"} data={comparison} compact />
              <div className="grid min-w-0 gap-3">
                <BreadthSection breadth={stats.breadth} range={range} provenance={provenance} locale={locale} />
                <Panel title={es ? "Movimientos destacados" : "Key movers"} subtitle={range}>
                  <ul className="divide-y divide-border">
                    {data.rankings.filter(({ definition }) => definition.id === "top-gainers" || definition.id === "top-losers").map(({ definition, rows }) => {
                      const up = definition.id === "top-gainers";
                      const mover = rows[0];
                      const valid = mover && (up ? mover.metricValue > 0 : mover.metricValue < 0);
                      return <li key={definition.id} className="flex flex-wrap items-baseline justify-between gap-x-2 px-3 py-2 text-xs">
                        <span className="text-fg-muted">{up ? (es ? "Mayor subida" : "Top gain") : (es ? "Mayor caída" : "Top decline")}</span>
                        {valid ? <span className="flex items-baseline gap-2">
                          <Link href={companyPath(mover.row.ticker)} className="font-semibold text-link hover:underline">{mover.row.ticker}</Link>
                          <PerformanceBadge value={mover.metricValue} />
                        </span> : <span className="text-fg-muted">—</span>}
                      </li>;
                    })}
                  </ul>
                </Panel>
              </div>
            </div>
          ) : <Panel title={es ? "Evolución del sector" : "Sector performance"}><EmptyState compact title={es ? "Sin valores en este sector" : "No securities in this sector"} /></Panel>}

          {data.rows.length > 0 && <Panel>
            <DetailDisclosure label={es ? "Rendimientos por periodo" : "Returns by period"}>
              {(["capWeighted", "equalWeighted"] as const).map((method) => (
                <section key={method} className="border-b border-border py-2 last:border-b-0">
                  <h3 className="mb-1 text-xs font-semibold">{method === "capWeighted" ? (es ? "Por capitalización" : "Cap weighted") : (es ? "Ponderación igual" : "Equal weighted")}</h3>
                  <dl className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-5 xl:grid-cols-9">
                    {TIME_RANGES.map((period) => (
                      <div key={period}><dt className="text-fg-muted">{period}</dt><dd><PerformanceBadge value={stats.performance[method][period]} /></dd></div>
                    ))}
                  </dl>
                </section>
              ))}
            </DetailDisclosure>
          </Panel>}
        </>
      )}

      {view === "industries" && (
        <>
          <Panel title={messages.common.industries} subtitle={range}>
            {industries.length ? <ul className="divide-y divide-border">
              {industries.map((industry) => (
                <li key={industry.id}>
                  <Link href={withRange(industryPath(industry.slug), range)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 hover:bg-surface-hover">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold break-words text-link">{classificationLabel(locale, industry.name)}</span>
                      <span className="text-xs text-fg-muted">{industry.rows.length} {es ? "valores" : "securities"}</span>
                    </span>
                    <PerformanceBadge value={industry.stats.performance.capWeighted[range]} label={timeRangeLabel(locale, range)} />
                  </Link>
                </li>
              ))}
            </ul> : <EmptyState compact title={es ? "Sin industrias con componentes" : "No industries with constituents"} />}
          </Panel>
          {data.rows.length > 0 && <Panel title={es ? "Mapa de calor" : "Heatmap"} subtitle={es ? range + " · tamaño por capitalización verificada" : range + " · sized by verified market cap"}>
            <Heatmap data={data.heatmap} aspectRatio={2.65} locale={locale} />
          </Panel>}
        </>
      )}

      {view === "companies" && <SectorCompanies base={base} data={data} query={query} locale={locale} />}
      {fundamentals && <GroupFundamentalsPanel data={fundamentals} scope={name} locale={locale} />}
      {context && <EntityContext kind="sector" name={name} events={context.events} impacts={context.impacts} href={context.newsHref} locale={locale} />}
    </EntityPage>
  );
}
