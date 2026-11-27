import { WatchButton } from "@/components/watchlist/watch-button";
import { eventOrigin } from "@/lib/event-routes";
import { eventWatch } from "@/lib/watchlist";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { EntityPage } from "@/components/entity/entity-page";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { PulseEventRow } from "@/components/news/pulse-event-row";
import { ChannelTag, ClaimKindBadge, DirectionMark, EntityChip, StatusBadge, TimeAgo } from "@/components/news/primitives";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getRepositories } from "@/data/registry";
import { CONFIDENCE_WEIGHTS } from "@/news/confidence";
import { formatDate, formatDateTime } from "@/lib/format";
import { getEventDetail, type AffectedGroup, type EventDetailData } from "@/services/news";
import { getServerMessages } from "@/i18n/server";
import { eventFamilyLabel, eventTypeLabel, eventTypeText, horizonLabel, mechanismLabel } from "@/i18n/domain";
import type { Locale } from "@/i18n/messages";
import { classificationLabel } from "@/i18n/classification";
import { localizeEventCards, localizeSourceTitles } from "@/translation/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getServerMessages()).messages.news.event };
}

const COMPONENT_LABELS: Record<keyof typeof CONFIDENCE_WEIGHTS, string> = {
  sourceQuality: "Source quality",
  corroboration: "Independent corroboration",
  entityMatch: "Entity match",
  recency: "Recency",
  classification: "Classification certainty",
  agreement: "Agreement between sources",
  eventCertainty: "Event certainty (official vs 'sources say')",
};

const IMPACT_PREVIEW_COUNT = 4;
const SOURCE_PREVIEW_COUNT = 3;

function ImpactRow({ entry, locale }: { entry: AffectedGroup; locale: Locale }) {
  const { impact, companies, groupReturn } = entry;
  const es = locale === "es";
  const label = classificationLabel(locale, impact.label);
  const path = impact.path.map((part) => classificationLabel(locale, part)).join(" → ");
  const marketCompanies = companies.filter((company) => company.r1d !== null);
  return (
    <li className="min-w-0 px-3 py-2.5 sm:px-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        {impact.href ? <Link href={impact.href} className="break-words text-sm font-bold text-link hover:underline">{label}</Link> : <span className="break-words text-sm font-bold">{label}</span>}
        <DirectionMark direction={impact.direction} label={impact.directionLabel} />
      </div>
      <details className="mt-0.5 text-xs text-fg-muted">
        <summary className="w-fit cursor-pointer rounded-ctl py-1 hover:text-link focus-visible:outline-2 focus-visible:outline-link">
          {horizonLabel(locale, impact.horizon)} · {es ? "Confianza del impacto" : "Impact confidence"} {Math.round(impact.confidence * 100)}/100
        </summary>
        <div className="mt-1 space-y-2 border-l border-border pl-3">
          <div className="flex flex-wrap items-center gap-2">
            <ChannelTag channel={impact.channel} />
            <span>{mechanismLabel(locale, impact.mechanism)}</span>
            <span>{es ? "Intensidad" : "Strength"} {impact.strength}/3</span>
          </div>
          {path && path !== label && <p>{path}</p>}
          {(marketCompanies.length > 0 || groupReturn) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{es ? "Último cierre disponible" : "Latest available close"}</span>
              {groupReturn && <span>{es ? "Grupo sintético" : "Synthetic group"} 1D <PerformanceBadge value={groupReturn.r1d} /> · 1W <PerformanceBadge value={groupReturn.r1w} /></span>}
              {marketCompanies.map((company) => (
                <span key={company.label} className="inline-flex items-center gap-1" title={company.name}>
                  {company.href ? <Link href={company.href} className="font-mono text-link hover:underline">{company.label}</Link> : company.label}
                  <PerformanceBadge value={company.r1d} label={es ? "1 día" : "1 day"} />
                </span>
              ))}
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

function SourceRow({ source, locale }: { source: EventDetailData["sources"][number] & { displayTitle?: string }; locale: Locale }) {
  const es = locale === "es";
  return (
    <li className="min-w-0 px-3 py-2.5">
      <div className="flex min-w-0 items-start justify-between gap-1">
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="min-w-0 break-words text-sm leading-snug font-semibold text-link hover:underline">
          {source.displayTitle ?? source.title} <span aria-hidden>↗</span>
        </a>
        <WatchButton target={{ kind: "article", href: source.url, title: source.title, detail: source.publisher }} compact />
      </div>
      <p className="mt-1 break-words text-xs text-fg-muted">{source.publisher} · <time dateTime={source.publishedAt}>{formatDateTime(source.publishedAt, locale)}</time></p>
      {source.displayTitle && source.displayTitle !== source.title && <details className="mt-1 text-xs text-fg-muted"><summary className="cursor-pointer">{es ? "Ver titular original" : "View original headline"}</summary><p className="mt-1" lang={source.language ?? undefined}>{source.title}</p></details>}
      <details className="mt-1 text-xs text-fg-muted">
        <summary className="w-fit cursor-pointer hover:text-link">{es ? "Detalles de la fuente" : "Source details"}</summary>
        <p className="mt-1">
          <span title={source.tierLabel}>{es ? "Nivel" : "Tier"} {source.tier}</span>
          {source.language && <> · {source.language.toUpperCase()}</>}
          {source.syndicationCount > 0 && <> · {source.syndicationCount} {es ? "copias sindicadas" : "syndicated copies"}</>}
          {source.unconfirmed && <> · {es ? "Fuentes sin identificar" : "Unnamed sources"}</>}
          {source.polarity !== 0 && <> · {source.polarity > 0 ? (es ? "Tono positivo" : "Positive tone") : (es ? "Tono negativo" : "Negative tone")}</>}
        </p>
        {source.snippet && <p className="mt-1">{source.snippet}</p>}
      </details>
    </li>
  );
}

export default async function EventPage({ params, searchParams }: PageProps<"/news/event/[id]">) {
  const { locale, messages } = await getServerMessages();
  const { id } = await params;
  const origin = eventOrigin((await searchParams).from, locale);
  const now = new Date();
  const data = await getEventDetail(getRepositories(), id, now);
  if (!data) notFound();
  const sourceTitles = await localizeSourceTitles(data.sources, id, locale);
  data.sources = data.sources.map((source, index) => ({ ...source, displayTitle: sourceTitles[index]?.headline.title }));
  const [card, ...related] = await localizeEventCards([data.card, ...data.related], locale);
  if (!card) notFound();
  const componentLabels = locale === "es" ? {
    sourceQuality: "Calidad de fuente", corroboration: "Corroboración independiente", entityMatch: "Coincidencia de entidad", recency: "Recencia", classification: "Certeza de clasificación", agreement: "Acuerdo entre fuentes", eventCertainty: "Certeza del evento (oficial vs. fuentes)",
  } : COMPONENT_LABELS;

  const es = locale === "es";
  const confidenceLabel = es ? ({ High: "Alta", Medium: "Media", Low: "Baja" } as const)[card.confidenceLabel] : card.confidenceLabel;
  const headline = card.headline?.language === locale ? card.headline.title : card.title;
  const remainingImpacts = data.impacts.slice(IMPACT_PREVIEW_COUNT);
  const remainingSources = data.sources.slice(SOURCE_PREVIEW_COUNT);
  const originalOutsideSources = card.originalUrl && !data.sources.some((source) => source.url === card.originalUrl) ? card.originalUrl : null;

  return (
    <EntityPage>
      <header className="flex min-w-0 flex-col gap-2 border-b border-border-strong pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label={locale === "es" ? "Volver al origen" : "Return to origin"} className="flex flex-wrap items-center gap-3 text-xs font-semibold text-link">
            <Link href={origin?.href ?? "/news"} className="hover:underline">← {origin?.label ?? messages.news.worldPulse}</Link>
            {origin && !origin.href.startsWith("/news") && <Link href="/news" className="hover:underline">{messages.news.worldPulse}</Link>}
          </nav>
          <WatchButton target={eventWatch(card, headline)} markSeen />
        </div>
        <h1 className="max-w-5xl break-words font-display text-[24px] leading-tight font-extrabold tracking-tight text-fg sm:text-[30px]">{headline}</h1>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-muted">
          <span title={[eventFamilyLabel(locale, card.family), ...card.secondaryLabels.map((label) => eventTypeText(locale, label))].join(" · ")} className="font-semibold text-fg-secondary">{eventTypeLabel(locale, card.type)}</span>
          {card.reviewRequired ? <Badge variant="warning">{es ? "Agrupación pendiente de revisión" : "Grouping under review"}</Badge> : <ClaimKindBadge kind={card.official ? "FACT" : "SOURCE_CLAIM"} />}
          {card.status === "developing" && <StatusBadge status={card.status} />}
          {card.unconfirmed && <Badge variant="warning">{messages.news.unconfirmed}</Badge>}
          {card.contradictory && <Badge variant="warning">{messages.news.sourcesDisagree}</Badge>}
          <span>{es ? "Primer registro" : "First recorded"} <time dateTime={card.firstSeenAt}>{formatDateTime(card.firstSeenAt, locale)}</time></span>
          {card.lastSeenAt !== card.firstSeenAt && <span>{es ? "Última cobertura" : "Last coverage"} <TimeAgo iso={card.lastSeenAt} now={now} /></span>}
        </div>
      </header>

      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel className="border border-border-strong" id="event-impacts" title={es ? "Impactos potenciales" : "Potential impacts"} subtitle={data.impacts.length || undefined} actions={data.impacts.length > 0 ? <ClaimKindBadge kind="INFERENCE" /> : undefined}>
          {data.impacts.length > 0 ? (
            <>
              <p className="border-b border-border px-3 py-2 text-xs text-fg-muted sm:px-4">{es ? "Hipótesis de MarketRadar a partir del evento y de las relaciones entre entidades." : "MarketRadar hypotheses based on the event and relationships between entities."}</p>
              <ul className="divide-y divide-border">{data.impacts.slice(0, IMPACT_PREVIEW_COUNT).map((entry) => <ImpactRow key={`${entry.impact.target}-${entry.impact.channel}`} entry={entry} locale={locale} />)}</ul>
              {remainingImpacts.length > 0 && (
                <details className="border-t border-border">
                  <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-link sm:px-4">{es ? `Ver ${remainingImpacts.length} impactos más` : `View ${remainingImpacts.length} more impacts`}</summary>
                  <ul className="divide-y divide-border border-t border-border">{remainingImpacts.map((entry) => <ImpactRow key={`${entry.impact.target}-${entry.impact.channel}`} entry={entry} locale={locale} />)}</ul>
                </details>
              )}
            </>
          ) : <p className="px-3 py-3 text-xs text-fg-muted sm:px-4">{es ? "MarketRadar todavía no ha identificado impactos para este evento." : "MarketRadar has not identified any impacts for this event yet."}</p>}
        </Panel>

        <aside aria-label={es ? "Fuentes originales" : "Original sources"} className="min-w-0">
          <Panel className="border border-border-strong" title={es ? "Fuentes originales" : "Original sources"} subtitle={data.sources.length || undefined}>
            {data.sources.length > 0 && <ul className="divide-y divide-border">{data.sources.slice(0, SOURCE_PREVIEW_COUNT).map((source) => <SourceRow key={source.articleId} source={source} locale={locale} />)}</ul>}
            {remainingSources.length > 0 && (
              <details className="border-t border-border">
                <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-link">{es ? `Ver ${remainingSources.length} fuentes más` : `View ${remainingSources.length} more sources`}</summary>
                <ul className="divide-y divide-border border-t border-border">{remainingSources.map((source) => <SourceRow key={source.articleId} source={source} locale={locale} />)}</ul>
              </details>
            )}
            {originalOutsideSources && <a href={originalOutsideSources} target="_blank" rel="noopener noreferrer" className="block px-3 py-2.5 text-sm font-semibold text-link hover:underline">{card.official ? (es ? "Documento oficial" : "Official document") : (es ? "Abrir publicación original" : "Open original publication")} ↗</a>}
            {!data.sources.length && !originalOutsideSources && <p className="p-3 text-xs text-fg-muted">{es ? "Sin enlaces de origen disponibles." : "No original links available."}</p>}
          </Panel>
        </aside>
      </div>
      <div className="grid min-w-0 items-start gap-2 lg:grid-cols-2">
        <DetailGroup label={locale === "es" ? "Entidades y relaciones" : "Entities and relationships"}>
            <div className="flex flex-col gap-2 px-2.5 py-2">
              <div>
                <h3 className="pb-1 text-[10px] font-semibold tracking-wide text-fg-muted uppercase">{locale === "es" ? "Menciones directas" : "Direct mentions"}</h3>
                <ul className="flex flex-col gap-1">
                  {data.links.direct.map((l) => (
                    <li key={l.node} className="flex flex-wrap items-start gap-1.5 text-2xs">
                      <EntityChip chip={l} />
                      <span className="text-[10px] text-fg-muted">
                        {l.method} · {Math.round(l.confidence * 100)} · {l.evidence}
                      </span>
                    </li>
                  ))}
                  {data.links.direct.length === 0 && <li className="text-xs text-fg-muted">{es ? "Ninguna" : "None"}</li>}
                </ul>
              </div>
              <div>
                <h3 className="pb-1 text-[10px] font-semibold tracking-wide text-inferred uppercase">{locale === "es" ? "Relaciones inferidas" : "Inferred relationships"}</h3>
                <ul className="flex flex-col gap-1">
                  {data.links.inferred.map((l) => (
                    <li key={l.node} className="flex flex-wrap items-start gap-1.5 text-2xs">
                      <EntityChip chip={l} />
                      <span className="text-[10px] text-fg-muted">{l.evidence}</span>
                    </li>
                  ))}
                  {data.links.inferred.length === 0 && <li className="text-[10px] text-fg-muted">{locale === "es" ? "Ninguna" : "None"}</li>}
                </ul>
              </div>
            </div>
        </DetailGroup>

        {!card.reviewRequired && <DetailGroup label={es ? "Cómo se calcula la confianza" : "How confidence is calculated"}>
          <p className="px-2.5 pt-2 text-sm font-semibold">{Math.round(card.confidence.score * 100)}/100 · {confidenceLabel}</p>
            <ul className="flex flex-col gap-1 px-2.5 py-2 text-2xs">
              {(Object.keys(CONFIDENCE_WEIGHTS) as (keyof typeof CONFIDENCE_WEIGHTS)[]).map((k) => {
                const v = (card.confidence[k] as number | undefined) ?? 0;
                return (
                  <li key={k} className="flex items-center gap-2">
                    <span className="min-w-0 basis-1/2 text-fg-secondary">{componentLabels[k]}</span>
                    <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-surface-hover">
                      <span className="absolute inset-y-0 left-0 bg-fg-muted" style={{ width: `${Math.max(0, Math.min(100, Math.round(v * 100)))}%` }} />
                    </span>
                    <span className="w-14 shrink-0 text-right font-mono text-[10px] text-fg-muted">
                      {Math.round(v * 100)} × {CONFIDENCE_WEIGHTS[k]}
                    </span>
                  </li>
                );
              })}
            </ul>
            <ul className="border-t border-border px-2.5 py-1.5 text-[10px] text-fg-muted">
              {card.confidence.notes.map((n) => (
                <li key={n}>· {n}</li>
              ))}
            </ul>
            <p className="border-t border-border px-2.5 py-1.5 text-[10px] text-fg-muted">
              {locale === "es" ? "Suma ponderada de componentes explicables. Mide la confianza en el evento y sus entidades, no la probabilidad de un movimiento de precio." : "Weighted sum of explainable components. It measures trust in the event and its entities — not the probability of any price move."}
            </p>
        </DetailGroup>}
      </div>
      {card.reactions.length > 0 && (
      <Panel className="border border-border-strong" title={locale === "es" ? "Último cierre de los valores relacionados" : "Latest close for related securities"} actions={<Badge variant="positive">{messages.common.realData}</Badge>}>
          <Table caption={locale === "es" ? "Último cierre disponible" : "Latest available close"}>
            <THead>
              <tr>
                <Th>{locale === "es" ? "Entidad" : "Entity"}</Th>
                <Th>{es ? "Cierre" : "Session"}</Th>
                <Th numeric>1D</Th>
                <Th numeric>1W</Th>
                <Th numeric>{locale === "es" ? "Vol. rel." : "Rel. vol"}</Th>
              </tr>
            </THead>
            <tbody>
              {card.reactions.map((r) => (
                <Tr key={r.node}>
                  <Td>{r.href ? <Link href={r.href} className="text-fg-secondary hover:text-link">{r.label}</Link> : r.label}</Td>
                  <Td className="whitespace-nowrap text-fg-muted">{formatDate(r.asOf, locale)}</Td>
                  <Td numeric>
                    <PerformanceBadge value={r.r1d} />
                  </Td>
                  <Td numeric>
                    <PerformanceBadge value={r.r1w} />
                  </Td>
                  <Td numeric className="text-fg-muted">{r.relativeVolume !== null ? `${r.relativeVolume.toFixed(1)}x` : "—"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <p className="border-t border-border px-2.5 py-1.5 text-[10px] text-fg-muted">{locale === "es" ? "Última sesión (EOD). Los grupos son índices sintéticos de MarketRadar ponderados por capitalización. La covariación no demuestra que el evento causara el movimiento." : "Last session (EOD). Groups are MarketRadar synthetic cap-weighted indices. Co-movement is not proof that the event caused the move."}</p>
        </Panel>
      )}

      {related.length > 0 && (
        <Panel className="border border-border-strong" title={es ? "Noticias relacionadas" : "Related news"}>
          <ul className="divide-y divide-border">
            {related.map((event) => <li key={event.id}><PulseEventRow event={event} locale={locale} now={now} /></li>)}
          </ul>
        </Panel>
      )}
    </EntityPage>
  );
}
