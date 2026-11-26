import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { RelativePerformanceChart } from "@/components/market/relative-performance-chart";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { getRepositories } from "@/data/registry";
import { getServerMessages } from "@/i18n/server";
import { adjustBars } from "@/lib/calculations/adjustments";
import { parseTickerParam } from "@/lib/ticker";
import { getSearchIndex } from "@/services/search";
import type { ComparisonLine } from "@/services/relative-performance";

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const repositories = getRepositories();
  const [{ locale }, query, securities] = await Promise.all([getServerMessages(), searchParams, getSearchIndex(repositories)]);
  const es = locale === "es";
  const submitted = typeof query.symbols === "string" ? [query.symbols] : query.symbols ?? [];
  const values = Array.from({ length: 4 }, (_, index) => submitted[index]?.trim().slice(0, 18) ?? "");
  const symbols = [...new Set(values.map(parseTickerParam).filter((ticker) => ticker !== null))];
  const names = new Map(securities.map((entry) => [entry.ticker, entry.name]));
  const selected = await Promise.all(symbols.map(async (ticker) => {
    const security = names.has(ticker) ? await repositories.reference.getSecurityByTicker(ticker) : null;
    const history = security ? await repositories.priceHistory.getPriceHistory(security.securityId) : null;
    const points = history ? adjustBars(history.bars, history.factors, { mode: "split", volumeBasis: history.volumeBasis })
      .map((bar) => ({ time: bar.tradeDate, value: bar.close })) : [];
    return { ticker, points, provider: history?.source };
  }));
  const available = selected.filter(({ points }) => points.length >= 2);
  const dateCounts = new Map<string, number>();
  for (const { points } of available) for (const { time } of points) dateCounts.set(time, (dateCounts.get(time) ?? 0) + 1);
  const lines: ComparisonLine[] = available.map(({ ticker, points, provider }) => ({
    id: ticker, label: ticker, detail: (names.get(ticker) ?? ticker) + (provider ? " · " + (provider === "alpaca" ? "Alpaca SIP" : provider) : ""),
    single: points.filter(({ time }) => dateCounts.get(time) === available.length),
    equal: null, cap: null, coverage: { equal: null, cap: null },
  }));
  const unavailable = [...selected.filter(({ points }) => points.length < 2).map(({ ticker }) => ticker), ...values.filter((ticker) => ticker && !parseTickerParam(ticker))];
  const title = es ? "Comparar empresas" : "Compare companies";
  return (
    <EntityPage>
      <EntityHeader locale={locale} title={title} />
      <Panel title={es ? "Selecciona hasta cuatro valores" : "Choose up to four securities"}>
        <form className="flex flex-wrap items-end gap-2 p-3" action="/compare" method="get">
          {values.map((value, index) => <label key={index} className="flex flex-col gap-1 text-xs">
            {es ? "Símbolo" : "Symbol"} {index + 1}
            <input name="symbols" defaultValue={value} placeholder={["NVDA", "AAPL", "MSFT", "JPM"][index]} list="comparison-symbols" maxLength={18} className={inputClass + " w-24"} />
          </label>)}
          <datalist id="comparison-symbols">{securities.map((entry) => <option key={entry.ticker} value={entry.ticker}>{entry.name}</option>)}</datalist>
          <button className={buttonClass("primary", "sm", "h-8")}>{es ? "Comparar" : "Compare"}</button>
        </form>
        {unavailable.length > 0 && <p role="status" className="border-t border-border px-3 py-2 text-xs text-warning">{es ? "Sin historial suficiente" : "Insufficient history"} · {unavailable.join(", ")}</p>}
      </Panel>
      <Panel title={es ? "Rendimiento del precio" : "Price performance"} subtitle={es ? "Base 100 · sesiones comunes" : "Base 100 · common sessions"}>
        {lines.length > 1 && (lines[0]?.single?.length ?? 0) >= 2 ? (
          <>
            <div className="p-2.5"><RelativePerformanceChart key={symbols.join(",")} lines={lines} ariaLabel={title} /></div>
            <p className="border-t border-border px-3 py-2 text-xs text-fg-muted">{es ? "Cierres ajustados por desdoblamientos. Dividendos excluidos. Las series se comparan en la divisa de cada valor." : "Split-adjusted closes. Dividends excluded. Series are compared in each security's currency."}</p>
          </>
        ) : <EmptyState compact title={es ? "Se necesitan dos valores con al menos dos sesiones en común" : "Two securities with at least two common sessions are required"} />}
      </Panel>
    </EntityPage>
  );
}
