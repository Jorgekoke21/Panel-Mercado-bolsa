import Link from "next/link";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { ReadingPanel } from "@/components/company/reading-panel";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatCompact, formatDate, formatNumber, formatPercent } from "@/lib/format";
import { companyPath } from "@/lib/routes";
import { getPeerReading } from "@/services/company-peer-reading";
import { CompanyTable } from "@/components/market/company-table";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import { getCompanyPeers } from "@/services/companies";
import { loadCompanyHeader } from "../load";
import { getServerMessages } from "@/i18n/server";
import { classificationLabel } from "@/i18n/classification";

export default async function CompanyPeersPage({ params }: PageProps<"/company/[ticker]/peers">) {
  const { locale, messages } = await getServerMessages();
  const { ticker } = await params;
  const header = await loadCompanyHeader(ticker);
  const repos = getRepositories();
  const peers = await getCompanyPeers(repos, header.security);
  const reading = await getPeerReading(repos, header, peers.rows, true);
  const es = locale === "es";
  const pct = (v: number | null) => formatPercent(v, { digits: 1 }, locale);
  const mult = (v: number | null) => v == null ? "—" : formatNumber(v, 1, locale) + "×";
  const industry = reading.template === "financial";
  const eligible = reading.results.slice(1).filter((item) => item.comparable).length;
  const financeTitle = es ? "Comparación financiera" : "Financial comparison";

  return (
    <div className="grid min-w-0 gap-2">
      <ReadingPanel locale={locale} title={es ? "Qué hace comparables a estas empresas" : "What makes these companies comparable"}
        text={es ? "La selección empieza en la misma subindustria y se amplía a la industria cuando hay pocos valores. Para comparar cifras se exige el mismo cierre fiscal y la misma plantilla contable." : "Selection starts in the same subindustry and widens to the industry when coverage is thin. Financial figures require the same fiscal end date and reporting template."}
        context={peers.scope ? classificationLabel(locale, peers.scope) : undefined}
        check={es ? "Compara crecimiento y rentabilidad. Revisa después qué vende cada empresa y cómo se financia." : "Compare growth and profitability, then check how each business earns revenue and is financed."} />
      <Panel title={financeTitle} subtitle={reading.fiscalDate ? `${es ? "Cierre fiscal" : "Fiscal end"} ${formatDate(reading.fiscalDate, locale)} · ${eligible}/${peers.rows.length} ${es ? "comparables alineados" : "aligned peers"}` : undefined}>
        <Table caption={financeTitle}><THead><Tr>
          <Th>{es ? "Empresa" : "Company"}</Th><Th>{es ? "Periodo fiscal" : "Fiscal period"}</Th>
          <Th numeric>{es ? "Ingresos interanual" : "Revenue YoY"}</Th>
          <Th numeric>{industry ? "ROE" : (es ? "Margen operativo" : "Operating margin")}</Th>
          {!industry && <><Th numeric>{es ? "Margen de caja libre" : "FCF margin"}</Th><Th numeric>{es ? "Deuda neta" : "Net debt"}</Th></>}
          <Th numeric>PER</Th>
        </Tr></THead><tbody>{reading.results.map((item, index) => <Tr key={item.row.ticker} className={index === 0 ? "bg-surface-hover font-semibold" : undefined}>
          <Td><Link href={companyPath(item.row.ticker)} className="font-semibold text-link hover:underline">{item.row.ticker}</Link><span className="ml-1.5 text-fg-muted">{item.row.summary.companyName}</span></Td>
          <Td>{formatDate(item.period, locale)}</Td><Td numeric>{pct(item.growth)}</Td><Td numeric>{pct(industry ? item.roe : item.margin)}</Td>
          {!industry && <><Td numeric>{pct(item.cash)}</Td><Td numeric>{formatCompact(item.netDebt, item.row.summary.currency, locale)}</Td></>}
          <Td numeric>{mult(item.pe)}</Td>
        </Tr>)}</tbody></Table>
        <p className="border-t border-border p-2.5 text-xs text-fg-muted">{es ? "Crecimiento y márgenes corresponden a los últimos doce meses. El PER exige capitalización verificada, beneficio positivo y el mismo cierre de mercado. Las celdas con guion indican que el dato no cumple los requisitos o falta." : "Growth and margins use trailing twelve months. P/E requires verified market cap, positive earnings and the same market close. A dash indicates unavailable or non-comparable data."}{reading.quoteDate && ` · EOD ${formatDate(reading.quoteDate, locale)}`}</p>
      </Panel>
      <DetailGroup label={es ? "Ver datos de mercado de los comparables" : "View peer market data"}>
    <Panel
      title={messages.company.peers}
      subtitle={peers.scope ? `${locale === "es" ? "Misma clasificación" : "Same classification"}: ${classificationLabel(locale, peers.scope)} · ${peers.rows.length} ${messages.navigation.companies.toLowerCase()}` : undefined}
      actions={<DataProvenanceBadge provenance={peers.provenance} />}
    >
      {peers.rows.length === 0 ? (
        <EmptyState title={messages.company.noPeers} description={messages.company.peersDefinition} />
      ) : (
        <CompanyTable
          rows={peers.rows}
          locale={locale}
          columns={["company", "subIndustry", "country", "exchange", "price", "change", "marketCap", "rsi"]}
          range="1D"
          caption={`${header.security.companyName} peers`}
          marketDataIsDemo={peers.provenance.isDemo}
        />
      )}
      <p className="border-t border-border px-2.5 py-1.5 text-[10px] text-fg-muted">
        {locale === "es" ? "Los comparables se obtienen de la clasificación (misma subindustria; se amplía a la industria cuando hay menos de tres). La clasificación agrupa negocios afines. Coteja el modelo de ingresos antes de comparar." : "Peers are derived from the classification (same sub-industry, widened to the industry when there are fewer than three). The classification groups related businesses. Check revenue models before comparing."}
      </p>
    </Panel>
      </DetailGroup>
    </div>
  );
}
