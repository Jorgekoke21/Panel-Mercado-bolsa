import Link from "next/link";
import { DetailGroup } from "@/components/entity/detail-disclosure";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { RankingTable } from "@/components/market/ranking-table";
import { TimeRangeSelector } from "@/components/market/time-range-selector";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { classificationLabel } from "@/i18n/classification";
import type { Locale } from "@/i18n/messages";
import { formatCompact, formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { companyPath } from "@/lib/routes";
import type { SectorPageData } from "@/services/classification";

const PAGE_SIZE = 15;
const SORTS = ["marketCap", "price", "change"] as const;
type Sort = typeof SORTS[number];

export function SectorCompanies({ base, data, query, locale }: {
  base: string;
  data: SectorPageData;
  query: Record<string, string | string[] | undefined>;
  locale: Locale;
}) {
  const es = locale === "es";
  const { range } = data;
  const sort = SORTS.find((item) => item === query.sort) ?? "marketCap";
  const dir = query.dir === "asc" ? "asc" : "desc";
  const groups = data.industryGroups.flatMap((group) => group.industries).filter((industry) => industry.rows.length > 0);
  const industry = groups.find((group) => group.slug === query.industry)?.slug ?? "";
  const rows = data.rows.filter(({ summary }) => !industry || summary.classification?.industry.slug === industry);
  const score = ({ snapshot }: SectorPageData["rows"][number]) => sort === "change" ? snapshot?.returns[range] : snapshot?.[sort];
  rows.sort((left, right) => {
    const a = score(left);
    const b = score(right);
    if (a == null || b == null) return Number(a == null) - Number(b == null) || left.ticker.localeCompare(right.ticker);
    return (dir === "asc" ? a - b : b - a) || left.ticker.localeCompare(right.ticker);
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageNumber = typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  const page = Math.max(1, Math.min(pages, pageNumber));
  const start = (page - 1) * PAGE_SIZE;
  const href = (next: { sort?: Sort; dir?: string; page?: number } = {}) => {
    const params = new URLSearchParams({ view: "companies", range, sort: next.sort ?? sort, dir: next.dir ?? dir });
    if (industry) params.set("industry", industry);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    return base + "?" + params;
  };
  const sortHeader = (field: Sort, label: string) => (
    <Th numeric className={cn("px-1.5 tracking-normal sm:px-2", field === "marketCap" ? "max-lg:w-[29%]" : "max-lg:w-[20%]")} aria-sort={sort === field ? (dir === "asc" ? "ascending" : "descending") : undefined}>
      <Link href={href({ sort: field, dir: sort === field && dir === "desc" ? "asc" : "desc" })} scroll={false} prefetch={false} className="inline-flex min-h-8 items-center gap-0.5 hover:text-link">
        {label}{sort === field && <span aria-hidden>{dir === "asc" ? " ↑" : " ↓"}</span>}
      </Link>
    </Th>
  );
  return (
    <>
      <Panel title={es ? "Empresas" : "Companies"} subtitle={rows.length + (es ? " valores" : " securities")}>
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-3 py-2.5">
          <form method="get" action={base} className="flex min-w-0 flex-wrap items-end gap-2">
            <input type="hidden" name="view" value="companies" />
            <input type="hidden" name="range" value={range} />
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="dir" value={dir} />
            <label className="flex min-w-0 flex-col gap-1 text-xs text-fg-muted">{es ? "Industria" : "Industry"}
              <select name="industry" defaultValue={industry} className={inputClass + " w-48 max-w-full"}>
                <option value="">{es ? "Todas" : "All"}</option>
                {groups.map((group) => <option key={group.id} value={group.slug}>{classificationLabel(locale, group.name)}</option>)}
              </select>
            </label>
            <button className={buttonClass("secondary", "sm", "h-8")}>{es ? "Filtrar" : "Filter"}</button>
          </form>
          <TimeRangeSelector current={range} basePath={href()} label={es ? "Periodo de la tabla" : "Table period"} wrap />
        </div>

        {rows.length > 0 ? <Table caption={es ? "Valores del sector" : "Sector securities"} className="max-lg:[&_table]:table-fixed">
          <THead><tr>
            <Th className="px-1.5 tracking-normal sm:px-2">{es ? "Empresa" : "Company"}</Th>
            <Th className="hidden lg:table-cell">{es ? "Industria" : "Industry"}</Th>
            {sortHeader("price", es ? "Precio" : "Price")}
            {sortHeader("change", range)}
            {sortHeader("marketCap", es ? "Cap. bursátil" : "Mkt cap")}
          </tr></THead>
          <tbody>{rows.slice(start, start + PAGE_SIZE).map(({ ticker, summary, snapshot }) => (
            <Tr key={summary.securityId}>
              <Td className="px-1.5 py-1.5 whitespace-normal sm:px-2">
                <Link href={companyPath(ticker)} className="group flex min-w-0 flex-col gap-x-2 leading-tight sm:flex-row sm:items-baseline">
                  <span className="font-mono text-xs font-semibold text-link group-hover:underline">{ticker}</span>
                  <span className="text-[11px] break-words text-fg-secondary sm:text-xs">{summary.companyName}</span>
                </Link>
              </Td>
              <Td className="hidden max-w-72 py-1.5 whitespace-normal text-fg-muted lg:table-cell">{summary.classification ? classificationLabel(locale, summary.classification.industry.name) : "—"}</Td>
              <Td numeric className="px-1.5 text-[11px] max-lg:whitespace-normal max-lg:[overflow-wrap:anywhere] sm:px-2 sm:text-xs">{formatPrice(snapshot?.price, summary.currency, locale)}</Td>
              <Td numeric className="px-1.5 sm:px-2"><PerformanceBadge value={snapshot?.returns[range]} className="text-[11px] sm:text-xs" /></Td>
              <Td numeric className="px-1.5 text-[11px] max-lg:whitespace-normal max-lg:[overflow-wrap:anywhere] sm:px-2 sm:text-xs">{formatCompact(snapshot?.marketCap, summary.currency, locale)}</Td>
            </Tr>
          ))}</tbody>
        </Table> : <EmptyState compact title={es ? "Sin valores para mostrar" : "No securities to show"} />}

        {pages > 1 && <nav aria-label={es ? "Páginas de empresas" : "Company pages"} className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs">
          <span className="text-fg-muted">{start + 1}–{Math.min(start + PAGE_SIZE, rows.length)} / {rows.length}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={href({ page: page - 1 })} scroll={false} prefetch={false} className={buttonClass("ghost", "sm")}>{es ? "Anterior" : "Previous"}</Link>}
            {page < pages && <Link href={href({ page: page + 1 })} scroll={false} prefetch={false} className={buttonClass("ghost", "sm")}>{es ? "Siguiente" : "Next"}</Link>}
          </div>
        </nav>}
      </Panel>
      {data.rows.length > 0 && <DetailGroup label={es ? "Rankings del sector" : "Sector rankings"}>
        <div className="grid min-w-0 gap-2 lg:grid-cols-2 xl:grid-cols-3">
          {data.rankings.map((ranking) => <RankingTable key={ranking.definition.id} ranking={ranking} provenance={data.provenance} showSector={false} locale={locale} />)}
        </div>
      </DetailGroup>}
    </>
  );
}
