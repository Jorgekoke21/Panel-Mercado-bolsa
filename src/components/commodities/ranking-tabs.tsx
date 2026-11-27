"use client";
import { useState } from "react";
import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { segmentGroupClass, segmentItemClass } from "@/components/ui/styles";
import { commodityCopy, commodityName } from "@/i18n/commodities";
import { useI18n } from "@/i18n/provider";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import type { CommodityView } from "@/services/commodities";
const tabs = ["performance", "volatilityTab", "rsi", "weeks52"] as const;
type Tab = typeof tabs[number];
export type RankingEntry = { slug: string; frequency?: "daily" | "monthly"; asOf: string; metrics: Pick<CommodityView["metrics"], "returns" | "volatility" | "rsi" | "close" | "high52w" | "low52w"> };
export function RankingTabs({ views }: { views: RankingEntry[] }) {
  const { locale } = useI18n(), c = commodityCopy(locale);
  const [active, setActive] = useState<Tab>("performance");
  const daily = views.filter((v) => v.frequency === "daily");
  const asOf = daily.map((v) => v.asOf).sort().at(-1);
  const comparable = daily.filter((v) => v.asOf === asOf);
  const definitions: { label: string; value: (v: RankingEntry) => number | null; descending: boolean; percent?: boolean; accept?: (n: number) => boolean; noMatches?: string }[] = active === "performance" ? [
    { label: c.gainers + " · 1D", value: (v) => v.metrics.returns["1D"], descending: true, percent: true, accept: (n) => n > 0, noMatches: c.noGainers },
    { label: c.losers + " · 1D", value: (v) => v.metrics.returns["1D"], descending: false, percent: true, accept: (n) => n < 0, noMatches: c.noLosers },
  ] : active === "volatilityTab" ? [{ label: c.volatile, value: (v) => v.metrics.volatility, descending: true, percent: true }] : active === "rsi" ? [
    { label: c.rsiHigh, value: (v) => v.metrics.rsi, descending: true }, { label: c.rsiLow, value: (v) => v.metrics.rsi, descending: false },
  ] : [
    { label: c.nearHigh, value: (v) => v.metrics.high52w && v.metrics.close !== null ? v.metrics.close / v.metrics.high52w - 1 : null, descending: true, percent: true },
    { label: c.nearLow, value: (v) => v.metrics.low52w && v.metrics.close !== null ? v.metrics.close / v.metrics.low52w - 1 : null, descending: false, percent: true },
  ];
  return <Panel title={c.ranking} subtitle={asOf ? `${formatDate(asOf, locale)} · ${comparable.length} ${c.compared}` : undefined} tone="technical" actions={<Badge variant="synthetic">{c.calculated}</Badge>}><div className="p-3"><div role="tablist" aria-label={c.ranking} className={`${segmentGroupClass} max-w-full overflow-x-auto`}>{tabs.map((tab) => <button key={tab} id={`rank-${tab}`} role="tab" tabIndex={active === tab ? 0 : -1} aria-selected={active === tab} onKeyDown={(event) => { const index = tabs.indexOf(tab); const next = event.key === "ArrowRight" ? (index + 1) % tabs.length : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null; if (next !== null) { event.preventDefault(); setActive(tabs[next]!); document.getElementById(`rank-${tabs[next]}`)?.focus(); } }} aria-controls="ranking-panel" className={`${segmentItemClass(active === tab)} shrink-0`} onClick={() => setActive(tab)}>{tab === "rsi" ? "RSI" : c[tab]}</button>)}</div><div id="ranking-panel" role="tabpanel" aria-labelledby={`rank-${active}`} className="mt-3 grid gap-3 sm:grid-cols-2">{definitions.map((d) => { const available = comparable.map((v) => ({ v, value: d.value(v) })).filter((e): e is { v: RankingEntry; value: number } => e.value !== null && Number.isFinite(e.value)); const entries = available.filter((e) => !d.accept || d.accept(e.value)).sort((a, b) => (d.descending ? -1 : 1) * (a.value - b.value)).slice(0, 3); return <div key={d.label}><h3 className="text-[11px] font-bold">{d.label}</h3>{entries.length ? <ul className="mt-1 divide-y divide-border">{entries.map(({ v, value }) => <li key={v.slug} className="flex justify-between gap-2 py-1.5 text-xs"><Link className="text-link" href={`/commodity/${v.slug}`}>{commodityName(locale, v.slug)}</Link><span className="tabular-nums">{d.percent ? formatPercent(value, { digits: 2, signed: true }, locale) : formatNumber(value, 1, locale)}</span></li>)}</ul> : <p className="mt-2 text-xs text-fg-muted">{available.length && d.noMatches ? d.noMatches : c.emptyRanking}</p>}</div>; })}</div></div></Panel>;
}
