import { WatchButton } from "@/components/watchlist/watch-button";
import Link from "next/link";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { EventCard } from "@/components/news/event-card";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { classificationLabel } from "@/i18n/classification";
import { getServerMessages } from "@/i18n/server";
import { getWorldPulse } from "@/services/news";
import { localizeEventCards } from "@/translation/server";

export default async function WorldPage() {
  const now = new Date();
  const [{ locale }, pulse] = await Promise.all([getServerMessages(), getWorldPulse(getRepositories(), { view: "geopolitics", now, eventLimit: 6 })]);
  const es = locale === "es";
  const events = await localizeEventCards(pulse.events, locale);
  const topics = [
    { label: es ? "Países y regiones" : "Countries and regions", items: pulse.themes.countries },
    { label: es ? "Factores macroeconómicos" : "Macro factors", items: pulse.themes.factors },
    { label: es ? "Materias primas" : "Commodities", items: pulse.themes.commodities },
  ];
  return (
    <EntityPage>
      <EntityHeader locale={locale} title={es ? "Mundo" : "World"} actions={<WatchButton target={{ kind: "view", href: "/world", title: es ? "Mundo" : "World" }} />} meta={es ? "Menciones directas en la selección de Pulso global · 7 días" : "Direct mentions in the World Pulse selection · 7 days"} />
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {topics.map(({ label, items }) => (
          <Panel key={label} title={label}>
            {items.length ? <ul className="divide-y divide-border">{items.map((item) => (
              <li key={item.node}><Link href={"/news?node=" + encodeURIComponent(item.node)} className="flex items-baseline justify-between gap-2 px-3 py-2 text-sm hover:bg-surface-hover">
                <span>{classificationLabel(locale, item.label)}</span><span className="num text-fg-muted">{item.events}</span>
              </Link></li>
            ))}</ul> : <EmptyState compact title={es ? "Sin menciones en la selección" : "No mentions in this selection"} />}
          </Panel>
        ))}
      </div>
      <Panel title={es ? "Eventos geopolíticos destacados" : "Key geopolitical events"} actions={<Link href="/news?view=geopolitics" className="text-xs font-semibold text-link hover:underline">{es ? "Ver en Pulso global" : "View in World Pulse"} →</Link>}>
        {events.length ? <div className="grid gap-2 p-2 lg:grid-cols-2">{events.map((event) => <EventCard key={event.id} event={event} now={now} compact />)}</div> : <EmptyState compact title={es ? "Sin eventos recientes" : "No recent events"} />}
      </Panel>
    </EntityPage>
  );
}
