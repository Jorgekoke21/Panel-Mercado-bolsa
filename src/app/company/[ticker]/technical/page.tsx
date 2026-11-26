import { DetailGroup } from "@/components/entity/detail-disclosure";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { formatCompact, formatNumber, formatPercent, formatPrice } from "@/lib/format";
import { computeTechnicals, type TechnicalIndicator } from "@/services/company-fundamentals";
import { loadCompanyWithHistory } from "../load";
import { getServerMessages } from "@/i18n/server";
import { technicalTerm } from "@/i18n/domain";

function IndicatorValue({ indicator, currency, locale }: { indicator: TechnicalIndicator; currency: string; locale: "es" | "en" }) {
  if (indicator.value === null) return "—";
  if (indicator.label === "ATR 14 (% of price)") return formatPercent(indicator.value / 100, { signed: false, digits: 1 }, locale);
  if (indicator.unit === "price") return formatPrice(indicator.value, indicator.label.startsWith("MACD") ? null : currency, locale);
  if (indicator.unit === "volume") return formatCompact(indicator.value, indicator.label === "Avg dollar volume (20)" ? currency : null, locale);
  if (indicator.unit === "ratio") return formatNumber(indicator.value, 2, locale) + "×";
  return formatNumber(indicator.value, 1, locale);
}

export default async function CompanyTechnicalPage({ params }: PageProps<"/company/[ticker]/technical">) {
  const { ticker } = await params;
  const [{ locale, messages }, header] = await Promise.all([getServerMessages(), loadCompanyWithHistory(ticker)]);
  const real = header.realMarketData;
  const es = locale === "es";

  if (!real) {
    return <Panel title={messages.company.technicalIndicators}><EmptyState compact title={messages.company.noPriceHistory} /></Panel>;
  }

  const indicators = computeTechnicals(real);
  const groups = [
    { title: es ? "Tendencia" : "Trend", items: indicators.filter(({ label }) => /^(SMA|EMA)/.test(label)) },
    { title: es ? "Impulso" : "Momentum", items: indicators.filter(({ label }) => /^(RSI|MACD)/.test(label)) },
    { title: es ? "Volatilidad y rango" : "Volatility and range", items: indicators.filter(({ label }) => /^(ATR|52W)/.test(label)) },
    { title: messages.market.volume, items: indicators.filter(({ unit }) => unit === "volume" || unit === "ratio") },
  ];

  return (
    <div className="grid min-w-0 gap-3">
      <Panel title={messages.company.technicalIndicators} subtitle={es ? "Última sesión · Precios ajustados por splits" : "Last session · Split-adjusted prices"}>
        <div className="grid gap-x-5 gap-y-3 p-3 sm:grid-cols-2">
          {groups.map(({ title, items }) => (
            <section key={title}>
              <h3 className="border-b border-border pb-1 text-xs font-semibold text-fg">{title}</h3>
              <dl className="divide-y divide-border/60">
                {items.map((item) => (
                  <div key={item.label} className="flex items-baseline justify-between gap-2 py-1.5 text-xs">
                    <dt className="text-fg-secondary">{technicalTerm(locale, item.label)}</dt>
                    <dd className="num shrink-0 font-semibold"><IndicatorValue indicator={item} currency={header.security.currency} locale={locale} /></dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Panel>
      <DetailGroup label={es ? "Definiciones de los indicadores" : "Indicator definitions"}>
        <dl className="grid gap-3 px-2 py-1 text-xs sm:grid-cols-2">
          {indicators.map((item) => <div key={item.label}><dt className="font-semibold">{technicalTerm(locale, item.label)}</dt><dd lang="en" className="text-fg-secondary">{item.definition}</dd></div>)}
        </dl>
      </DetailGroup>
    </div>
  );
}
