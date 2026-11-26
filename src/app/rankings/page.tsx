import type { Metadata } from "next";
import Link from "next/link";
import { RankingControls } from "@/components/market/ranking-controls";
import { classifyRanking } from "@/components/market/ranking-grid";
import { TimeRangeSelector } from "@/components/market/time-range-selector";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { dashboardRankings } from "@/config/rankings";
import { PRIMARY_UNIVERSE } from "@/config/universe";
import { getRepositories } from "@/data/registry";
import { parseTimeRange } from "@/domain/time-range";
import { classificationLabel } from "@/i18n/classification";
import { rankingTitle } from "@/i18n/domain";
import { getServerMessages } from "@/i18n/server";
import { rankRows } from "@/lib/calculations/ranking";
import { rankingsPath, withRange } from "@/lib/routes";
import { getDashboardMarketRows } from "@/services/dashboard";

export const metadata: Metadata = { title: "Rankings" };

export default async function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  const [query, { locale }, { rows, provenance }] = await Promise.all([
    searchParams,
    getServerMessages(),
    getDashboardMarketRows(getRepositories()),
  ]);
  const range = parseTimeRange(query.range);
  const panelRange = parseTimeRange(query.panelRange, range);
  const choices = dashboardRankings(range, rows.length);
  const definition = choices.find(({ id }) => id === query.ranking) ?? choices[0];
  const view = classifyRanking({ definition, rows: rankRows(rows, definition) }, locale, true);
  const sectors = new Map(rows.flatMap(({ summary }) => {
    const sector = summary.classification?.sector;
    return sector ? [[sector.slug, classificationLabel(locale, sector.name)] as const] : [];
  }));
  const sectorOptions = [...sectors].sort((a, b) => a[1].localeCompare(b[1], locale));
  const isPeriodRanking = definition.id === "top-gainers" || definition.id === "top-losers";
  const es = locale === "es";

  return (
    <div className="flex min-w-0 flex-col gap-3 p-3 lg:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold text-fg">{es ? "Rankings del " : "Rankings for "}{PRIMARY_UNIVERSE.label}</h1>
        <Link href={withRange("/", panelRange) + "#rankings"} className={buttonClass("secondary", "sm")}>
          {es ? "Volver al panel" : "Back to dashboard"}
        </Link>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-card border-2 border-border-brand bg-surface px-3 py-2.5">
        <form action="/rankings" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="range" value={range} />
          <input type="hidden" name="panelRange" value={panelRange} />
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-fg-secondary">
            Ranking
            <select key={definition.id} name="ranking" defaultValue={definition.id} className={inputClass}>
              {choices.map((choice) => (
                <option key={choice.id} value={choice.id}>{rankingTitle(locale, choice.id, range)?.title ?? choice.title}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={buttonClass("ghost", "sm", "h-8")}>{es ? "Aplicar" : "Apply"}</button>
        </form>
        {isPeriodRanking ? (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="text-xs font-semibold text-fg-secondary">{es ? "Periodo del ranking" : "Ranking period"}</span>
            <TimeRangeSelector current={range} basePath={rankingsPath(definition.id, range, panelRange)} label={es ? "Periodo del ranking" : "Ranking period"} wrap />
          </div>
        ) : <span className="text-xs font-semibold text-fg-secondary">{es ? "Datos del último cierre" : "Latest close data"}</span>}
      </div>
      <Panel title={view.title} subtitle={view.description} actions={<DataProvenanceBadge provenance={provenance} />}>
        <RankingControls key={definition.id} view={view} locale={locale} sectorOptions={sectorOptions} />
      </Panel>
    </div>
  );
}
