import { WatchButton } from "@/components/watchlist/watch-button";
import { eventWatch } from "@/lib/watchlist";
import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { TimeAgo, ConfidenceMeter, ClaimKindBadge } from "@/components/news/primitives";
import { commodityCopy } from "@/i18n/commodities";
import { eventTypeLabel } from "@/i18n/domain";
import { EventLink } from "@/components/news/event-link";
import type { Locale } from "@/i18n/messages";
import type { EventCardVM } from "@/services/news";
export function NewsPreview({ events, locale, now, href }: { events: EventCardVM[]; locale: Locale; now: Date; href: string }) {
  const c = commodityCopy(locale);
  return <Panel title={c.newsTab} tone="news" actions={<Link className="text-xs font-semibold text-link" href={href}>{c.seeAll}</Link>}><ul className="divide-y divide-border">{events.map((e) => <li key={e.id} className="space-y-1.5 p-3"><div className="flex flex-wrap items-center gap-2 text-[10px] text-fg-muted"><Badge variant="outline">{eventTypeLabel(locale, e.type)}</Badge><TimeAgo iso={e.lastSeenAt} now={now} /><ClaimKindBadge kind={e.official ? "FACT" : "SOURCE_CLAIM"} /><span className="ml-auto"><ConfidenceMeter confidence={e.confidence} /></span></div><EventLink className="line-clamp-2 text-[13px] leading-snug font-bold text-link" eventId={e.id}>{e.headline?.status === "translated" && e.headline.language === locale ? e.headline.title : e.title}</EventLink><div className="flex justify-between gap-2 text-[10px] text-fg-muted"><span>{e.source ?? "—"} · {e.independentSources} {locale === "es" ? "fuentes" : "sources"}</span><div className="flex items-center gap-1"><EventLink eventId={e.id} className="shrink-0 text-link">{c.newsAnalysis}</EventLink><WatchButton target={eventWatch(e, e.headline?.language === locale ? e.headline.title : e.title)} compact /></div></div></li>)}</ul>{!events.length && <p className="p-3 text-xs text-fg-muted">{c.noNews}</p>}</Panel>;
}
