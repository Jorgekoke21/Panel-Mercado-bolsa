"use client";

import { useState } from "react";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { EmptyState } from "@/components/states/empty-state";
import { formatInteger } from "@/lib/format";
import { getMessages, type Locale } from "@/i18n/messages";
import { RankingGrid, sortRankingEntries, type RankingSort, type RankingView } from "./ranking-grid";

function normalizeSearch(value: string, locale: Locale) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase(locale);
}

interface RankingControlsProps {
  view: RankingView;
  locale: Locale;
  sectorOptions?: readonly (readonly [slug: string, name: string])[];
}

export function RankingControls({ view, locale, sectorOptions }: RankingControlsProps) {
  const es = locale === "es";
  const messages = getMessages(locale);
  const [order, setOrder] = useState<RankingSort | null>(null);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [pageSize, setPageSize] = useState(25);
  const [requestedPage, setRequestedPage] = useState(1);
  const sort = order ?? view.defaultSort;
  const term = normalizeSearch(query.trim(), locale);
  const matching = view.rows.filter((row) =>
    (!sector || row.sector?.slug === sector)
    && (!term || normalizeSearch(row.ticker, locale).includes(term) || normalizeSearch(row.name, locale).includes(term)),
  );
  const sorted = order ? sortRankingEntries(matching, order) : matching;
  const lastPage = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(requestedPage, lastPage);
  const start = (page - 1) * pageSize;
  const visible = sectorOptions ? sorted.slice(start, start + pageSize) : sorted;
  const formatCount = (number: number) => formatInteger(number, locale);

  function changeSort(column: RankingSort["column"]) {
    const direction = sort.column === column
      ? sort.direction === "asc" ? "desc" : "asc"
      : column === view.defaultSort.column ? view.defaultSort.direction : column === "position" ? "asc" : "desc";
    setOrder({ column, direction });
    setRequestedPage(1);
  }

  return (
    <>
      {sectorOptions && (
        <div className="grid grid-cols-2 items-end gap-2 border-b border-border px-3 py-3 sm:flex sm:flex-wrap sm:gap-3">
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-fg-secondary">
            {es ? "Buscar valores" : "Search securities"}
            <input
              type="search"
              placeholder={es ? "Ticker o empresa" : "Ticker or company"}
              className={`${inputClass} min-w-0`}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setRequestedPage(1);
              }}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-fg-secondary">
            {messages.common.sector}
            <select
              className={`${inputClass} min-w-0`}
              value={sector}
              onChange={(event) => {
                setSector(event.target.value);
                setRequestedPage(1);
              }}
            >
              <option value="">{messages.states.allSectors}</option>
              {sectorOptions.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </label>
          {(query || sector) && (
            <button
              type="button"
              className={buttonClass("ghost", "sm", "h-8 justify-self-start")}
              onClick={() => {
                setQuery("");
                setSector("");
                setRequestedPage(1);
              }}
            >
              {es ? "Limpiar filtros" : "Clear filters"}
            </button>
          )}
        </div>
      )}

      {visible.length > 0 ? (
        <RankingGrid view={view} rows={visible} locale={locale} sort={sort} onSort={changeSort} showName={Boolean(sectorOptions)} />
      ) : (
        <EmptyState compact title={messages.market.noSecuritiesMatch} />
      )}

      {sectorOptions && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-2">
          <span className="text-xs text-fg-secondary" aria-live="polite">
            {visible.length > 0
              ? (es ? "Mostrando " : "Showing ") + formatCount(start + 1) + "–" + formatCount(start + visible.length) + (es ? " de " : " of ") + formatCount(sorted.length)
              : es ? "0 resultados" : "0 results"}
          </span>
          <nav aria-label={messages.states.pagination} className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-fg-secondary">
              {es ? "Filas por página" : "Rows per page"}
              <select
                className={inputClass}
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setRequestedPage(1);
                }}
              >
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
            </label>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setRequestedPage(page - 1)} disabled={page <= 1}>
              {es ? "Anterior" : "Previous"}
            </button>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setRequestedPage(page + 1)} disabled={page >= lastPage}>
              {es ? "Siguiente" : "Next"}
            </button>
          </nav>
        </div>
      )}
    </>
  );
}
