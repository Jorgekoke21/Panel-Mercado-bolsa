import Link from "next/link";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { CompanyTable } from "@/components/market/company-table";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { getRepositories } from "@/data/registry";
import { parseTimeRange } from "@/domain/time-range";
import { classificationLabel } from "@/i18n/classification";
import { getServerMessages } from "@/i18n/server";
import { getDashboardMarketRows } from "@/services/dashboard";

const PERIODS = ["1D", "1W", "1M", "3M", "YTD", "1Y"] as const;
const PAGE_SIZE = 40;

export default async function ScreenerPage({ searchParams }: PageProps<"/screener">) {
  const [{ locale, messages }, query, data] = await Promise.all([getServerMessages(), searchParams, getDashboardMarketRows(getRepositories())]);
  const es = locale === "es";
  const value = (key: string) => typeof query[key] === "string" ? query[key].trim() : "";
  const numeric = (key: string) => {
    const raw = value(key);
    const number = Number(raw);
    return raw && Number.isFinite(number) ? number : null;
  };
  const range = parseTimeRange(value("range"));
  const sector = value("sector");
  const price = numeric("price");
  const change = numeric("change");
  const cap = numeric("cap");
  const volume = numeric("volume");
  const metrics = ["cap", "change", "price", "volume"] as const;
  const sort = metrics.find((metric) => metric === value("sort")) ?? "change";
  const dir = value("dir") === "asc" ? "asc" : "desc";
  const sectors = new Map(data.rows.flatMap(({ summary }) => summary.classification ? [[summary.classification.sector.slug, summary.classification.sector.name]] : []));
  const rows = data.provenance.isDemo ? [] : data.rows.filter(({ summary, snapshot }) =>
    snapshot?.asOfDate === data.provenance.asOf &&
    (!sector || summary.classification?.sector.slug === sector) &&
    (price === null || (snapshot.price !== null && snapshot.price >= price)) &&
    (change === null || (snapshot.returns[range] ?? -Infinity) >= change / 100) &&
    (cap === null || (snapshot.marketCap ?? -Infinity) >= cap * 1_000_000) &&
    (volume === null || (snapshot.relativeVolume ?? -Infinity) >= volume));
  const score = (row: typeof rows[number]) => sort === "cap" ? row.snapshot?.marketCap
    : sort === "price" ? row.snapshot?.price : sort === "volume" ? row.snapshot?.relativeVolume : row.snapshot?.returns[range];
  rows.sort((left, right) => {
    const a = score(left);
    const b = score(right);
    if (a == null || b == null) return Number(a == null) - Number(b == null) || left.ticker.localeCompare(right.ticker);
    return (dir === "asc" ? a - b : b - a) || left.ticker.localeCompare(right.ticker);
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(numeric("page") ?? 1)));
  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const key of ["sector", "range", "price", "change", "cap", "volume", "sort", "dir"]) if (value(key)) params.set(key, value(key));
    params.set("page", String(target));
    return "/screener?" + params.toString();
  };
  const labels = { cap: es ? "Capitalización" : "Market cap", change: es ? "Variación" : "Return", price: es ? "Precio" : "Price", volume: es ? "Volumen relativo" : "Relative volume" };
  return (
    <EntityPage>
      <EntityHeader locale={locale} title={es ? "Filtro de acciones" : "Stock screener"} />
      <Panel title={es ? "Componentes del S&P 500" : "S&P 500 constituents"} subtitle={rows.length + (es ? " resultados" : " results")} actions={<DataProvenanceBadge provenance={data.provenance} />}>
        <form method="get" action="/screener" className="flex flex-wrap items-end gap-2 border-b border-border p-3">
          <label className="flex min-w-0 flex-col gap-1 text-xs">{messages.common.sector}
            <select name="sector" defaultValue={sector} className={inputClass + " max-w-full"}>
              <option value="">{es ? "Todos" : "All"}</option>
              {[...sectors].map(([slug, name]) => <option key={slug} value={slug}>{classificationLabel(locale, name)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">{es ? "Periodo" : "Period"}
            <select name="range" defaultValue={range} className={inputClass}>{PERIODS.map((period) => <option key={period}>{period}</option>)}</select>
          </label>
          {(["price", "change", "cap", "volume"] as const).map((metric) => <label key={metric} className="flex flex-col gap-1 text-xs">
            {labels[metric]} {es ? "mín." : "min."} {metric === "cap" ? "(M USD)" : metric === "change" ? "(%)" : metric === "price" ? "(USD)" : "(×)"}
            <input name={metric} type="number" min={metric === "change" ? undefined : 0} step="any" defaultValue={value(metric)} className={inputClass + " w-24"} />
          </label>)}
          <label className="flex flex-col gap-1 text-xs">{es ? "Orden" : "Sort by"}
            <select name="sort" defaultValue={sort} className={inputClass}>{metrics.map((metric) => <option key={metric} value={metric}>{labels[metric]}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1 text-xs">{es ? "Dirección" : "Direction"}
            <select name="dir" defaultValue={dir} className={inputClass}><option value="desc">{es ? "Mayor a menor" : "High to low"}</option><option value="asc">{es ? "Menor a mayor" : "Low to high"}</option></select>
          </label>
          <button className={buttonClass("primary", "sm", "h-8")}>{es ? "Aplicar" : "Apply"}</button>
          <Link href="/screener" className="px-1 text-xs text-link hover:underline">{es ? "Restablecer" : "Reset"}</Link>
        </form>
        {rows.length ? <CompanyTable rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} columns={["company", "sector", "price", "change", "marketCap", "relativeVolume"]} range={range} caption={es ? "Resultados del filtro" : "Screener results"} marketDataIsDemo={false} startIndex={(page - 1) * PAGE_SIZE} locale={locale} /> : <EmptyState title={es ? "Sin resultados con datos de cierre" : "No matches with closing data"} />}
        {pages > 1 && <nav aria-label={messages.states.pagination} className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs">
          <span>{es ? "Página" : "Page"} {page} / {pages}</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href(page - 1)} className={buttonClass("ghost", "sm")}>{es ? "Anterior" : "Previous"}</Link>}
            {page < pages && <Link href={href(page + 1)} className={buttonClass("ghost", "sm")}>{es ? "Siguiente" : "Next"}</Link>}
          </span>
        </nav>}
      </Panel>
    </EntityPage>
  );
}
