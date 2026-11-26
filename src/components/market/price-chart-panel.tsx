import { DetailDisclosure } from "@/components/entity/detail-disclosure";
import { Panel } from "@/components/ui/panel";
import type { Provenance } from "@/domain/provenance";
import type { CompanyChartData } from "@/services/company-market-data";
import { PriceChart } from "./price-chart";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/messages";
import { formatDate } from "@/lib/format";

interface PriceChartPanelProps {
  title: string;
  chart: CompanyChartData;
  provenance: Provenance;
  firstSession: string;
  locale?: Locale;
}

/** Gráfico real de una ficha: velas + volumen + EMAs, con la procedencia siempre visible. */
export function PriceChartPanel({ title, chart, provenance, firstSession, locale = DEFAULT_LOCALE }: PriceChartPanelProps) {
  return (
    <Panel title={title} tone="market">
      <div className="flex flex-col gap-2 p-2.5">
        <PriceChart
          bars={chart.bars}
          overlays={chart.overlays}
          defaultRange="1Y"
            ariaLabel={locale === "es" ? `${title}: gráfico diario de velas del ${formatDate(firstSession, locale)} al ${formatDate(provenance.asOf, locale)}` : `${title}: daily candlestick chart from ${formatDate(firstSession, locale)} to ${formatDate(provenance.asOf, locale)}`}
        />
      </div>
      <DetailDisclosure label={locale === "es" ? "Fuente y ajustes" : "Source and adjustments"}>
        <p>{provenance.sourceLabel} · {chart.currency} · {formatDate(firstSession, locale)} – {formatDate(provenance.asOf, locale)}</p>
        <p>{locale === "es" ? "Precios ajustados por splits. Los rendimientos excluyen dividendos. Medias calculadas por MarketRadar." : "Split-adjusted prices. Returns exclude dividends. Moving averages calculated by MarketRadar."}</p>
        <p>{chart.volumeBasis === "raw" ? (locale === "es" ? "Volumen ajustado por MarketRadar, incluidas horas extendidas." : "Volume adjusted by MarketRadar, including extended hours.") : (locale === "es" ? "Volumen ajustado por el proveedor." : "Volume adjusted by the provider.")}</p>
      </DetailDisclosure>
    </Panel>
  );
}
