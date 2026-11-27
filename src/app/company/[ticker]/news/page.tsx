import { companyPath } from "@/lib/routes";
import { ReadingPanel } from "@/components/company/reading-panel";
import { getEarningsView } from "@/services/company-fundamentals";
import { filingIndexUrl } from "@/lib/sec-links";
import { formatDate } from "@/lib/format";
import { eventPath } from "@/lib/event-routes";
import { horizonLabel, mechanismLabel } from "@/i18n/domain";
import Link from "next/link";
import { EventList } from "@/components/news/event-card";
import { ClaimLegend } from "@/components/news/primitives";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { getCompanyNews } from "@/services/news";
import { loadCompanyHeader } from "../load";
import { getServerMessages } from "@/i18n/server";
import { localizeEventCards } from "@/translation/server";

/**
 * Noticias de la empresa en capas: la propia empresa → su industria → competidores → cadena de suministro
 * → macro. Cada evento aparece una sola vez, en la capa más cercana a la empresa.
 */
export default async function CompanyNewsPage({ params }: PageProps<"/company/[ticker]/news">) {
  const { locale, messages } = await getServerMessages();
  const { ticker } = await params;
  const header = await loadCompanyHeader(ticker);
  const now = new Date();
  const repos = getRepositories();
  const [news, earnings] = await Promise.all([getCompanyNews(repos, header.security.companyId, { now, days: 14 }), getEarningsView(repos, header.security)]);
  const localized = await localizeEventCards(news.sections.flatMap((section) => section.events), locale);
  const localizedById = new Map(localized.map((event) => [event.id, event]));
  const es = locale === "es";
  const direct = news.sections.find((section) => section.id === "company")?.events ?? [];
  const release = earnings?.latestRelease;
  const inWindow = release && Date.parse(release.filingDate) >= now.getTime() - 14 * 86_400_000;
  const entities = new Set([`company:${header.security.companyId}`, header.security.classification ? `industry:${header.security.classification.industry.code}` : "", header.security.classification ? `subIndustry:${header.security.classification.subIndustry.code}` : ""]);
  const relevant = localized.flatMap((event) => event.impacts.filter((impact) => entities.has(impact.target)).map((impact) => ({ event, impact }))).at(0);
  const sections = news.sections.filter((section) => section.id === "company" || section.events.length > 0);
  const sectionsEs: Record<string, [string, string]> = {
    company: ["Empresa", "Noticias que nombran a la empresa o proceden de sus informes."],
    industry: ["Industria", "Noticias sobre la industria o subindustria de la empresa."],
    competitors: ["Competidores", "Empresas de la misma subindustria."],
    supply_chain: ["Cadena de suministro", "Exposiciones documentadas a clientes, proveedores o países."],
    macro: ["Macro y materias primas", "Factores con una relación económica estimada con la industria."],
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ReadingPanel locale={locale} title={es ? "Qué pasó y cómo podría afectar" : "What happened and how it could matter"}
        context={es ? "Cobertura de la ficha · últimos 14 días" : "Company news coverage · last 14 days"}
        text={es ? `${direct.length} eventos con mención directa y ${news.total - direct.length} por relación. Los comunicados SEC se consultan también por separado.` : `${direct.length} direct events and ${news.total - direct.length} related events. SEC releases are also shown separately.`}
        check={relevant ? `${es ? "Hipótesis de MarketRadar" : "MarketRadar hypothesis"} · ${mechanismLabel(locale, relevant.impact.mechanism)} · ${horizonLabel(locale, relevant.impact.horizon)}. ${es ? "Abre el evento y revisa la evidencia antes de relacionarlo con ventas, costes o caja." : "Open the event and review the evidence before relating it to sales, costs or cash."}` : undefined}
        links={[...(inWindow && earnings ? [{ label: es ? `Comunicado de resultados · ${formatDate(release.filingDate, locale)}` : `Earnings release · ${formatDate(release.filingDate, locale)}`, href: filingIndexUrl(earnings.profile.cik, release.accessionNumber), external: true }] : []), ...(relevant ? [{ label: es ? "Ver la hipótesis y sus fuentes" : "View hypothesis and sources", href: eventPath(relevant.event.id, companyPath(header.security.ticker, "news")) }] : [])]} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="text-2xs text-fg-muted">

          <Link href={`/news?node=${encodeURIComponent(`company:${header.security.companyId}`)}`} className="text-link hover:underline">
            {locale === "es" ? "Abrir en Pulso global" : "Open in World Pulse"}
          </Link>
        </p>
        <ClaimLegend />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-2 lg:grid-cols-2">
        {sections.map((s) => (
          <Panel key={s.id} title={locale === "es" ? sectionsEs[s.id]?.[0] ?? s.title : s.title} subtitle={`${s.events.length}`} actions={s.id === "company" ? <Badge variant="neutral">{messages.common.direct}</Badge> : <Badge variant="inferred">{messages.common.related}</Badge>} className={s.id === "company" ? "lg:col-span-2" : undefined}>
            <p className="border-b border-border px-2.5 py-1 text-[10px] text-fg-muted">{es ? sectionsEs[s.id]?.[1] ?? s.description : s.description}</p>
            <EventList events={s.events.map((event) => localizedById.get(event.id) ?? event)} now={now} empty={s.id === "company" ? (locale === "es" ? "No hay eventos que mencionen esta empresa en los últimos 14 días." : "No events naming this company in the last 14 days.") : (locale === "es" ? "No hay eventos relacionados." : "No related events.")} />
          </Panel>
        ))}
      </div>
    </div>
  );
}
