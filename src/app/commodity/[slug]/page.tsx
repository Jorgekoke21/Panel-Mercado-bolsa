import Link from "next/link";
import { notFound } from "next/navigation";
import { getRepositories } from "@/data/registry";
import { getServerLocale } from "@/i18n/server";
import { commodityCopy, commodityName, instrumentHelp } from "@/i18n/commodities";
import { commodityMetrics } from "@/commodities/metrics";
import { COMMODITY_CATALOG } from "@/commodities/catalog";
import { CommodityProvenance, PerformanceMatrix } from "@/components/commodities/panels";
import { DriverPanel, SectorPanel, CompanyPanel, ChainPanel } from "@/components/commodities/ux-panels";
import { NewsPreview } from "@/components/commodities/news-preview";
import { CommodityNews } from "@/components/commodities/news-filter";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { PriceChart } from "@/components/market/price-chart";
import { buttonClass, tabItemClass, tabListClass } from "@/components/ui/styles";
import { getCommodityRelations } from "@/services/commodities";
import { getGroupNews } from "@/services/news";
import { localizeEventCards } from "@/translation/server";
import { formatNumber, formatPercent } from "@/lib/format";
import type { CommodityPeriod } from "@/domain/commodities";

const sections = ["summary", "price", "drivers", "exposure", "news", "sources"] as const;
export async function generateMetadata({ params }: PageProps<"/commodity/[slug]">) { return { title: commodityName(await getServerLocale(), (await params).slug) }; }
export default async function CommodityPage({ params, searchParams }: PageProps<"/commodity/[slug]">) {
  const { slug } = await params, query = await searchParams;
  const section = sections.find((s) => s === query.section) ?? "summary";
  const commodity = COMMODITY_CATALOG.find((c) => c.slug === slug);
  if (!commodity) notFound();
  const locale = await getServerLocale(), c = commodityCopy(locale), repos = getRepositories(), now = new Date();
  const [record, relations, events] = await Promise.all([repos.commodities?.get(slug), getCommodityRelations(repos, commodity.nodes), ["summary", "news"].includes(section) ? getGroupNews(repos, commodity.nodes, { now, days: 7, limit: section === "news" ? 200 : 3 }) : Promise.resolve([])]);
  const localized = await localizeEventCards(events, locale);
  const view = { ...(record ?? { commodity, series: null, status: "MISSING" as const }), metrics: commodityMetrics(record?.series ?? null) };
  const s = view.series, i = s?.instrument, m = view.metrics;
  const href = (tab: typeof sections[number]) => `/commodity/${slug}${tab === "summary" ? "" : `?section=${tab}`}`;
  const labels = { summary: c.summary, price: c.priceTab, drivers: c.driversTab, exposure: c.exposureTab, news: c.newsTab, sources: c.sourcesTab };
  const bars = s?.observations.flatMap((b) => b.open !== null && b.high !== null && b.low !== null ? [{ time: b.date, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }] : []) ?? [];
  const hasOhlc = !!s && bars.length === s.observations.length;
  const chart = <Panel title={c.chart} subtitle={!i ? c.missing : i.frequency === "monthly" ? c.monthly : c.daily} tone="technical" surface="data" bodyClassName="p-3"><div className={section === "summary" ? "[&_[role=img]]:h-64" : "[&_[role=img]]:h-96"}>{s?.observations.length ? <PriceChart bars={hasOhlc ? bars : []} linePoints={hasOhlc ? undefined : s.observations.map((b) => ({ time: b.date, value: b.close }))} overlays={m.overlays} ariaLabel={`${commodityName(locale, slug)} · ${c.chart}`} /> : <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-4 text-center"><p className="font-bold">{c.chartMissing}</p><p className="max-w-xl text-xs text-fg-muted">{c.noSource}</p></div>}</div></Panel>;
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
      code={commodity.canonicalSymbol}
      meta={i ? <><span>{i.name}</span><Badge title={instrumentHelp(locale, i.instrumentType)}>{c.types[i.instrumentType]}</Badge></> : undefined}
      aside={
        <>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[27px] leading-tight font-extrabold tabular-nums">{formatNumber(m.close, 2, locale)}</span>
            {i && <span className="text-xs text-fg-muted">{i.currency} / {c.units[i.priceUnit]}</span>}
          </div>
          <CommodityProvenance view={view} locale={locale} />
        </>
      }
    />
    <nav aria-label={c.sections} className={tabListClass + " sticky top-14 z-10 min-w-0 rounded-ctl border border-border-strong"}>{sections.map((tab) => <Link key={tab} href={href(tab)} prefetch={false} scroll={false} aria-current={section === tab ? "page" : undefined} className={tabItemClass(section === tab, tab === "drivers" ? "ai" : "default")}>{labels[tab]}</Link>)}</nav>
    {section === "summary" && <>
      {chart}
      {mainPeriods.some((period) => m.returns[period] !== null) && (
        <dl className="flex flex-wrap gap-x-5 gap-y-2 border-b border-border px-2 py-2 text-xs">
          {mainPeriods.filter((period) => m.returns[period] !== null).map((period) => <div key={period} className="flex items-baseline gap-2"><dt className="text-fg-muted">{period}</dt><dd><PerformanceBadge value={m.returns[period]} label={period} /></dd></div>)}
        </dl>
      )}
      <div className="grid min-w-0 items-start gap-2 lg:grid-cols-2">
        <DriverPanel data={relations} locale={locale} compact limit={3} href={href("drivers")} />
        <NewsPreview events={localized} locale={locale} now={now} href={href("news")} />
      </div>
      <SectorPanel data={relations} locale={locale} compact limit={3} href={href("exposure")} />
    </>}
    {section === "price" && <><div className="grid min-w-0 gap-3 lg:grid-cols-12"><div className="min-w-0 lg:col-span-8">{chart}</div><div className="min-w-0 lg:col-span-4"><Panel title={c.technical} tone="technical" actions={<Badge variant="synthetic">{c.calculated}</Badge>}>{i?.frequency !== "daily" ? <p className="p-4 text-sm text-fg-secondary">{i ? c.dailyUnavailable : c.missingIndicators}</p> : <><dl className="divide-y divide-border px-3">{metrics.filter((metric) => metric.value !== null).map((metric) => <div key={metric.label} className="flex justify-between gap-3 py-2.5 text-xs"><dt title={metric.help} className="text-fg-muted">{metric.label}</dt><dd className="shrink-0 font-semibold tabular-nums">{typeof metric.value === "number" ? formatNumber(metric.value, 2, locale) : metric.value}</dd></div>)}</dl>{!hasOhlc && <p className="border-t border-border p-3 text-xs text-fg-muted">{c.noAtr}</p>}</>}</Panel></div></div><PerformanceMatrix views={[view]} locale={locale} availableOnly /></>}
    {section === "drivers" && <div className="grid min-w-0 gap-3 lg:grid-cols-12"><div className="min-w-0 lg:col-span-7"><DriverPanel data={relations} locale={locale} limit={5} /></div><div className="min-w-0 lg:col-span-5"><ChainPanel data={relations} locale={locale} /></div></div>}
    {section === "exposure" && <><SectorPanel data={relations} locale={locale} limit={6} /><CompanyPanel data={relations} locale={locale} /></>}
    {section === "news" && <Panel title={c.news} tone="news"><CommodityNews key={slug} now={now} events={localized} /></Panel>}
    {section === "sources" && <div className="grid min-w-0 gap-3 lg:grid-cols-12"><div className="min-w-0 lg:col-span-7"><Panel title={c.metadata}><dl className="grid gap-3 p-4 text-xs sm:grid-cols-2">{[[c.source, s?.provenance.sourceLabel], [locale === "es" ? "Proveedor" : "Provider", i?.provider], ["Dataset", s?.provenance.dataset], [locale === "es" ? "Símbolo del proveedor" : "Provider symbol", i?.providerSymbol], [locale === "es" ? "Símbolo canónico" : "Canonical symbol", commodity.canonicalSymbol], [locale === "es" ? "Nombre original" : "Original name", commodityName("en", slug)], [locale === "es" ? "Tipo de instrumento" : "Instrument type", i?.instrumentType], [c.instruments, i?.name], ["ID", i?.id], [c.unit, i ? `${i.currency} / ${c.units[i.priceUnit]}` : null], [c.frequency, i ? i.frequency === "daily" ? c.daily : c.monthly : null], [c.region, i?.region], ["asOf", s?.provenance.asOf], ["ingestedAt", s?.provenance.ingestedAt ?? s?.retrievedAt], [c.retrieved, s?.retrievedAt], [c.license, i?.licenseClass], [c.observations, s?.observations.length], [locale === "es" ? "Primera observación" : "First observation", s?.observations[0]?.date], [locale === "es" ? "Última observación" : "Last observation", m.asOf], ["OHLC", hasOhlc ? (locale === "es" ? "Disponible" : "Available") : (locale === "es" ? "No disponible" : "Unavailable")]].map(([key, value]) => <div key={key}><dt className="text-fg-muted">{key}</dt><dd className="mt-1 break-words font-semibold">{value ?? "—"}</dd></div>)}{i && <div><dt className="text-fg-muted">{c.source}</dt><dd><a className="break-all text-link" href={i.sourceUrl} target="_blank" rel="noreferrer">{i.sourceUrl}</a></dd></div>}</dl></Panel></div><div className="min-w-0 lg:col-span-5"><Panel title={c.method}><div className="space-y-3 p-4 text-xs text-fg-secondary"><p>{i ? instrumentHelp(locale, i.instrumentType) : c.noSource}</p><p>{i?.frequency === "monthly" ? c.dailyUnavailable : i ? c.noAtr : c.missingIndicators}</p><p>{c.unitHelp}</p><p>{c.rangeHelp}</p><p>{c.rsiHelp}</p><p>{c.atrHelp}</p><p>{c.continuousHelp}</p><p>{c.caveat}</p></div></Panel></div></div>}
    <div className="flex flex-wrap gap-3"><Link className={buttonClass("ai")} href={`/ask?q=${encodeURIComponent(`${c.askQuestion} ${commodityName(locale, slug)}?`)}`}>{c.ask}</Link>{section === "summary" && <Link className="self-center text-xs text-link" href={href("sources")}>{c.sourcesTab}</Link>}</div>
  </EntityPage>;
}
