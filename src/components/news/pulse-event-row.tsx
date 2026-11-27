import { WatchButton } from "@/components/watchlist/watch-button";
import { eventWatch } from "@/lib/watchlist";
import { Badge } from "@/components/ui/badge";
import { eventTypeLabel } from "@/i18n/domain";
import type { Locale } from "@/i18n/messages";
import { EventLink } from "@/components/news/event-link";
import type { EventCardVM } from "@/services/news";
import { TimeAgo } from "./primitives";

export function PulseEventRow({ event, locale, now }: { event: EventCardVM; locale: Locale; now: Date }) {
  const es = locale === "es";
  const title = event.headline?.language === locale ? event.headline.title : event.title;
  const sources = event.independentSources;
  const updated = event.firstSeenAt !== event.lastSeenAt;
  return (
    <article className="relative min-w-0 px-3 py-3 hover:bg-surface-hover sm:px-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words text-sm leading-snug font-bold text-fg sm:text-[15px]">
          <EventLink eventId={event.id} prefetch={false} className="block rounded-ctl hover:text-link focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-link after:absolute after:inset-0 after:content-['']">{title}</EventLink>
        </h2>
        <WatchButton target={eventWatch(event, title)} compact />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-muted">
        <span className="font-medium text-fg-secondary">{eventTypeLabel(locale, event.type)}</span>
        <span>{updated ? (es ? "Actualizado" : "Updated") : (es ? "Registrado" : "Recorded")} <TimeAgo iso={event.lastSeenAt} now={now} /></span>
        {sources > 0 && <span>{sources} {es ? (sources === 1 ? "fuente" : "fuentes") : (sources === 1 ? "source" : "sources")}</span>}
        {event.reviewRequired ? <Badge variant="warning">{es ? "En revisión" : "Under review"}</Badge>
          : event.official && <Badge variant="official">{es ? "Oficial" : "Official"}</Badge>}
        {event.contradictory && <Badge variant="warning">{es ? "Fuentes en desacuerdo" : "Sources disagree"}</Badge>}
        {event.unconfirmed && <Badge variant="warning">{es ? "Sin confirmar" : "Unconfirmed"}</Badge>}
      </div>
    </article>
  );
}
