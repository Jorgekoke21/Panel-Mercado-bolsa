import { WatchButton } from "@/components/watchlist/watch-button";
import Link from "next/link";
import { getRepositories } from "@/data/registry";
import { getServerLocale } from "@/i18n/server";
import { commodityCopy, commodityName } from "@/i18n/commodities";
import { getCommodityViews, getCommodityRelations } from "@/services/commodities";
import { CommodityCard, PerformanceMatrix } from "@/components/commodities/panels";
import { DriverPanel, SectorPanel } from "@/components/commodities/ux-panels";
import { RankingTabs } from "@/components/commodities/ranking-tabs";
import { NewsPreview } from "@/components/commodities/news-preview";
import { CommodityNews } from "@/components/commodities/news-filter";
import { Panel } from "@/components/ui/panel";
import { getGroupNews } from "@/services/news";
import { localizeEventCards } from "@/translation/server";
import { COMMODITY_CATALOG } from "@/commodities/catalog";
import { isCommodityObservationStale } from "@/commodities/freshness";

export async function generateMetadata() { return { title: commodityCopy(await getServerLocale()).title }; }
export default async function CommoditiesPage({ searchParams }: PageProps<"/commodities">) {
  const locale = await getServerLocale(), c = commodityCopy(locale), repos = getRepositories(), now = new Date();
  const newsView = (await searchParams).view === "news";
  const nodes = [...new Set(COMMODITY_CATALOG.flatMap((v) => v.nodes))];
  const [views, relations, events] = await Promise.all([
    newsView ? [] : getCommodityViews(repos),
    newsView ? null : getCommodityRelations(repos, nodes),
    getGroupNews(repos, nodes, { now, days: 7, limit: newsView ? 200 : 4, directOnly: true }),
  ]);
  const localized = await localizeEventCards(events, locale);
  const spot = views.filter((v) => v.series?.instrument.frequency === "daily");
  const uncovered = views.filter((v) => !v.series);
  const groups = [
    { id: "energy", title: c.spotGroup, entries: spot },
    { id: "monthly", title: c.monthlyGroup, entries: views.filter((v) => v.series?.instrument.frequency === "monthly") },
  ];
  const rankings = spot.flatMap(({ commodity, metrics }) => {
    if (!metrics.asOf || isCommodityObservationStale(metrics.asOf, "daily", now)) return [];
    const { asOf, returns, volatility, rsi, close, high52w, low52w } = metrics;
    return [{ slug: commodity.slug, frequency: "daily" as const, asOf, metrics: { returns, volatility, rsi, close, high52w, low52w } }];
  });

  return (
    <div className="flex min-w-0 flex-col gap-4 p-3 lg:p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border-strong pb-3">
        <h1 className="font-display text-[26px] font-extrabold">{newsView ? c.newsTab : c.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
        <WatchButton target={{ kind: "view", href: newsView ? "/commodities?view=news" : "/commodities", title: newsView ? c.title + " · " + c.newsTab : c.title }} />
        {newsView ? <Link href="/commodities" className="text-xs font-semibold text-link">← {c.back}</Link> : (
          <p className="text-xs text-fg-muted">{views.length - uncovered.length}/{views.length} {c.coverageSummary}</p>
        )}
        </div>
      </header>
      {newsView ? <Panel title={c.news} tone="news"><CommodityNews events={localized} now={now} /></Panel> : (
        <>
          {groups.filter((group) => group.entries.length).map(({ id, title, entries }) => (
            <section key={id} id={id} className="scroll-mt-16" aria-labelledby={`commodity-${id}`}>
              <h2 id={`commodity-${id}`} className="mb-2 text-sm font-bold">{title}</h2>
              <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {entries.map((view) => <CommodityCard key={view.commodity.slug} view={view} locale={locale} now={now} />)}
              </div>
            </section>
          ))}
          {uncovered.length > 0 && (
            <section aria-labelledby="commodity-uncovered" className="border-t border-border pt-2">
              <h2 id="commodity-uncovered" className="mb-2 text-xs font-bold">{c.uncoveredGroup}</h2>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {uncovered.map(({ commodity }) => (
                  <li key={commodity.slug}><Link className="font-semibold text-link hover:underline" href={`/commodity/${commodity.slug}`}>{commodityName(locale, commodity.slug)} <span aria-hidden>›</span></Link></li>
                ))}
              </ul>
            </section>
          )}
          <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
            <RankingTabs views={rankings} />
            <NewsPreview events={localized} locale={locale} now={now} href="/commodities?view=news" />
          </div>
          <details className="min-w-0 rounded-card border border-border-strong bg-surface">
            <summary className="cursor-pointer p-3 text-xs font-bold text-link">{c.fullMatrix}</summary>
            <PerformanceMatrix views={views} locale={locale} />
          </details>
          {relations && <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
            <DriverPanel data={relations} locale={locale} compact global limit={4} />
            <SectorPanel data={relations} locale={locale} compact limit={4} />
          </div>}
        </>
      )}
    </div>
  );
}
