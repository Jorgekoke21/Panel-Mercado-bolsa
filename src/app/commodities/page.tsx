import Link from "next/link";
import { getRepositories } from "@/data/registry";
import { getServerLocale } from "@/i18n/server";
import { commodityCopy, familyName } from "@/i18n/commodities";
import { getCommodityViews, getCommodityRelations } from "@/services/commodities";
import { CommodityCard, PerformanceMatrix } from "@/components/commodities/panels";
import { DriverPanel, SectorPanel } from "@/components/commodities/ux-panels";
import { RankingTabs } from "@/components/commodities/ranking-tabs";
import { NewsPreview } from "@/components/commodities/news-preview";
import { CommodityNews } from "@/components/commodities/news-filter";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { getGroupNews } from "@/services/news";
import { localizeEventCards } from "@/translation/server";
import { COMMODITY_CATALOG } from "@/commodities/catalog";
import type { CommodityFamily } from "@/domain/commodities";

export async function generateMetadata() { return { title: commodityCopy(await getServerLocale()).title }; }
export default async function CommoditiesPage({ searchParams }: PageProps<"/commodities">) {
  const locale = await getServerLocale(), c = commodityCopy(locale), repos = getRepositories(), now = new Date();
  const newsView = (await searchParams).view === "news";
  const nodes = [...new Set(COMMODITY_CATALOG.flatMap((v) => v.nodes))];
  const [views, relations, events] = await Promise.all([getCommodityViews(repos), getCommodityRelations(repos, nodes), getGroupNews(repos, nodes, { now, days: 7, limit: newsView ? 200 : 4 })]);
  const localized = await localizeEventCards(events, locale);
  const latest = views.map((v) => v.metrics.asOf).filter((v): v is string => !!v).sort().at(-1);
  return <div className="flex min-w-0 flex-col gap-3 p-3 lg:p-4">
    <header className="border-b-2 border-border-brand pb-3"><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="font-display text-[26px] font-extrabold">{c.title}</h1><div className="flex flex-wrap gap-2"><Badge variant="official">REAL {views.filter((v) => v.status === "REAL").length}/8</Badge><Badge variant="warning">PARTIAL {views.filter((v) => v.status === "PARTIAL").length}/8</Badge><Badge>MISSING {views.filter((v) => v.status === "MISSING").length}/8</Badge></div></div><p className="mt-1 text-xs text-fg-secondary">{c.subtitle}</p><p className="mt-2 text-[10px] text-fg-muted">8 · {c.updated}: {latest ?? "—"}</p></header>
    {newsView ? <><Link href="/commodities" className="text-xs text-link">← {c.back}</Link><Panel title={c.news} tone="news"><CommodityNews events={localized} now={now} /></Panel></> : <>
      <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-12">{(["precious", "energy", "industrial", "strategic"] as CommodityFamily[]).map((family) => <section key={family} id={family} className={`min-w-0 ${family === "energy" || family === "strategic" ? "xl:col-span-8" : "xl:col-span-4"}`}><h2 className="mb-1.5 text-[10px] font-bold tracking-wide uppercase">{familyName(locale, family)}</h2><div className={`grid min-w-0 gap-2 sm:grid-cols-2 ${family === "energy" ? "xl:grid-cols-3" : ""}`}>{views.filter((v) => v.commodity.family === family).map((v) => <CommodityCard key={v.commodity.slug} view={v} locale={locale} />)}</div></section>)}</div>
      <div className="grid min-w-0 gap-3 lg:grid-cols-12"><div className="min-w-0 lg:col-span-8"><DriverPanel data={relations} locale={locale} compact global limit={6} /></div><div className="min-w-0 lg:col-span-4"><RankingTabs views={views.map((v) => ({ slug: v.commodity.slug, frequency: v.series?.instrument.frequency, metrics: { returns: v.metrics.returns, volatility: v.metrics.volatility, rsi: v.metrics.rsi, close: v.metrics.close, high52w: v.metrics.high52w, low52w: v.metrics.low52w } }))} /></div></div>
      <div className="grid min-w-0 gap-3 lg:grid-cols-12"><div className="min-w-0 lg:col-span-7"><SectorPanel data={relations} locale={locale} compact limit={6} /></div><div className="min-w-0 lg:col-span-5"><NewsPreview events={localized} locale={locale} now={now} href="/commodities?view=news" /></div></div>
      <details className="min-w-0 rounded-card border-2 border-border-brand bg-surface"><summary className="cursor-pointer p-3 text-xs font-bold text-link">{c.fullMatrix}</summary><PerformanceMatrix views={views} locale={locale} /></details>
    </>}
  </div>;
}
