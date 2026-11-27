import type { Locale } from "@/i18n/messages";
import { priorStatementIndex, statementPoint } from "@/intelligence/company-reading";
import { formatCompact, formatPercent } from "@/lib/format";
import { filingIndexUrl } from "@/lib/sec-links";
import type { FinancialsView } from "@/services/company-fundamentals";
import { ReadingPanel } from "./reading-panel";

export function FinancialReading({ data, locale, currency, compact, focus }: { data: FinancialsView; locale: Locale; currency: string; compact?: boolean; focus?: "cash" | "margin" }) {
  const es = locale === "es";
  const current = data.columns[0];
  const priorIndex = priorStatementIndex(data);
  const previous = data.columns[priorIndex];
  const get = (key: string) => statementPoint(data, key);
  const prior = (key: string) => statementPoint(data, key, priorIndex);
  const revenue = get("revenue"), oldRevenue = prior("revenue");
  const margin = get("operating_margin"), oldMargin = prior("operating_margin");
  const operatingCash = get("operating_cash_flow"), oldCash = prior("operating_cash_flow");
  const net = get("net_income"), oldNet = prior("net_income");
  const debt = get("total_debt"), cash = get("cash_and_equivalents");
  const general = data.profile.industryTemplate === "general";
  const growingWithLowerMargin = general && revenue != null && oldRevenue != null && revenue > oldRevenue && margin != null && oldMargin != null && margin < oldMargin;
  const higherProfitLowerCash = general && net != null && oldNet != null && operatingCash != null && oldCash != null && net > oldNet && operatingCash < oldCash;
  const lowerOperatingCash = general && operatingCash != null && oldCash != null && operatingCash < oldCash;
  const change = (value: number, base: number | null) => base != null && base > 0 ? formatPercent(value / base - 1, { signed: true, digits: 1 }, locale) : undefined;
  const money = (value: number) => formatCompact(value, currency, locale);
  if (!current) return null;
  const metrics = [
    ...(revenue != null ? [{ label: es ? "Ingresos" : "Revenue", value: money(revenue), hint: change(revenue, oldRevenue), metric: "revenue" }] : []),
    ...(general && margin != null ? [{ label: es ? "Margen operativo" : "Operating margin", value: formatPercent(margin, { digits: 1 }, locale), hint: oldMargin != null ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format((margin - oldMargin) * 100)} pp` : undefined, metric: "operating_margin" }] : []),
    ...(general && operatingCash != null ? [{ label: es ? "Caja operativa" : "Operating cash flow", value: money(operatingCash), hint: change(operatingCash, oldCash), metric: "operating_cash_flow" }] : []),
  ];
  if (!compact) {
    const fcf = get("free_cash_flow");
    const eps = get("eps_diluted");
    if (general && fcf != null) metrics.push({ label: es ? "Flujo de caja libre" : "Free cash flow", value: money(fcf), hint: change(fcf, prior("free_cash_flow")), metric: "free_cash_flow" });
    if (general && debt != null && cash != null) metrics.push({ label: es ? "Deuda neta" : "Net debt", value: money(debt - cash), hint: undefined, metric: "net_debt" });
    if (eps != null) metrics.push({ label: es ? "BPA diluido" : "Diluted EPS", value: new Intl.NumberFormat(locale, { style: "currency", currency }).format(eps), hint: change(eps, prior("eps_diluted")), metric: "eps_diluted" });
  }
  const title = focus === "cash" ? (es ? "Beneficio neto y caja operativa" : "Net income and operating cash flow")
    : focus === "margin" ? (es ? "Ingresos y margen operativo" : "Revenue and operating margin")
    : growingWithLowerMargin ? (es ? "Suben las ventas y baja el margen operativo" : "Sales rose while operating margin fell")
    : higherProfitLowerCash ? (es ? "Sube el beneficio y baja la caja operativa" : "Profit rose while operating cash flow fell")
    : (es ? "Ventas, beneficio y caja" : "Sales, profit and cash");
  const pairedMoney = (label: string, value: number, before: number) => `${label} ${money(before)} → ${money(value)}.`;
  const focused = focus === "cash" && general && net != null && oldNet != null && operatingCash != null && oldCash != null
    ? [pairedMoney(es ? "Beneficio neto" : "Net income", net, oldNet), pairedMoney(es ? "Caja operativa" : "Operating cash flow", operatingCash, oldCash), higherProfitLowerCash ? (es ? "Subió el beneficio y bajó la caja. Comprueba los cobros, el inventario y los pagos en el informe." : "Profit rose and cash fell. Check receivables, inventory and payments in the filing.") : (es ? "El beneficio refleja ingresos y gastos reconocidos. La caja sigue el dinero que se cobra y paga." : "Profit reflects recognized revenue and expenses. Cash flow tracks receipts and payments.")].join(" ")
    : focus === "margin" && general && revenue != null && oldRevenue != null && margin != null && oldMargin != null
      ? `${pairedMoney(es ? "Ingresos" : "Revenue", revenue, oldRevenue)} ${es ? "Margen operativo" : "Operating margin"} ${formatPercent(oldMargin, { digits: 1 }, locale)} → ${formatPercent(margin, { digits: 1 }, locale)}. ${es ? "Revisa los costes directos y los gastos operativos para entender el cambio." : "Check direct costs and operating expenses to understand the change."}`
      : null;
  const text = focus ? focused ?? (es ? "Faltan cifras comparables o esta lectura requiere métricas específicas del sector." : "Comparable figures are missing or this business requires industry-specific metrics.")
    : growingWithLowerMargin ? (es ? `Quedó menos beneficio operativo por cada 100 de ventas.${lowerOperatingCash ? " También se generó menos caja de las operaciones." : ""}` : `The business kept less operating profit per 100 of sales.${lowerOperatingCash ? " Operations also generated less cash." : ""}`)
    : higherProfitLowerCash ? (es ? "El beneficio contable creció y las operaciones generaron menos efectivo. Los cobros, el inventario y los pagos pueden separar ambas cifras." : "Accounting profit rose and operations generated less cash. Collections, inventory and payments can drive the gap.")
    : general ? (es ? "Sigue el dinero desde las ventas hasta el beneficio operativo y el efectivo generado." : "Follow the money from sales to operating profit and cash generation.")
    : (es ? "Lee estas cifras con la estructura del negocio. En empresas financieras y sociedades inmobiliarias, las métricas dependen de la actividad y de la composición del balance." : "Read these figures in the context of the business. For financial companies and REITs, useful measures depend on activities and balance-sheet composition.");
  return <ReadingPanel locale={locale} title={title} text={text} metrics={metrics} context={[current.label, previous ? (es ? `frente a ${previous.label}` : `vs. ${previous.label}`) : null, "SEC EDGAR"].filter(Boolean).join(" · ")}
    check={general ? (es ? "Abre la cuenta de resultados y el flujo de caja para ver costes, inversión y cobros." : "Open the income and cash flow statements to check costs, investment and collections.") : undefined}
    links={data.latestFiling ? [{ label: es ? "Informe del periodo" : "Period filing", href: filingIndexUrl(data.profile.cik, data.latestFiling.accessionNumber), external: true }] : undefined} />;
}
