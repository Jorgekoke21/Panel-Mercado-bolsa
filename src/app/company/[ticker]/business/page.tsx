import { ReadingPanel } from "@/components/company/reading-panel";
import { AGILENT_FY26 } from "@/intelligence/verified-company-releases";
import { formatDate, formatPercent } from "@/lib/format";
import { companyFilingsUrl } from "@/lib/sec-links";
import { BusinessHero, BusinessSection, BusinessSources, BusinessSummaryCard } from "@/components/business/business-profile";
import { BusinessNavigation, type BusinessAnchor } from "@/components/business/business-navigation";
import { EvidenceProvider } from "@/components/business/evidence-drawer";
import { CustomerMarkets, GeographicExposure, RiskGroups, BusinessTimeline, ValueChain } from "@/components/business/business-sections";
import { EconomicConnections, BusinessCurrentContext } from "@/components/business/business-context";
import { selectBusinessClaims } from "@/components/business/presentation";
import { SegmentRevenue } from "@/components/business/segment-revenue";
import { getRepositories } from "@/data/registry";
import { getCompanyBusiness, getBusinessDependencies } from "@/services/company-business";
import { getImpactsOn } from "@/services/news";
import { getServerMessages } from "@/i18n/server";
import { classificationLabel } from "@/i18n/classification";
import { localizeEntityContext } from "@/translation/server";
import type { NodeKey } from "@/knowledge/types";
import { loadCompanyHeader } from "../load";
import { Suspense } from "react";
import { Panel } from "@/components/ui/panel";
import type { EventCardVM, ImpactVM } from "@/services/news";
import type { Locale } from "@/i18n/messages";

async function LocalizedCurrentContext({ impacts, locale }: { impacts: { event: EventCardVM; impact: ImpactVM }[]; locale: Locale }) {
  const context = await localizeEntityContext({ events: [], impacts }, locale);
  return <BusinessCurrentContext impacts={context.impacts} locale={locale} />;
}

export default async function CompanyBusinessPage({ params }: PageProps<"/company/[ticker]/business">) {
  const { ticker } = await params;
  const [{ locale, messages }, header] = await Promise.all([getServerMessages(), loadCompanyHeader(ticker)]);
  const repos = getRepositories();
  const nodes: NodeKey[] = [`company:${header.security.companyId}`, ...(header.security.classification ? [`industry:${header.security.classification.industry.code}` as NodeKey, `subIndustry:${header.security.classification.subIndustry.code}` as NodeKey] : [])];
  const [state, connections, impacts] = await Promise.all([getCompanyBusiness(repos, header.security.companyId), getBusinessDependencies(repos, header.security), getImpactsOn(repos, nodes, { limit: 30 })]);
  const t = messages.business;
  const profile = state.profile;
  const es = locale === "es";
  const issuer = profile ? null : await repos.fundamentals.getIssuerProfile(header.security.companyId);
  const verifiedBusiness = Number(issuer?.cik) === Number(AGILENT_FY26.cik) ? AGILENT_FY26 : null;
  const has = (field: Parameters<typeof selectBusinessClaims>[1]) => selectBusinessClaims(profile, field).length > 0;
  const anchors: BusinessAnchor[] = [{ id: "business-dna", label: t.hero }];
  if (profile) {
    for (const field of ["activity", "products", "revenue"] as const) anchors.push({ id: `business-${field}`, label: t[field] });
    anchors.push({ id: "business-mix", label: t.mix });
    for (const field of ["customers", "drivers", "strengths", "dependencies", "risks", "geography", "competitors", "history"] as const) if (has(field)) anchors.push({ id: `business-${field}`, label: t[field] });
  }
  if (connections.length) anchors.push({ id: "business-connections", label: t.connections });
  anchors.push({ id: "business-current", label: t.current }, { id: "business-sources", label: t.sources });
  return <EvidenceProvider locale={locale}><div className="flex min-w-0 flex-col gap-4">
    {verifiedBusiness ? <div id="business-dna" className="scroll-mt-16">
      <ReadingPanel locale={locale} title={es ? "Cómo gana dinero Agilent" : "How Agilent earns revenue"}
        context={`FY2026 · ${es ? "cerrado el" : "ended"} ${formatDate(verifiedBusiness.end, locale)} · SEC EDGAR`}
        text={es ? "Agilent vende instrumentos y soluciones para laboratorios. CrossLab, que incluye servicios y consumibles, aportó alrededor del 41 % de los ingresos de este ejercicio." : "Agilent sells laboratory instruments and solutions. CrossLab, which includes services and consumables, contributed about 41% of fiscal-year sales."}
        metrics={verifiedBusiness.segments.map((segment) => ({ label: segment.name, value: formatPercent(segment.revenue / verifiedBusiness.annualRevenue, { digits: 1 }, locale), hint: segment.description[es ? 0 : 1] }))}
        check={es ? "Si los clientes posponen inversiones en equipos, compara la evolución de los servicios y consumibles frente a la de los instrumentos." : "If customers defer equipment investment, compare services and consumables with instrument sales."}
        links={[{ label: es ? "Ingresos por segmento" : "Segment revenue", href: verifiedBusiness.url, external: true }, { label: es ? "Modelo de negocio en el 10-K" : "Business model in the 10-K", href: verifiedBusiness.annualReport, external: true }]} />
    </div> : <BusinessHero state={state} name={header.security.companyName} ticker={header.security.ticker} classification={header.security.classification ? classificationLabel(locale, header.security.classification.subIndustry.name) : undefined} locale={locale} />}
    <BusinessNavigation items={anchors} locale={locale} />
    {!profile && !verifiedBusiness && issuer && <ReadingPanel locale={locale}
      title={es ? "Cómo entender de dónde salen los ingresos" : "How to trace where revenue comes from"}
      text={es ? "Abre el 10-K del emisor y busca la descripción del negocio y la nota de segmentos. Compara las ventas de cada segmento con su beneficio operativo para ver cuál pesa más y cuál aporta más margen." : "Open the issuer’s 10-K and look for the business description and segment note. Compare each segment’s sales and operating profit to see which is largest and which contributes more margin."}
      links={[{ label: es ? "Informes del emisor en EDGAR" : "Issuer filings on EDGAR", href: companyFilingsUrl(issuer.cik), external: true }]} />}
    {profile && <>
      <div className="grid items-stretch gap-3 md:grid-cols-3">{(["activity", "products", "revenue"] as const).map((field, i) => <BusinessSummaryCard key={field} field={field} profile={profile} locale={locale} number={i + 1} />)}</div>
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className={has("drivers") ? "min-w-0 space-y-4 lg:col-span-8" : "min-w-0 space-y-4 lg:col-span-12"}><SegmentRevenue profile={profile} locale={locale} />{has("segments") && <details className="rounded-card border border-border-strong bg-surface text-xs"><summary className="cursor-pointer px-4 py-3 font-bold text-link">{t.segments}</summary><BusinessSection field="segments" profile={profile} locale={locale} /></details>}</div>
        {has("drivers") && <div className="min-w-0 lg:col-span-4"><BusinessSection field="drivers" profile={profile} locale={locale} /></div>}
      </div>
      {(has("customers") || has("geography")) && <div className="grid items-start gap-4 lg:grid-cols-12">{has("customers") && <div className={has("geography") ? "min-w-0 lg:col-span-7" : "min-w-0 lg:col-span-12"}><CustomerMarkets profile={profile} locale={locale} /></div>}{has("geography") && <div className={has("customers") ? "min-w-0 lg:col-span-5" : "min-w-0 lg:col-span-12"}><GeographicExposure profile={profile} locale={locale} /></div>}</div>}
      {(has("strengths") || has("dependencies")) && <div className={`grid items-start gap-4 ${has("strengths") && has("dependencies") ? "md:grid-cols-2" : ""}`}>{(["strengths", "dependencies"] as const).map((field) => has(field) && <BusinessSection key={field} field={field} profile={profile} locale={locale} />)}</div>}
      <RiskGroups profile={profile} locale={locale} />
      <ValueChain profile={profile} locale={locale} />
      {(has("history") || has("competitors")) && <div className={`grid items-start gap-4 ${has("history") && has("competitors") ? "md:grid-cols-2" : ""}`}>{has("competitors") && <BusinessSection field="competitors" profile={profile} locale={locale} />}<BusinessTimeline profile={profile} locale={locale} /></div>}
    </>}
    <EconomicConnections connections={connections} locale={locale} />
    <Suspense fallback={<Panel title={t.current}><p className="p-4 text-sm text-fg-muted" role="status">{messages.common.loading}</p></Panel>}><LocalizedCurrentContext impacts={impacts} locale={locale} /></Suspense>
    {verifiedBusiness ? <div id="business-sources" className="scroll-mt-16"><ReadingPanel locale={locale} title={t.sources} text={es ? "Las cifras de segmentos proceden del comunicado FY2026. Las descripciones del negocio se apoyan en el 10-K." : "Segment figures come from the FY2026 release. Business descriptions are based on the 10-K."} links={[{ label: "8-K · Exhibit 99.1", href: verifiedBusiness.url, external: true }, { label: "10-K · FY2025", href: verifiedBusiness.annualReport, external: true }]} /></div> : <BusinessSources state={state} locale={locale} />}
  </div></EvidenceProvider>;
}
