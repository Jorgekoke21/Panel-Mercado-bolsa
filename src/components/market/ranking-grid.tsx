import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import type { RankingColumn, RankingDirection } from "@/domain/ranking";
import type { TimeRange } from "@/domain/time-range";
import { classificationLabel } from "@/i18n/classification";
import { rankingTitle, timeRangeLabel } from "@/i18n/domain";
import { formatCompact, formatNumber, formatPrice, formatRatio } from "@/lib/format";
import { getMessages, type Locale } from "@/i18n/messages";
import type { RankingResult } from "@/services/market-rows";
import { PerformanceBadge } from "./performance-badge";
import { TickerCell } from "./ticker-cell";

type Column = RankingColumn | "dollarVolume";
type SortColumn = Column | "position";

export type RankingSort = { column: SortColumn; direction: RankingDirection };

export interface RankingEntry {
  position: number;
  ticker: string;
  name: string;
  currency: string;
  sector: { slug: string; name: string } | null;
  values: Record<Column, number | null>;
}

export interface RankingView {
  title: string;
  description: string;
  returnRange: TimeRange;
  columns: Column[];
  defaultSort: RankingSort;
  rows: RankingEntry[];
}

export function classifyRanking({ definition, rows }: RankingResult, locale: Locale, showTradedValue: boolean): RankingView {
  const returnRange = definition.metric.kind === "return" ? definition.metric.range : "1D";
  const localized = rankingTitle(locale, definition.id, returnRange) ?? definition;
  const usesTradedValue = showTradedValue && definition.metric.kind === "dollarVolume";
  const columns: Column[] = usesTradedValue ? ["price", "dollarVolume"] : definition.columns;
  const defaultColumn = columns.find((column) => column === definition.metric.kind);
  const defaultSort: RankingSort = defaultColumn
    ? { column: defaultColumn, direction: definition.direction }
    : { column: "position", direction: "asc" };

  return {
    title: localized.title,
    description: usesTradedValue
      ? (locale === "es" ? "Volumen × precio del último cierre" : "Last session’s volume × closing price")
      : localized.description,
    returnRange,
    columns,
    defaultSort,
    rows: rows.map(({ row, metricValue }, index) => {
      const { snapshot, summary } = row;
      const sector = summary.classification?.sector;
      return {
        position: index + 1,
        ticker: row.ticker,
        name: summary.companyName,
        currency: summary.currency,
        sector: sector ? { slug: sector.slug, name: classificationLabel(locale, sector.name) } : null,
        values: {
          price: snapshot?.price ?? null,
          return: snapshot?.returns[returnRange] ?? null,
          volume: snapshot?.volume ?? null,
          dollarVolume: usesTradedValue ? metricValue : null,
          relativeVolume: snapshot?.relativeVolume ?? null,
          rsi14: snapshot?.rsi14 ?? null,
          marketCap: snapshot?.marketCap ?? null,
        },
      };
    }),
  };
}

export function sortRankingEntries(rows: readonly RankingEntry[], { column, direction }: RankingSort): RankingEntry[] {
  const multiplier = direction === "asc" ? 1 : -1;
  const value = (row: RankingEntry) => column === "position" ? row.position : row.values[column];
  return [...rows].sort((a, b) => {
    const first = value(a);
    const second = value(b);
    if (first === null) return second === null ? a.position - b.position : 1;
    if (second === null) return -1;
    return multiplier * (first - second) || a.position - b.position;
  });
}

function Value({ row, column, range, locale }: { row: RankingEntry; column: Column; range: TimeRange; locale: Locale }) {
  const value = row.values[column];
  switch (column) {
    case "price": return formatPrice(value, row.currency, locale);
    case "return": return <PerformanceBadge value={value} label={timeRangeLabel(locale, range)} />;
    case "volume": return formatCompact(value, null, locale);
    case "dollarVolume":
    case "marketCap": return formatCompact(value, row.currency, locale);
    case "relativeVolume": return formatRatio(value, 2, locale);
    case "rsi14": return formatNumber(value, 1, locale);
  }
}

interface RankingGridProps {
  view: RankingView;
  rows: readonly RankingEntry[];
  locale: Locale;
  showSector?: boolean;
  showName?: boolean;
  sort?: RankingSort;
  onSort?: (column: SortColumn) => void;
}

export function RankingGrid({ view, rows, locale, showSector = true, showName, sort, onSort }: RankingGridProps) {
  const messages = getMessages(locale);
  const isSpanish = locale === "es";
  const labels: Record<SortColumn, string> = {
    position: "#",
    price: messages.market.price,
    return: (isSpanish ? "Variación " : "Change ") + view.returnRange,
    volume: messages.market.volume,
    dollarVolume: isSpanish ? "Importe est." : "Est. traded value",
    relativeVolume: isSpanish ? "Vol. rel." : "Rel vol",
    rsi14: "RSI 14",
    marketCap: isSpanish ? "Cap. bursátil" : "Mkt cap",
  };

  function heading(column: SortColumn) {
    const currentOrder = sort?.column === column ? sort.direction : undefined;
    const Icon = currentOrder === "asc" ? ArrowUp : currentOrder === "desc" ? ArrowDown : ChevronsUpDown;
    return (
      <Th key={column} numeric={column !== "position"} aria-sort={currentOrder === "asc" ? "ascending" : currentOrder === "desc" ? "descending" : undefined}>
        {onSort ? (
          <button
            type="button"
            onClick={() => onSort(column)}
            className="inline-flex min-h-7 items-center gap-1 rounded-chip uppercase hover:text-fg focus-visible:outline-2 focus-visible:outline-link"
            aria-label={column === "position" ? (isSpanish ? "Ordenar por posición del ranking" : "Sort by rank") : undefined}
          >
            {labels[column]} <Icon className="size-3" aria-hidden />
          </button>
        ) : labels[column]}
      </Th>
    );
  }

  return (
    <Table caption={view.title}>
      <THead>
        <tr>
          {heading("position")}
          <Th>{showName ? messages.common.company : messages.market.symbol}</Th>
          {showSector && <Th className="hidden sm:table-cell">{messages.common.sector}</Th>}
          {view.columns.map(heading)}
        </tr>
      </THead>
      <tbody>
        {rows.map((row) => (
          <Tr key={row.ticker}>
            <Td className="text-fg-muted">{row.position}</Td>
            <Td>
              <TickerCell ticker={row.ticker} name={row.name} showName={showName ?? false} className={showName ? "max-sm:[&>span:nth-child(2)]:sr-only" : undefined} />
            </Td>
            {showSector && <Td className="hidden max-w-28 truncate text-fg-muted sm:table-cell" title={row.sector?.name}>{row.sector?.name ?? "—"}</Td>}
            {view.columns.map((column) => (
              <Td key={column} numeric><Value row={row} column={column} range={view.returnRange} locale={locale} /></Td>
            ))}
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
