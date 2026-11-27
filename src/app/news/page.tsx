import { WatchButton } from "@/components/watchlist/watch-button";
import type { Metadata } from "next";
import Link from "next/link";
import { PulseEventRow } from "@/components/news/pulse-event-row";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { ClaimLegend, TimeAgo } from "@/components/news/primitives";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { cn } from "@/lib/cn";
import { formatDateTime, formatInteger } from "@/lib/format";
import { getWorldPulse, parsePulseView, PULSE_VIEW_LABELS, PULSE_VIEWS, type ThemeCount } from "@/services/news";
import { getServerMessages } from "@/i18n/server";
import { eventFamilyLabel, syncStatusLabel } from "@/i18n/domain";
import { classificationLabel } from "@/i18n/classification";
import { localizeEventCards } from "@/translation/server";
import { tabItemClass } from "@/components/ui/styles";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getServerMessages()).messages.news.worldPulse };
}
// The slowest configured feed is polled every four hours. Allow two hourly runs of slack.
const SOURCE_LAG_MS = 6 * 3_600_000;

function ThemeList({ title, items, locale, limit }: { title: string; items: ThemeCount[]; locale: "es" | "en"; limit?: number }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 px-2.5 py-2">
      <h3 className="text-[10px] font-semibold tracking-wide text-fg-muted uppercase">{title}</h3>
      <ul className="flex flex-wrap gap-1">
        {(limit === undefined ? items : items.slice(0, limit)).map((t) => (
          <li key={t.node}>
            <Link href={`/news?node=${encodeURIComponent(t.node)}`} className="inline-flex items-center gap-1 rounded-[3px] border border-border px-1.5 py-px text-[10px] text-fg-secondary hover:border-border-brand hover:text-link" title={locale === "es" ? `${t.events} evento(s) mencionan directamente ${t.label}; pulsa para filtrar` : `${t.events} event(s) mention ${t.label} directly — click to filter`}>
              {classificationLabel(locale, t.label)}
              <span className="font-mono text-fg-muted">{t.events}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const { locale, messages } = await getServerMessages();
  const query = await searchParams;
  const view = parsePulseView(query.view);
  const node = typeof query.node === "string" ? query.node : null;
  const now = new Date();
  const data = await getWorldPulse(getRepositories(), { view, node, now });
  const displayEvents = await localizeEventCards(data.events, locale);
  const lastRun = data.runs.find((r) => r.jobType === "news_ingest");
  const viewLabels: Record<(typeof PULSE_VIEWS)[number], string> = locale === "es"
    ? { top: "Destacados", markets: "Mercados", companies: "Empresas", sectors: "Sectores", commodities: "Materias primas", macro: "Macro", geopolitics: "Geopolítica", regulation: "Regulación", technology: "Tecnología" }
    : PULSE_VIEW_LABELS;
  const savedQuery = new URLSearchParams();
  if (view !== "top") savedQuery.set("view", view);
  if (data.nodeFilter) savedQuery.set("node", data.nodeFilter.node);
  const viewTitle = [messages.news.worldPulse, view !== "top" ? viewLabels[view] : null, data.nodeFilter ? classificationLabel(locale, data.nodeFilter.label) : null].filter(Boolean).join(" · ");

  return (
    <div className="flex min-w-0 flex-col gap-3 p-3 lg:p-4">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border-strong pb-3">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-tight text-fg sm:text-[30px]">{messages.news.worldPulse}</h1>
          <p className="mt-1 text-xs text-fg-muted">
            {locale === "es" ? `${formatInteger(data.totalEvents, locale)} eventos en ${data.windowDays} días` : `${formatInteger(data.totalEvents, locale)} events in ${data.windowDays} days`}
            {displayEvents.length < data.totalEvents && <> · {locale === "es" ? `${displayEvents.length} en pantalla` : `${displayEvents.length} displayed`}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WatchButton target={{ kind: "view", href: savedQuery.size ? "/news?" + savedQuery : "/news", title: viewTitle }} />
        <a href="#pulse-topics" className="text-xs font-semibold text-link hover:underline xl:hidden">{locale === "es" ? "Temas destacados ↓" : "Trending topics ↓"}</a>
        </div>
      </header>

      <nav aria-label={locale === "es" ? "Categorías de noticias" : "News categories"} className="flex min-w-0 flex-wrap gap-1">
        {PULSE_VIEWS.map((v) => {
          const categoryQuery = new URLSearchParams();
          if (v !== "top") categoryQuery.set("view", v);
          if (data.nodeFilter) categoryQuery.set("node", data.nodeFilter.node);
          const href = categoryQuery.size ? `/news?${categoryQuery}` : "/news";
          const active = v === view;
          return <Link key={v} href={href} prefetch={false} aria-current={active ? "page" : undefined} className={tabItemClass(active, "default", "h-8 px-2.5 text-xs")}>{viewLabels[v]}</Link>;
        })}
      </nav>

      {data.nodeFilter && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-secondary">
          <Badge variant="accent">{locale === "es" ? "Filtro" : "Filter"}</Badge>
          {locale === "es" ? "Eventos relacionados con" : "Events related to"} <strong className="text-fg">{classificationLabel(locale, data.nodeFilter.label)}</strong>
          <Link href={view === "top" ? "/news" : `/news?view=${view}`} className="text-link hover:underline">
            {locale === "es" ? "Borrar" : "Clear"}
          </Link>
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          {displayEvents.length === 0 ? (
            <Panel title={viewLabels[view]}>
              <EmptyState title={messages.news.noEvents} />
            </Panel>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border-strong bg-surface">
              {displayEvents.map((event) => <li key={event.id}><PulseEventRow event={event} locale={locale} now={now} /></li>)}
            </ul>
          )}
        </div>
        <aside id="pulse-topics" className="flex min-w-0 scroll-mt-16 flex-col gap-2">
          <Panel className="border border-border-strong" title={locale === "es" ? "Temas destacados" : "Trending topics"} subtitle={messages.news.directMentions}>
            <ThemeList title={locale === "es" ? "Países" : "Countries"} items={data.themes.countries} locale={locale} limit={3} />
            <ThemeList title={locale === "es" ? "Materias primas" : "Commodities"} items={data.themes.commodities} locale={locale} limit={3} />
            <ThemeList title={locale === "es" ? "Factores macro y temáticos" : "Macro & thematic factors"} items={data.themes.factors} locale={locale} limit={3} />
            <details className="border-t border-border">
              <summary className="cursor-pointer px-2.5 py-2 text-xs font-semibold text-link">{locale === "es" ? "Todos los temas" : "All topics"}</summary>
              <ThemeList title={locale === "es" ? "Más países" : "More countries"} items={data.themes.countries.slice(3)} locale={locale} />
              <ThemeList title={locale === "es" ? "Más materias primas" : "More commodities"} items={data.themes.commodities.slice(3)} locale={locale} />
              <ThemeList title={locale === "es" ? "Más factores" : "More factors"} items={data.themes.factors.slice(3)} locale={locale} />
              <ThemeList title={locale === "es" ? "Sectores e industrias" : "Sectors & industries"} items={data.themes.groups} locale={locale} />
              <ThemeList title={locale === "es" ? "Empresas del S&P 500" : "S&P 500 companies"} items={data.themes.companies} locale={locale} />
            </details>
          </Panel>
          <DetailGroup label={messages.news.eventFamilies}>
            <ul className="px-2.5 py-1 text-xs">
              {data.byFamily.map((f) => (
                <li key={f.family} className="flex justify-between py-0.5 text-fg-secondary">
                  <span>{eventFamilyLabel(locale, f.family)}</span>
                  <span className="font-mono text-fg-muted">{f.events}</span>
                </li>
              ))}
            </ul>
          </DetailGroup>
          <DetailGroup label={locale === "es" ? "Estado de las fuentes" : "Source status"}>
            <Panel title={messages.news.sources} subtitle={messages.news.sourceStatus} actions={lastRun ? <Badge variant="neutral" title={`${locale === "es" ? "Última carga" : "Last ingestion"} ${formatDateTime(lastRun.startedAt, locale)} — ${syncStatusLabel(locale, lastRun.status)}`}>{syncStatusLabel(locale, lastRun.status)}</Badge> : undefined}>
              <ul className="divide-y divide-border/60 text-2xs">
                {data.sources.map((s) => {
                  const stale = s.lastSuccessAt && now.getTime() - Date.parse(s.lastSuccessAt) > SOURCE_LAG_MS;
                  return (
                  <li key={s.sourceId} className="flex items-center gap-2 px-2.5 py-1" title={`${s.label}\n${s.licenseTerms}${s.lastError ? `\nLast warning: ${s.lastError}` : ""}`}>
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", s.lastSuccessAt ? (s.lastError || stale ? "bg-warning" : "bg-positive") : "bg-negative")} aria-hidden />
                    <span className="min-w-0 flex-1 text-fg-secondary">{s.label}</span>
                    {stale && <span className="text-[10px] text-warning">{locale === "es" ? "Retraso" : "Delayed"}</span>}
                    <span className="shrink-0 font-mono text-[10px] text-fg-muted">{s.lastSuccessAt ? <TimeAgo iso={s.lastSuccessAt} now={now} /> : messages.common.never}</span>
                  </li>
                  );
                })}
              </ul>
              {lastRun && (
                <p className="border-t border-border px-2.5 py-1.5 text-[10px] text-fg-muted">
                  {locale === "es" ? "Última carga" : "Last run"}: {formatInteger(lastRun.recordsRead, locale)} {locale === "es" ? "artículos leídos" : "articles read"} · {formatInteger(lastRun.recordsWritten, locale)} {locale === "es" ? "nuevos" : "new"} · {String((lastRun.metrics.syndicated as number | undefined) ?? 0)} {locale === "es" ? "copias sindicadas agrupadas" : "syndicated copies merged"} ·{" "}
                  {String((lastRun.metrics.eventsCreated as number | undefined) ?? 0)} {locale === "es" ? "eventos creados" : "events created"} · {String((lastRun.metrics.eventsUpdated as number | undefined) ?? 0)} {locale === "es" ? "actualizados" : "updated"}
                </p>
              )}
            </Panel>
          </DetailGroup>
          <DetailGroup label={locale === "es" ? "Cómo leer Pulso global" : "How to read World Pulse"}><ClaimLegend /></DetailGroup>
        </aside>
      </div>
    </div>
  );
}
