import { classifyRanking, RankingGrid } from "./ranking-grid";
import { RankingControls } from "./ranking-controls";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { EmptyState } from "@/components/states/empty-state";
import { Panel } from "@/components/ui/panel";
import { buttonClass } from "@/components/ui/styles";
import type { Provenance } from "@/domain/provenance";
import { formatInteger } from "@/lib/format";
import type { RankingResult } from "@/services/market-rows";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/i18n/messages";
import Link from "next/link";

interface RankingTableProps {
  ranking: RankingResult;
  provenance: Provenance;
  showSector?: boolean;
  locale?: Locale;
  detailsHref?: string;
}

export function RankingTable({ ranking, provenance, showSector = true, locale = DEFAULT_LOCALE, detailsHref }: RankingTableProps) {
  const messages = getMessages(locale);
  const view = classifyRanking(ranking, locale, Boolean(detailsHref));
  const fullRankingLabel = locale === "es" ? "Ver ranking completo" : "View full ranking";

  return (
    <Panel title={view.title} subtitle={view.description} actions={<DataProvenanceBadge provenance={provenance} />} bodyClassName="flex flex-col">
      {view.rows.length === 0 ? (
        <EmptyState compact title={messages.market.noSecuritiesMatch} description={messages.market.noRankingMatches} />
      ) : detailsHref ? (
        <RankingControls view={view} locale={locale} />
      ) : (
        <RankingGrid view={view} rows={view.rows} locale={locale} showSector={showSector} />
      )}
      {detailsHref && (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <span className="text-xs text-fg-muted">
            {locale === "es" ? "Vista rápida" : "Preview"} · {formatInteger(view.rows.length, locale)}
          </span>
          <Link href={detailsHref} prefetch={false} className={buttonClass("ghost", "sm")} aria-label={`${fullRankingLabel} · ${view.title}`}>
            {fullRankingLabel}
          </Link>
        </div>
      )}
    </Panel>
  );
}
