import { WatchButton } from "@/components/watchlist/watch-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRepositories } from "@/data/registry";
import { getServerLocale } from "@/i18n/server";
import { commodityCopy, commodityName, commodityObservationLabel, instrumentHelp } from "@/i18n/commodities";
import { commodityMetrics } from "@/commodities/metrics";
import { COMMODITY_CATALOG, COMMODITY_INSTRUMENTS, commodityPublicationUrl } from "@/commodities/catalog";
import { CommodityProvenance, PerformanceMatrix } from "@/components/commodities/panels";
import { DriverPanel, SectorPanel, CompanyPanel, ChainPanel } from "@/components/commodities/ux-panels";
import { NewsPreview } from "@/components/commodities/news-preview";
import { CommodityNews } from "@/components/commodities/news-filter";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { Panel } from "@/components/ui/panel";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { PriceChart } from "@/components/market/price-chart";
import { buttonClass, tabItemClass, tabListClass } from "@/components/ui/styles";
import { getCommodityRelations } from "@/services/commodities";
import { getGroupNews } from "@/services/news";
import { localizeEventCards } from "@/translation/server";
import { formatDate, formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import type { CommodityPeriod } from "@/domain/commodities";

const sections = ["summary", "price", "drivers", "exposure", "news", "sources"] as const;
export async function generateMetadata({ params }: PageProps<"/commodity/[slug]">) { return { title: commodityName(await getServerLocale(), (await params).slug) }; }
export default async function CommodityPage({ params, searchParams }: PageProps<"/commodity/[slug]">) {
  const { slug } = await params, query = await searchParams;
  const section = sections.find((s) => s === query.section) ?? "summary";
  const commodity = COMMODITY_CATALOG.find((c) => c.slug === slug);
  if (!commodity) notFound();
  const locale = await getServerLocale(), c = commodityCopy(locale), repos = getRepositories(), now = new Date();
  const [record, relations, events] = await Promise.all([repos.commodities?.get(slug), ["summary", "drivers", "exposure"].includes(section) ? getCommodityRelations(repos, commodity.nodes) : null, ["summary", "news"].includes(section) ? getGroupNews(repos, commodity.nodes, { now, days: 7, limit: section === "news" ? 200 : 3, directOnly: true }) : Promise.resolve([])]);
  const localized = await localizeEventCards(events, locale);
  const view = { ...(record ?? { commodity, series: null, status: "MISSING" as const }), metrics: commodityMetrics(record?.series ?? null) };
  const s = view.series, i = s?.instrument, m = view.metrics;
  const configuredInstrument = COMMODITY_INSTRUMENTS.find((instrument) => instrument.commoditySlug === slug);
  const noPrice = <p className="rounded-card border border-border-strong bg-surface p-3 text-xs text-fg-muted">{configuredInstrument ? c.notLoaded : c.noSource}</p>;
  const href = (tab: typeof sections[number]) => `/commodity/${slug}${tab === "summary" ? "" : `?section=${tab}`}`;
  const labels = { summary: c.summary, price: c.priceTab, drivers: c.driversTab, exposure: c.exposureTab, news: c.newsTab, sources: c.sourcesTab };
  const bars = s?.observations.flatMap((b) => b.open !== null && b.high !== null && b.low !== null ? [{ time: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }] : []) ?? [];
  const hasOhlc = !!s && bars.length === s.observations.length;
  const chart = s ? <Panel title={c.chart} subtitle={i?.frequency === "monthly" ? c.monthlyAverage : c.priceAssessment} tone="technical" surface="data" bodyClassName="p-3"><div className={section === "summary" ? "[&_[role=img]]:h-64" : "[&_[role=img]]:h-96"}><PriceChart bars={hasOhlc ? bars : []} linePoints={hasOhlc ? undefined : s.observations.map((b) => ({ time: b.date, value: b.close }))} overlays={m.overlays} ariaLabel={`${commodityName(locale, slug)} · ${c.chart}`} /></div></Panel> : null;
  const mainPeriods: CommodityPeriod[] = i?.frequency === "monthly" ? ["1M", "YTD", "1Y"] : ["1D", "1M", "1Y"];
  const metrics: { label: string; value: string | number | null; help?: string }[] = [
    { label: "RSI14", value: m.rsi, help: c.rsiHelp }, { label: "ATR14", value: m.atr, help: c.atrHelp },
    { label: c.closeRange, value: m.low52w !== null && m.high52w !== null ? `${formatNumber(m.low52w, 2, locale)} – ${formatNumber(m.high52w, 2, locale)}` : null, help: c.rangeHelp },
    { label: c.volatility, value: m.volatility !== null ? formatPercent(m.volatility, { digits: 2 }, locale) : null },
    { label: "MACD 12/26/9", value: m.macd.line },
    ...[20, 50, 200].flatMap((p) => [{ label: `SMA${p}`, value: m.averages[p]!.sma }, { label: `EMA${p}`, value: m.averages[p]!.ema }, { label: `${c.distance} EMA${p}`, value: m.close !== null && m.averages[p]!.ema ? formatPercent(m.close / m.averages[p]!.ema! - 1, { digits: 2, signed: true }, locale) : null }]),
  ];
  return <EntityPage>
    <Link className="w-fit text-xs font-semibold text-link hover:underline" href="/commodities">← {c.back}</Link>
    <EntityHeader
      locale={locale}
      title={commodityName(locale, slug)}
      actions={<WatchButton target={{ kind: "commodity", href: href("summary"), title: commodityName(locale, slug) }} />}
      code={commodity.canonicalSymbol}
      meta={i?.frequency === "daily" ? i.name : undefined}
      aside={
        <>
          {i && <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[27px] leading-tight font-extrabold tabular-nums">{formatNumber(m.close, 2, locale)}</span>
            <span className="text-xs text-fg-muted">{i.currency} / {c.units[i.priceUnit]}</span>
          </div>}
          <CommodityProvenance view={view} locale={locale} now={now} />
        </>
      }
    />
    <nav aria-label={c.sections} className={tabListClass + " sticky top-14 z-10 min-w-0 rounded-ctl border border-border-strong"}>{sections.filter((tab) => tab !== "price" || i || section === "price").map((tab) => <Link key={tab} href={href(tab)} prefetch={false} scroll={false} aria-current={section === tab ? "page" : undefined} className={tabItemClass(section === tab, tab === "drivers" ? "ai" : "default")}>{labels[tab]}</Link>)}</nav>
    {section === "summary" && <>
      {chart ?? noPrice}
      {mainPeriods.some((period) => m.returns[period] !== null) && (
        <dl className="flex flex-wrap gap-x-5 gap-y-2 border-b border-border px-2 py-2 text-xs">
          {mainPeriods.filter((period) => m.returns[period] !== null).map((period) => <div key={period} className="flex items-baseline gap-2"><dt className="text-fg-muted">{period}</dt><dd><PerformanceBadge value={m.returns[period]} label={period} /></dd></div>)}
        </dl>
      )}
      <div className="grid min-w-0 items-start gap-2 lg:grid-cols-2">
        <NewsPreview events={localized} locale={locale} now={now} href={href("news")} />
        {relations && <SectorPanel data={relations} locale={locale} compact limit={3} href={href("exposure")} />}
      </div>
    </>}
    {section === "price" && (s ? <>
      <div className="grid min-w-0 items-start gap-2 lg:grid-cols-12">
        <div className={i?.frequency === "daily" ? "min-w-0 lg:col-span-8" : "min-w-0 lg:col-span-12"}>{chart}</div>
        {i?.frequency === "daily" && <Panel className="min-w-0 lg:col-span-4" title={c.technical}>
          <dl className="divide-y divide-border px-3">
            {metrics.filter((metric) => metric.value !== null).map((metric) => (
              <div key={metric.label} className="flex justify-between gap-3 py-2 text-xs">
                <dt title={metric.help} className="text-fg-muted">{metric.label}</dt>
                <dd className="shrink-0 font-semibold tabular-nums">{typeof metric.value === "number" ? formatNumber(metric.value, 2, locale) : metric.value}</dd>
              </div>
            ))}
          </dl>
          {!hasOhlc && <p className="border-t border-border p-3 text-xs text-fg-muted">{c.noAtr}</p>}
        </Panel>}
      </div>
      <PerformanceMatrix views={[view]} locale={locale} availableOnly />
    </> : noPrice)}
    {section === "drivers" && relations && <div className="grid min-w-0 items-start gap-2 lg:grid-cols-2"><DriverPanel data={relations} locale={locale} limit={5} /><ChainPanel data={relations} locale={locale} /></div>}
    {section === "exposure" && relations && <><SectorPanel data={relations} locale={locale} limit={6} /><CompanyPanel data={relations} locale={locale} /></>}
    {section === "news" && <Panel title={c.news} tone="news"><CommodityNews key={slug} now={now} events={localized} /></Panel>}
    {section === "sources" && (configuredInstrument ? (
      <Panel title={c.sourcesTab}>
        {s && m.asOf && (
          <dl className="grid gap-x-4 gap-y-3 p-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {[
              [c.source, s.provenance.sourceLabel],
              [c.instruments, configuredInstrument.name],
              [c.unit, `${configuredInstrument.currency} / ${c.units[configuredInstrument.priceUnit]}`],
              [c.updated, commodityObservationLabel(m.asOf, configuredInstrument.frequency === "monthly", locale)],
              [c.reviewDate, `${formatDateTime(s.retrievedAt, locale)} UTC`],
              [c.observations, `${formatNumber(s.observations.length, 0, locale)} · ${formatDate(s.observations[0]?.date, locale)} – ${formatDate(m.asOf, locale)}`],
            ].map(([label, value]) => <div key={label}><dt className="text-fg-muted">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}
          </dl>
        )}
        <p className="border-t border-border p-3 text-xs text-fg-secondary">{instrumentHelp(locale, configuredInstrument.instrumentType)}</p>
        <a className="inline-block px-3 pb-3 text-xs font-semibold text-link hover:underline" href={commodityPublicationUrl(configuredInstrument)} target="_blank" rel="noreferrer">{c.openSource} ↗</a>
      </Panel>
    ) : noPrice)}
    <div className="flex flex-wrap gap-3"><Link className={buttonClass("ai")} href={`/ask?q=${encodeURIComponent(`${c.askQuestion} ${commodityName(locale, slug)}?`)}`}>{c.ask}</Link></div>
  </EntityPage>;
}
