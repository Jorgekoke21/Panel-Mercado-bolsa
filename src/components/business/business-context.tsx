import Link from "next/link";
import { Network, ArrowUpRight } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { getMessages, type Locale } from "@/i18n/messages";
import { classificationLabel } from "@/i18n/classification";
import { eventTypeLabel, horizonLabel, mechanismLabel } from "@/i18n/domain";
import { EventLink } from "@/components/news/event-link";
import { DirectionMark, TimeAgo } from "@/components/news/primitives";
import type { getBusinessDependencies } from "@/services/company-business";
import type { EventCardVM, ImpactVM } from "@/services/news";
import { groupBusinessRows } from "./presentation";

export function EconomicConnections({ connections, locale }: { connections: Awaited<ReturnType<typeof getBusinessDependencies>>; locale: Locale }) {
  const t = getMessages(locale).business;
  if (!connections.length) return null;
  const card = (connection: typeof connections[number]) => {
    const label = classificationLabel(locale, connection.label);
    return <article key={connection.id} className="min-w-0 rounded-card border border-border-strong p-3"><div className="flex items-center gap-2"><Network size={18} className="shrink-0 text-inferred" aria-hidden="true" /><h3 className="text-sm font-bold">{connection.href ? <Link href={connection.href} className="hover:text-link">{label}</Link> : label}</h3></div>{locale === "es" && label === connection.label && <p className="mt-1 text-[10px] text-fg-muted">{t.original}</p>}<p className="mt-2 text-xs leading-relaxed text-inferred">{connection.industry ? t.sectorial : t.individual}</p><details className="mt-3 text-xs"><summary className="cursor-pointer font-semibold text-link">{t.mechanism} ↗</summary><p className="mt-3 leading-relaxed" lang="en">{connection.rationale}</p>{locale === "es" && <p className="mt-1 text-fg-muted">{t.untranslated}</p>}<dl className="mt-2 space-y-1"><div>{t.source}: {connection.origin}</div><div>{connection.reviewedAt}</div><div>{connection.evidence.kind}</div>{connection.evidence.ref && <div className="break-words">{connection.evidence.ref}</div>}</dl>{connection.evidence.url && /^https:\/\//.test(connection.evidence.url) && <a href={connection.evidence.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-link hover:underline">{t.source} ↗</a>}</details></article>;
  };
  return <Panel id="business-connections" title={<span className="font-display text-base">{t.connections} · MarketRadar</span>} actions={<Badge variant="inferred">{t.inference}</Badge>}><p className="px-4 pt-3 text-xs font-semibold text-inferred">{t.potential}</p><div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">{connections.slice(0, 4).map(card)}</div>{connections.length > 4 && <details className="border-t border-border p-4 text-xs"><summary className="cursor-pointer font-bold text-link">{t.allConnections} ({connections.length})</summary><div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{connections.slice(4).map(card)}</div></details>}</Panel>;
}

export function BusinessCurrentContext({ impacts, locale }: { impacts: { event: EventCardVM; impact: ImpactVM }[]; locale: Locale }) {
  const t = getMessages(locale).business;
  const messages = getMessages(locale);
  const grouped = [...groupBusinessRows(impacts, (row) => row.event.id).values()].map((rows) => ({ ...rows[0]!, relations: rows }));
  const card = ({ event, impact, relations }: typeof grouped[number]) => {
    const title = event.headline?.language === locale ? event.headline.title : event.title;
    const translated = event.headline?.language === locale;
    return <article key={event.id} className="flex min-w-0 flex-col rounded-card border border-border-strong p-4"><div className="flex flex-wrap items-center justify-between gap-2"><Badge variant="news">{eventTypeLabel(locale, event.type)}</Badge><TimeAgo iso={event.lastSeenAt} /></div><h3 className="mt-3 flex-1 font-display text-base leading-snug font-bold"><EventLink eventId={event.id} className="hover:text-link">{title}</EventLink></h3>{!translated && event.originalLanguage !== locale && <p className="mt-1 text-[10px] text-fg-muted">{messages.news.originalLanguage}: {event.originalLanguage?.toUpperCase() ?? "?"}</p>}<div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><DirectionMark direction={impact.direction} label={impact.directionLabel} /><span>{horizonLabel(locale, impact.horizon)}</span><span>{messages.intelligence.confidence} {Math.round(impact.confidence * 100)}%</span></div><p className="mt-2 text-xs leading-relaxed text-fg-muted">{classificationLabel(locale, impact.label)} · {mechanismLabel(locale, impact.mechanism)}</p>{locale === "es" && mechanismLabel(locale, impact.mechanism) === impact.mechanism && <span className="text-[10px] text-fg-muted">{t.original}</span>}{relations.length > 1 && <details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold text-link">{t.relationship} (+{relations.length - 1})</summary><ul className="mt-2 space-y-2">{relations.slice(1).map(({ impact: other }, i) => <li key={`${other.target}:${other.channel}:${i}`}><DirectionMark direction={other.direction} label={other.directionLabel} /><p>{classificationLabel(locale, other.label)} · {mechanismLabel(locale, other.mechanism)} · {horizonLabel(locale, other.horizon)} · {messages.intelligence.confidence} {Math.round(other.confidence * 100)}%</p>{locale === "es" && mechanismLabel(locale, other.mechanism) === other.mechanism && <span className="text-[10px] text-fg-muted">{t.original}</span>}</li>)}</ul></details>}<EventLink eventId={event.id} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">{t.analyse}<ArrowUpRight size={14} /></EventLink></article>;
  };
  return <Panel id="business-current" tone="news" title={<span className="font-display text-base">{t.current}</span>} actions={<Badge variant="inferred">{messages.common.inferred}</Badge>}><div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">{grouped.length ? grouped.slice(0, 4).map(card) : <p className="text-sm text-fg-muted">{t.noEvents}</p>}</div>{grouped.length > 4 && <details className="border-t border-border p-4 text-xs"><summary className="cursor-pointer font-bold text-link">{t.allEvents} ({grouped.length})</summary><div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">{grouped.slice(4).map(card)}</div></details>}<p className="border-t border-border px-4 py-3 text-xs text-inferred">{t.potential}</p></Panel>;
}
