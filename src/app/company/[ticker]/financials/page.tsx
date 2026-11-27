import { FinancialReading } from "@/components/company/financial-reading";
import { ScenarioCalculator } from "@/components/company/scenario-calculator";
import { statementPoint } from "@/intelligence/company-reading";
import Link from "next/link";
import { SecSourceBadge, SecSourceNote } from "@/components/market/sec-source-note";
import { StatementTable } from "@/components/market/statement-table";
import { EmptyState } from "@/components/states/empty-state";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { companyPath } from "@/lib/routes";
import { getFinancialsView } from "@/services/company-fundamentals";
import { loadCompanyHeader } from "../load";
import { getServerMessages } from "@/i18n/server";
import { financialTerm } from "@/i18n/domain";
import { formatDate } from "@/lib/format";
import { filingIndexUrl } from "@/lib/sec-links";
import { segmentGroupClass, segmentItemClass } from "@/components/ui/styles";

const VIEWS = [
  { id: "annual", label: "Annual" },
  { id: "quarterly", label: "Quarterly" },
] as const;

export default async function CompanyFinancialsPage({ params, searchParams }: PageProps<"/company/[ticker]/financials">) {
  const { locale, messages } = await getServerMessages();
  const { ticker } = await params;
  const query = await searchParams;
  const view = query.view === "quarterly" ? "quarterly" : "annual";
  const header = await loadCompanyHeader(ticker);
  const data = await getFinancialsView(getRepositories(), header.security, view);

  if (!data) {
    return (
      <Panel title={messages.company.financials}>
        <EmptyState
          title={messages.company.noFinancialStatements}
          description={locale === "es" ? "Los datos fundamentales proceden de informes XBRL de SEC EDGAR (oficiales y gratuitos). Sincroniza la SEC para este emisor para cargar esta pestaña." : "Fundamentals come from SEC EDGAR XBRL filings (free, official). Run the SEC sync for this issuer to populate this tab."}
        />
      </Panel>
    );
  }

  const basePath = companyPath(header.security.ticker, "financials");
  const notAvailable = data.coverage.filter((c) => c.status !== "available");

  const revenue = statementPoint(data, "revenue");
  const operatingMargin = statementPoint(data, "operating_margin");
  return (
    <div className="flex flex-col gap-2">
      <FinancialReading data={data} locale={locale} currency={header.security.currency} />
      {data.profile.industryTemplate === "general" && revenue != null && operatingMargin != null && <ScenarioCalculator key={view} locale={locale} currency={header.security.currency} mode="margin" base={{ first: revenue, second: operatingMargin }} baselineLabel={data.columns[0]?.label ?? "SEC EDGAR"} />}
      <Panel
        title={locale === "es" ? "Estados financieros" : "Financial statements"}
        subtitle={`${data.view === "annual" ? messages.company.annual : messages.company.quarterly} · ${header.security.currency}`}
        actions={
          <>
            <nav aria-label={locale === "es" ? "Tipo de periodo" : "Period type"} className={segmentGroupClass}>
              {VIEWS.map((v) => (
                <Link
                  key={v.id}
                  href={`${basePath}?view=${v.id}`}
                  scroll={false}
                  aria-current={v.id === data.view ? "true" : undefined}
                  className={segmentItemClass(v.id === data.view)}
                >
                  {locale === "es" ? (v.id === "annual" ? "Anual" : "Trimestral") : v.label}
                </Link>
              ))}
            </nav>
            <SecSourceBadge profile={data.profile} locale={locale} />
          </>
        }
      >
        {data.columns[0] && <p className="border-b border-border px-3 py-2 text-xs text-fg-secondary">
          {locale === "es" ? "Último periodo incluido" : "Latest period included"} · <strong>{formatDate(data.columns[0].end, locale)}</strong>
          {data.latestFiling && <> · <a href={filingIndexUrl(data.profile.cik, data.latestFiling.accessionNumber)} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{data.latestFiling.form} · {locale === "es" ? "presentado" : "filed"} {formatDate(data.latestFiling.filingDate, locale)}</a></>}
          <span className="block text-fg-muted">{locale === "es" ? "Estados de formularios 10-Q y 10-K. Los anuncios 8-K se consultan en Resultados." : "Statements use 10-Q and 10-K filings. See Earnings for 8-K announcements."} <Link href={companyPath(header.security.ticker, "earnings")} className="text-link hover:underline">{messages.company.earnings} ↗</Link></span>
        </p>}
        {data.columns.length === 0 ? (
          <EmptyState compact title={messages.company.periodsUnavailable} />
        ) : (
          <div className="flex flex-col">
            {data.sections.map((section) => (
              <div key={section.title} className="border-b border-border last:border-b-0">
                <StatementTable title={financialTerm(locale, section.title)} columns={data.columns} rows={section.rows} locale={locale} />
              </div>
            ))}
          </div>
        )}
        <SecSourceNote profile={data.profile} locale={locale} />
      </Panel>

      {notAvailable.length > 0 && (
        <DetailGroup label={messages.company.itemsUnavailable + " · " + notAvailable.length}>
          <dl className="px-2.5 py-1">
            {notAvailable.map((c) => (
              <div key={c.lineItem} className="flex gap-3 border-b border-border/60 py-1 text-2xs last:border-b-0">
                <dt className="w-2/5 shrink-0 text-fg-secondary">{financialTerm(locale, c.lineItem)}</dt>
                <dd className="text-fg-muted">
                  <span className="mr-1 font-semibold text-fg-secondary uppercase">{c.status.replaceAll("_", " ")}</span>
                  {c.reason}
                </dd>
              </div>
            ))}
          </dl>
        </DetailGroup>
      )}
    </div>
  );
}
