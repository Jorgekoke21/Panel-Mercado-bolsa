import { ReadingHelp, ReadingPanel } from "@/components/company/reading-panel";
import { ScenarioCalculator } from "@/components/company/scenario-calculator";
import { companyPath } from "@/lib/routes";
import { getCompanyPeers } from "@/services/companies";
import { getPeerReading } from "@/services/company-peer-reading";
import { SecSourceNote } from "@/components/market/sec-source-note";
import { EmptyState } from "@/components/states/empty-state";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { Panel } from "@/components/ui/panel";
import { getRepositories } from "@/data/registry";
import type { RatioResult, RatioStatus } from "@/lib/calculations/ratios";
import { formatCompact, formatDate, formatNumber, formatPercent } from "@/lib/format";
import { getValuationView } from "@/services/company-fundamentals";
import { loadCompanyWithHistory } from "../load";
import { getServerMessages } from "@/i18n/server";
import { financialTerm } from "@/i18n/domain";

const STATUS_LABEL: Record<Exclude<RatioStatus, "ok">, string> = {
  not_meaningful: "n/m",
  not_applicable: "n/a",
  missing: "—",
  unverified: "unverified",
};

const STATUS_REASON_ES: Record<Exclude<RatioStatus, "ok">, string> = {
  not_meaningful: "La base del cálculo no permite interpretar este ratio.",
  not_applicable: "Este ratio no se utiliza para este tipo de negocio.",
  missing: "Faltan datos comparables del periodo requerido.",
  unverified: "Los datos disponibles todavía no están verificados.",
};

const RATIO_REASON_ES: Record<string, string> = {
  "Net income is zero or negative": "El beneficio neto es cero o negativo.",
  "Equity is negative or zero": "El patrimonio neto es cero o negativo.",
  "Average equity is negative or zero": "El patrimonio neto medio es cero o negativo.",
  "Debt is operating funding for banks and insurers": "La deuda forma parte de la financiación operativa de bancos y aseguradoras.",
};

function ratioReason(ratio: RatioResult, locale: "es" | "en") {
  if (locale === "en" || !ratio.reason || ratio.status === "ok") return ratio.reason;
  return RATIO_REASON_ES[ratio.reason] ?? STATUS_REASON_ES[ratio.status];
}

function RatioValue({ ratio, currency, locale }: { ratio: RatioResult; currency: string; locale: "es" | "en" }) {
  if (ratio.status !== "ok" || ratio.value === null) {
    return (
      <span className="text-fg-muted" title={ratioReason(ratio, locale) ?? undefined}>
        {locale === "es" && ratio.status === "unverified" ? "Sin verificar" : STATUS_LABEL[ratio.status === "ok" ? "missing" : ratio.status]}
      </span>
    );
  }
  const text = ratio.unit === "currency" ? formatCompact(ratio.value, currency, locale) : ratio.unit === "percent" ? formatPercent(ratio.value, { signed: ratio.group === "growth", digits: 1 }, locale) : `${formatNumber(ratio.value, 1, locale)}×`;
  return <span title={[locale === "es" ? "Calculado por MarketRadar" : "Calculated by MarketRadar", ratio.formula, ...ratio.inputs].join("\n")}>{text}</span>;
}

const GROUPS: { id: RatioResult["group"]; title: string }[] = [
  { id: "valuation", title: "Valuation" },
  { id: "profitability", title: "Profitability" },
  { id: "growth", title: "Growth" },
];

export default async function CompanyValuationPage({ params }: PageProps<"/company/[ticker]/valuation">) {
  const { locale, messages } = await getServerMessages();
  const { ticker } = await params;
  const header = await loadCompanyWithHistory(ticker);
  const repos = getRepositories();
  const [data, peers] = await Promise.all([
    getValuationView(repos, header.security, header.realMarketData),
    getCompanyPeers(repos, header.security),
  ]);

  if (!data.profile) {
    return (
      <Panel title={messages.company.valuation}>
        <EmptyState title={messages.company.noFundamentals} description={locale === "es" ? "MarketRadar calcula los ratios a partir de informes SEC y precios sincronizados." : "Ratios are calculated by MarketRadar from SEC filings and synced prices."} />
      </Panel>
    );
  }

  const es = locale === "es";
  const peerData = await getPeerReading(repos, header, peers.rows);
  const get = (id: RatioResult["id"]) => data.ratios.find((r) => r.id === id && r.status === "ok")?.value ?? null;
  const pe = get("pe"), fcfYield = get("fcf_yield"), growth = get("revenue_growth");
  const medianPe = peerData.fiscalDate === data.latestQuarter && peerData.quoteDate === data.price?.date && peerData.peCount >= 2 ? peerData.medianPe : null;
  const multiple = (n: number) => formatNumber(n, 1, locale) + "×";
  const pePeriod = data.ratios.find((r) => r.id === "pe")?.asOfPeriodEnd;
  return (
    <div className="flex flex-col gap-2">
      <ReadingPanel locale={locale} title={es ? "Qué hay detrás de la valoración" : "What is behind the valuation"}
        text={es ? "Un múltiplo relaciona lo que paga el mercado con lo que genera la empresa. Léelo junto con el crecimiento, la caja y la deuda." : "A multiple connects what the market pays with what the company generates. Read it alongside growth, cash flow and debt."}
        context={[data.price ? `${es ? "Cierre" : "Close"} ${formatDate(data.price.date, locale)}` : null, pePeriod ? `${es ? "Beneficio del PER, 12 meses hasta" : "P/E earnings, 12 months to"} ${formatDate(pePeriod, locale)}` : data.latestQuarter ? `${es ? "Último trimestre en SEC" : "Latest SEC quarter"} ${formatDate(data.latestQuarter, locale)}` : null].filter(Boolean).join(" · ")}
        metrics={[
          ...(pe != null ? [{ label: es ? "PER de los últimos 12 meses" : "Trailing P/E", value: multiple(pe), metric: "pe", hint: medianPe != null ? `${es ? "Mediana comparable" : "Peer median"} ${multiple(medianPe)} · ${peerData.peCount}` : undefined }] : []),
          ...(fcfYield != null ? [{ label: es ? "Rentabilidad de la caja libre" : "Free cash flow yield", value: formatPercent(fcfYield, { digits: 1 }, locale), metric: "fcf_yield" }] : []),
          ...(growth != null ? [{ label: es ? "Crecimiento de ventas" : "Sales growth", value: formatPercent(growth, { digits: 1, signed: true }, locale), metric: "revenue_growth" }] : []),
        ]}
        check={es ? "Comprueba si el crecimiento se traduce en caja y si los comparables usan el mismo periodo." : "Check whether growth translates into cash and whether peers use the same fiscal period."}
        links={[{ label: es ? "Explorar comparables" : "Explore peers", href: companyPath(header.security.ticker, "peers") }, { label: es ? "Revisar los estados" : "Review statements", href: companyPath(header.security.ticker, "financials") }]} />
      <ScenarioCalculator locale={locale} currency={header.security.currency} mode="multiple" base={{ first: 5, second: 35 }} baselineLabel={es ? "Ejemplo didáctico · BPA 5 × PER 35" : "Illustrative baseline · EPS 5 × P/E 35"} />
      {!data.price && (
        <p className="rounded-[4px] border border-warning/30 bg-warning/10 px-2.5 py-1.5 text-2xs text-fg-secondary">
          {locale === "es" ? <>Aún no hay precios reales sincronizados para {header.security.ticker}; no se muestran múltiplos basados en capitalización (P/E, P/S, P/B, EV, rentabilidad del flujo de caja libre ni por dividendo). Los datos de rentabilidad y crecimiento proceden solo de informes y sí están disponibles.</> : <>No real price data is synced for {header.security.ticker} yet, so market-cap-based multiples (P/E, P/S, P/B, EV, FCF yield, dividend yield) are not shown. Profitability and growth come only from filings and are available.</>}
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        {GROUPS.map((g) => (
          <Panel
            key={g.id}
            title={financialTerm(locale, g.title)}
          >
            <dl className="px-2.5 py-1">
              {data.ratios
                .filter((r) => r.group === g.id)
                .map((r) => (
                  <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-border/60 py-1.5 last:border-b-0">
                    <dt className="text-2xs text-fg-muted" title={r.formula}>
                      {financialTerm(locale, r.label)}
                      {r.status !== "ok" && r.reason && <span className="block text-[10px] text-fg-muted/80">{ratioReason(r, locale)}</span>}
                    </dt>
                    <dd className="num shrink-0 text-right font-mono text-[11.5px] text-fg">
                      <RatioValue ratio={r} currency={header.security.currency} locale={locale} />
                    </dd>
                    <dd className="col-span-2"><ReadingHelp locale={locale} metric={r.id}>
                      {!es && <p className="text-xs text-fg-secondary">{r.formula}</p>}
                      {r.asOfPeriodEnd && <p className="text-xs text-fg-muted">{es ? "Cierre fiscal" : "Fiscal end"} · {formatDate(r.asOfPeriodEnd, locale)}</p>}
                      {!!r.inputs.length && <ul className="space-y-0.5 pb-1 text-xs text-fg-muted">{r.inputs.map((input) => <li key={input}>{input}</li>)}</ul>}
                    </ReadingHelp></dd>
                  </div>
                ))}
            </dl>
          </Panel>
        ))}
      </div>
      <DetailGroup label={messages.company.methodology}>
        <ul className="list-disc space-y-0.5 px-6 py-2 text-2xs text-fg-muted">
          <li>{locale === "es" ? "12 meses = suma de los últimos cuatro trimestres fiscales consecutivos (Q4 se deriva como año fiscal menos nueve meses). Las partidas del balance usan el último trimestre" : "TTM = sum of the last four consecutive fiscal quarters (Q4 derived as fiscal year − nine months). Balance-sheet items use the latest quarter"}{data.latestQuarter ? ` (${data.latestQuarter})` : ""}.</li>
          <li>{locale === "es" ? "Capitalización = último cierre ajustado por splits × acciones en circulación; solo se muestra si está verificada (una clase de acciones, recuento reciente y coherente con una referencia independiente)." : "Market cap = last split-adjusted close × shares outstanding, shown only when verified (single share class, recent share count, consistent with an independent reference)."}</li>
          <li>{locale === "es" ? "n/m = sin sentido económico (p. ej., beneficio o patrimonio negativos) · n/a = no aplicable a bancos y aseguradoras · — = dato no disponible." : "n/m = not meaningful (e.g. negative earnings or negative equity) · n/a = not applicable to banks and insurers · — = input not available."}</li>
          <li>{locale === "es" ? "P/E futuro, PEG y métricas basadas en consenso requieren estimaciones de analistas; no hay fuentes oficiales gratuitas, así que no se muestran." : "Forward P/E, PEG and consensus-based metrics need analyst estimates, which have no free official source: not shown."}</li>
        </ul>
        <SecSourceNote profile={data.profile} legend={false} />
      </DetailGroup>
    </div>
  );
}
