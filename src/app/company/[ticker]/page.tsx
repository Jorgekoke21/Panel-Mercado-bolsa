import { FinancialReading } from "@/components/company/financial-reading";
import { EarningsReading } from "@/components/company/earnings-reading";
import { getEarningsView, getFinancialsView } from "@/services/company-fundamentals";
import Link from "next/link";
import { Suspense } from "react";
import { BusinessDNA } from "@/components/business/business-profile";
import { DetailDisclosure } from "@/components/entity/detail-disclosure";
import { EntityContext } from "@/components/entity/sections";
import { ComparisonPanel } from "@/components/market/comparison-panel";
import { FinancialMetric } from "@/components/market/financial-metric";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { PerformanceLadder } from "@/components/market/performance-ladder";
import { PriceChartPanel } from "@/components/market/price-chart-panel";
import { RangeBar } from "@/components/market/range-bar";
import { TickerCell } from "@/components/market/ticker-cell";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getRepositories } from "@/data/registry";
import { TIME_RANGES, type TimeRange } from "@/domain/time-range";
import { classificationLabel } from "@/i18n/classification";
import { commodityCopy, commodityName } from "@/i18n/commodities";
import { marketCapStatusLabel, timeRangeLabel } from "@/i18n/domain";
import type { Locale } from "@/i18n/messages";
import { getServerMessages } from "@/i18n/server";
import type { NodeKey } from "@/knowledge/types";
import { MARKET_CAP_STATUS_TEXT } from "@/lib/calculations/market-cap";
import { formatCompact, formatDate, formatInteger, formatNumber, formatPrice, formatRatio } from "@/lib/format";
import { companyPath } from "@/lib/routes";
import { getCompanyCommodityRelations } from "@/services/commodities";
import { getCompanyOverview, type CompanyHeaderData } from "@/services/companies";
import { getCompanyBusiness } from "@/services/company-business";
import { getGroupNews, getImpactsOn } from "@/services/news";
import { getComparison } from "@/services/relative-performance";
import { localizeEntityContext } from "@/translation/server";
import { loadCompanyWithHistory } from "./load";

const SUMMARY_RANGES: readonly TimeRange[] = ["1W", "1M", "3M", "YTD", "1Y"];

export default async function CompanyOverviewPage({ params }: PageProps<"/company/[ticker]">) {
  const { ticker } = await params;
  const [{ locale, messages }, header] = await Promise.all([getServerMessages(), loadCompanyWithHistory(ticker)]);
  const { security, row, realMarketData: real } = header;
  const snapshot = row.snapshot;
  const es = locale === "es";

  return (
    <>
      <Suspense fallback={<p role="status" className="text-xs text-fg-muted">{messages.common.loading}</p>}>
        <CompanyOverviewReading header={header} locale={locale} />
      </Suspense>
      <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_17rem]">
        {real ? <PriceChartPanel title={es ? "Histórico de precios" : "Price history"} chart={real.chart} provenance={real.provenance} firstSession={real.firstSession} locale={locale} /> : (
          <Panel title={es ? "Histórico de precios" : "Price history"}>
            <EmptyState compact title={messages.company.noPriceHistory} />
          </Panel>
        )}
        <Panel title={messages.company.keyMetrics}>
          <dl className="px-3">
            <FinancialMetric label={messages.market.marketCap} value={formatCompact(snapshot?.marketCap, security.currency, locale)} definition={real ? marketCapStatusLabel(locale, real.marketCap.status, MARKET_CAP_STATUS_TEXT[real.marketCap.status]) : undefined} />
            <FinancialMetric label={messages.market.volume} value={formatCompact(snapshot?.volume, null, locale)} />
            <FinancialMetric label={messages.market.relativeVolume} value={formatRatio(snapshot?.relativeVolume, 2, locale)} />
            <FinancialMetric label="RSI 14" value={formatNumber(snapshot?.rsi14, 1, locale)} />
          </dl>
          {snapshot?.low52w != null && snapshot.high52w != null && (
            <div className="border-t border-border px-3 py-2.5">
              <RangeBar low={snapshot.low52w} high={snapshot.high52w} current={snapshot.price} currency={security.currency} locale={locale} label={es ? "Rango de 52 semanas" : "52-week range"} />
            </div>
          )}
          <dl aria-label={messages.market.performance} className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-3 py-2.5 xl:grid xl:grid-cols-3">
            {SUMMARY_RANGES.map((range) => (
              <div key={range}>
                <dt className="text-xs text-fg-muted" title={timeRangeLabel(locale, range)}>{range}</dt>
                <dd><PerformanceBadge value={snapshot?.returns[range]} label={timeRangeLabel(locale, range)} /></dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Suspense fallback={<p className="px-1 text-xs text-fg-muted" role="status">{messages.common.loading}</p>}>
        <CompanyDetailSections header={header} locale={locale} />
      </Suspense>
    </>
  );
}

async function CompanyOverviewReading({ header, locale }: { header: CompanyHeaderData; locale: Locale }) {
  const { security, realMarketData } = header;
  const es = locale === "es";
  const repos = getRepositories();
  const [earnings, finances] = await Promise.all([
    getEarningsView(repos, security),
    getFinancialsView(repos, security, "annual"),
  ]);
  const snapshot = realMarketData?.snapshot;
  return <div className="grid min-w-0 gap-2">
    {earnings && <EarningsReading data={earnings} locale={locale} currency={security.currency} compact />}
    {finances && <FinancialReading data={finances} locale={locale} currency={security.currency} compact />}
    <section aria-label={es ? "Explorar la empresa" : "Explore this company"} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-card border border-border-strong bg-surface px-3 py-2 text-xs">
      {snapshot?.price != null && <span className="text-fg-secondary"><strong>{es ? "Último cierre" : "Latest close"}</strong> {formatPrice(snapshot.price, security.currency, locale)} · {formatDate(snapshot.asOfDate, locale)}</span>}
      <Link href={companyPath(security.ticker, "earnings")} className="font-semibold text-link hover:underline">{es ? "Leer resultados →" : "Read earnings →"}</Link>
      <Link href={companyPath(security.ticker, "financials")} className="font-semibold text-link hover:underline">{es ? "Entender beneficio y caja →" : "Understand profit and cash →"}</Link>
      <Link href={companyPath(security.ticker, "valuation")} className="font-semibold text-link hover:underline">{es ? "Explorar valoración →" : "Explore valuation →"}</Link>
    </section>
  </div>;
}

async function CompanyDetailSections({ header, locale }: { header: CompanyHeaderData; locale: Locale }) {
  const { security, realMarketData: real } = header;
  const c = security.classification;
  const es = locale === "es";
  const { messages } = await getServerMessages();
  const repos = getRepositories();
  const companyNode: NodeKey = `company:${security.companyId}`;
  const impactNodes: NodeKey[] = c ? [companyNode, `subIndustry:${c.subIndustry.code}`, `industry:${c.industry.code}`] : [companyNode];
  const [overview, business, commodities, comparison, events, impacts] = await Promise.all([
    getCompanyOverview(repos, header),
    getCompanyBusiness(repos, security.companyId),
    getCompanyCommodityRelations(repos, security.companyId),
    real ? getComparison(repos, [
      ...(c ? [
        { kind: "industry" as const, key: c.industry.id, label: c.industry.name, detail: "industry" },
        { kind: "sector" as const, key: c.sector.id, label: c.sector.name, detail: "sector" },
      ] : []),
      { kind: "index", key: "sp500", label: "S&P 500 constituents", detail: "synthetic, not the official S&P 500" },
    ], { id: security.securityId, label: security.ticker, detail: "price return", points: real.chart.bars.map((bar) => ({ time: bar.time, value: bar.close })) }) : null,
    getGroupNews(repos, [companyNode], { limit: 3 }),
    getImpactsOn(repos, impactNodes, { limit: 6 }),
  ]);
  const context = await localizeEntityContext({ events, impacts }, locale);
  const membership = header.memberships[0];
  const dataset = overview.datasets.find(({ id }) => id === membership?.datasetId);
  const profile = overview.profile;
  const hq = [security.headquarters.city, security.headquarters.region, security.headquarters.countryName && classificationLabel(locale, security.headquarters.countryName)].filter(Boolean).join(", ");
  const comparableLines = overview.aggregatesProvenance.isDemo && real ? [] : overview.aggregates;

  return (
    <>
      {comparison && <ComparisonPanel title={es ? "Rendimiento comparado" : "Relative performance"} data={comparison} />}
      <details className="min-w-0 rounded-card border border-border-strong bg-surface">
        <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-link">{es ? "Rendimientos por periodo" : "Returns by period"}</summary>
        <PerformanceLadder lines={[{ ...overview.company, emphasis: true }, ...comparableLines]} ranges={TIME_RANGES} locale={locale} />
        <p className="px-3 py-2 text-xs text-fg-muted">
          {es ? "Rendimiento del precio sin dividendos. Las referencias son índices sintéticos ponderados por capitalización." : "Price returns exclude dividends. Benchmarks are cap-weighted synthetic indices."}
        </p>
      </details>

      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
        <EntityContext kind="company" name={security.companyName} events={context.events} impacts={context.impacts} href={companyPath(security.ticker, "news")} locale={locale} />
        {overview.peers.length > 0 && (
          <Panel title={messages.company.peers} actions={<Link href={companyPath(security.ticker, "peers")} className="text-xs font-semibold text-link hover:underline">{es ? "Ver todos →" : "View all →"}</Link>}>
            {overview.peersProvenance.isDemo && <div className="px-3 py-1.5"><DataProvenanceBadge provenance={overview.peersProvenance} /></div>}
            <Table caption={messages.company.peers}>
              <THead><tr><Th>{messages.common.company}</Th><Th numeric>1D</Th><Th numeric>{messages.market.price}</Th></tr></THead>
              <tbody>{overview.peers.slice(0, 4).map((peer) => (
                <Tr key={peer.summary.securityId}>
                  <Td><TickerCell ticker={peer.ticker} name={peer.summary.companyName} className="[&>span:nth-child(2)]:max-w-28" /></Td>
                  <Td numeric><PerformanceBadge value={peer.snapshot?.returns["1D"]} label={timeRangeLabel(locale, "1D")} /></Td>
                  <Td numeric>{formatPrice(peer.snapshot?.price, peer.summary.currency, locale)}</Td>
                </Tr>
              ))}</tbody>
            </Table>
          </Panel>
        )}
      </div>

      {business.profile && <BusinessDNA state={business} ticker={security.ticker} locale={locale} />}
      {commodities.length > 0 && (
        <Panel title={commodityCopy(locale).title} actions={<Badge variant="inferred">{commodityCopy(locale).sectoral}</Badge>}>
          <div className="flex flex-wrap gap-2 px-3 py-2">{commodities.map((commodity) => <Link key={commodity.slug} href={`/commodity/${commodity.slug}`} className="text-xs font-semibold text-link hover:underline">{commodityName(locale, commodity.slug)}</Link>)}</div>
          <DetailDisclosure label={es ? "Cómo se relacionan" : "How they are related"}>{commodityCopy(locale).relationHelp}</DetailDisclosure>
        </Panel>
      )}
      <div className="min-w-0 rounded-card border border-border-strong bg-surface">
        <DetailDisclosure label={messages.company.identity}>
          {profile?.description && <p className="pb-2">{profile.description}</p>}
          <dl>
            {hq && <FinancialMetric label={messages.company.headquarters} value={hq} />}
            {profile?.foundedYear && <FinancialMetric label={messages.company.founded} value={profile.foundedYear} />}
            {profile?.cik && <FinancialMetric label="SEC CIK" value={profile.cik} />}
            <FinancialMetric label={messages.market.exchange} value={security.exchange.name} />
            <FinancialMetric label={messages.market.currency} value={security.currency} />
            {profile?.employees != null && <FinancialMetric label={messages.company.employees} value={formatInteger(profile.employees, locale)} />}
            {profile?.website && <FinancialMetric label={messages.company.website} value={<a href={profile.website} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{profile.website.replace(/^https?:\/\//, "")}</a>} />}
            {membership?.addedOn && <FinancialMetric label={es ? "Miembro del índice desde" : "Index member since"} value={formatDate(membership.addedOn, locale)} />}
          </dl>
          {header.themes.length > 0 && <p className="mt-2">{header.themes.map((theme) => classificationLabel(locale, theme.name)).join(" · ")}</p>}
          {dataset && <p className="mt-2 text-fg-muted">{es ? "Referencia" : "Reference"} · {dataset.source}{dataset.sourceRevisionAt && ` · ${formatDate(dataset.sourceRevisionAt, locale)}`}</p>}
        </DetailDisclosure>
      </div>
    </>
  );
}
