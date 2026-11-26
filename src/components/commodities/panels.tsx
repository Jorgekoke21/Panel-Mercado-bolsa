import Link from "next/link";
import { Cable, Coins, Flame, Droplets, Pickaxe, Network } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { Sparkline } from "@/components/market/sparkline";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { COMMODITY_PERIODS } from "@/domain/commodities";
import { commodityCopy, commodityName, familyName } from "@/i18n/commodities";
import type { Locale } from "@/i18n/messages";
import { classificationLabel } from "@/i18n/classification";
import { horizonLabel, mechanismLabel } from "@/i18n/domain";
import { formatNumber, formatPercent } from "@/lib/format";
import type { CommodityView, getCommodityRelations } from "@/services/commodities";
import type { Relation } from "@/knowledge/types";
import { commodityRationale } from "@/i18n/commodity-relations";
import { isStale } from "@/domain/provenance";
import { COMMODITY_BY_CODE } from "@/knowledge/commodities";
import { commodityHref } from "@/commodities/catalog";

const ICONS = { gold: Coins, silver: Coins, wti: Droplets, brent: Droplets, "natural-gas": Flame, copper: Cable, uranium: Pickaxe, lithium: Pickaxe };
export function CommodityIcon({ slug }: { slug: string }) { const Icon = ICONS[slug as keyof typeof ICONS] ?? Pickaxe; return <Icon className="h-5 w-5 shrink-0" aria-hidden />; }
export function CommodityProvenance({ view, locale }: { view: CommodityView; locale: Locale }) {
  const c = commodityCopy(locale), s = view.series;
  return <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-fg-muted"><Badge variant={view.status === "REAL" ? "official" : view.status === "PARTIAL" ? "warning" : "neutral"}>{view.status}</Badge>
    {s ? <><span>{s.provenance.sourceLabel} · {s.provenance.asOf}</span><span>{s.instrument.frequency === "daily" ? c.daily : c.monthly}</span>{isStale(s.provenance, new Date(), (s.instrument.frequency === "monthly" ? 62 : 4) * 86400000) ? <Badge variant="warning">{c.stale}</Badge> : null}</> : <span>{c.missing}</span>}
  </div>;
}
export function CommodityCard({ view, locale }: { view: CommodityView; locale: Locale }) {
  const c = commodityCopy(locale), s = view.series, i = s?.instrument;
  const period = i?.frequency === "monthly" ? "1M" : "1D";
  return <article className="min-w-0 rounded-card border-2 border-border-brand bg-surface p-3">
    <div className="flex items-center gap-2"><CommodityIcon slug={view.commodity.slug} /><Link className="font-display text-[17px] font-bold hover:text-link" href={`/commodity/${view.commodity.slug}`}>{commodityName(locale, view.commodity.slug)}</Link></div>
    <p className="mt-1 truncate text-[10px] text-fg-muted" title={i?.name}>{i ? `${i.provider === "eia" ? "EIA" : "World Bank"} · ${i.providerSymbol} · ${c.types[i.instrumentType]}` : c.missing}</p>
    <p className="mt-2 text-[10px] text-fg-muted">{i ? i.frequency === "monthly" ? c.monthlyLatest : c.dailyLatest : c.price}</p>
    <div className="flex flex-wrap items-baseline gap-x-2"><span className="font-display text-2xl font-bold tabular-nums">{formatNumber(view.metrics.close, 2, locale)}</span><span className="text-[10px] text-fg-muted" title={c.unitHelp}>{i ? `${i.currency} / ${c.units[i.priceUnit]}` : "—"}</span></div>
    <div className="mt-2 flex items-center justify-between gap-2 text-xs">{i ? <span><PerformanceBadge value={view.metrics.returns[period]} label={period} /> <span className="text-[10px] text-fg-muted">{period}</span></span> : <span className="text-fg-muted">{c.missing}</span>}<Sparkline className="shrink-0" values={s?.observations.slice(-30).map((b) => b.close) ?? []} /></div>
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border pt-2 text-[9px] text-fg-muted"><Badge variant={view.status === "REAL" ? "official" : view.status === "PARTIAL" ? "warning" : "neutral"}>{view.status}</Badge>{i && <span>{i.frequency === "monthly" ? (locale === "es" ? "Mensual" : "Monthly") : (locale === "es" ? "Diaria · con retraso" : "Daily · delayed")} · {view.metrics.asOf}</span>}</div>
  </article>;
}
export function PerformanceMatrix({ views, locale, availableOnly = false }: { views: CommodityView[]; locale: Locale; availableOnly?: boolean }) {
  const c = commodityCopy(locale);
  const periods = availableOnly ? COMMODITY_PERIODS.filter((p) => views.some((v) => v.metrics.returns[p] !== null)) : COMMODITY_PERIODS;
  if (!periods.length) return <Panel title={c.matrix} tone="technical"><p className="p-3 text-xs text-fg-muted">{c.missing}</p></Panel>;
  return <Panel title={c.matrix} tone="technical" actions={<Badge variant="synthetic">{c.calculated}</Badge>}><Table caption={c.matrix}><THead><Tr><Th>{c.title}</Th><Th>{c.frequency}</Th>{periods.map((p) => <Th key={p} numeric>{p}</Th>)}</Tr></THead><tbody>{views.map((v) => <Tr key={v.commodity.slug}><Td><Link className="font-semibold hover:text-link" href={`/commodity/${v.commodity.slug}`}>{commodityName(locale, v.commodity.slug)}</Link></Td><Td>{v.series ? v.series.instrument.frequency === "daily" ? c.daily : c.monthly : c.missing}</Td>{periods.map((p) => <Td key={p} numeric><PerformanceBadge value={v.metrics.returns[p]} label={p} /></Td>)}</Tr>)}</tbody></Table></Panel>;
}
export function CommodityMap({ views, locale }: { views: CommodityView[]; locale: Locale }) {
  const c = commodityCopy(locale);
  return <Panel title={c.map} subtitle={c.equal} surface="data" tone="market"><div className="grid grid-cols-2 gap-2 p-3 lg:grid-cols-4">{views.map((v) => <Link key={v.commodity.slug} href={`/commodity/${v.commodity.slug}`} className="flex min-h-28 min-w-0 flex-col justify-between rounded-ctl border-2 border-border-strong bg-surface p-3 hover:border-accent"><span className="text-[10px] text-fg-muted">{familyName(locale, v.commodity.family)}</span><span className="font-bold">{commodityName(locale, v.commodity.slug)}</span><div className="flex flex-wrap justify-between gap-1 text-xs"><PerformanceBadge value={v.metrics.returns[v.series?.instrument.frequency === "monthly" ? "1M" : "1D"]} /><span>{v.series?.instrument.frequency === "monthly" ? "1M" : "1D"} · {v.status}</span></div></Link>)}</div></Panel>;
}
export function CommodityRankings({ views, locale }: { views: CommodityView[]; locale: Locale }) {
  const c = commodityCopy(locale);
  const daily = views.filter((v) => v.series?.instrument.frequency === "daily");
  const definitions: { label: string; value: (v: CommodityView) => number | null; descending: boolean; percent?: boolean; accept?: (value: number) => boolean }[] = [
    { label: c.gainers, value: (v) => v.metrics.returns["1D"], descending: true, percent: true, accept: (n) => n > 0 },
    { label: c.losers, value: (v) => v.metrics.returns["1D"], descending: false, percent: true, accept: (n) => n < 0 },
    { label: c.volatile, value: (v) => v.metrics.volatility, descending: true, percent: true },
    { label: c.rsiHigh, value: (v) => v.metrics.rsi, descending: true }, { label: c.rsiLow, value: (v) => v.metrics.rsi, descending: false },
    { label: c.nearHigh, value: (v) => v.metrics.high52w && v.metrics.close !== null ? v.metrics.close / v.metrics.high52w - 1 : null, descending: true, percent: true },
    { label: c.nearLow, value: (v) => v.metrics.low52w && v.metrics.close !== null ? v.metrics.close / v.metrics.low52w - 1 : null, descending: false, percent: true },
  ];
  return <Panel title={c.ranking} tone="technical" actions={<Badge variant="synthetic">{c.calculated}</Badge>}><div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-4">{definitions.map((d) => {
    const entries = daily.map((v) => ({ v, value: d.value(v) })).filter((e): e is { v: CommodityView; value: number } => e.value !== null && Number.isFinite(e.value) && (!d.accept || d.accept(e.value))).sort((a, b) => (d.descending ? -1 : 1) * (a.value - b.value)).slice(0, 3);
    return <div key={d.label}><h3 className="mb-1 text-xs font-bold">{d.label}</h3>{entries.length ? <ul className="divide-y divide-border">{entries.map(({ v, value }) => <li key={v.commodity.slug} className="flex justify-between gap-2 py-1 text-xs"><Link href={`/commodity/${v.commodity.slug}`} className="hover:text-link">{commodityName(locale, v.commodity.slug)}</Link><span className="tabular-nums">{d.percent ? formatPercent(value, { digits: 2, signed: true }, locale) : formatNumber(value, 1, locale)}</span></li>)}</ul> : <p className="text-xs text-fg-muted">{c.emptyRanking}</p>}</div>;
  })}</div></Panel>;
}
export function RelationEvidence({ relation, locale }: { relation: Relation; locale: Locale }) {
  const c = commodityCopy(locale);
  return <><p className="text-xs text-fg-secondary">{commodityRationale(locale, relation)}</p><div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-fg-muted"><span>{c.mechanism}: {mechanismLabel(locale, relation.mechanism ?? "")}</span><span>{horizonLabel(locale, relation.horizon)}</span><span>{c.confidence}: {Math.round(relation.confidence * 100)}%</span><span>{c.reviewed}: {relation.reviewedAt}</span><span>{c.evidence}: {relation.evidence.kind === "classification" ? c.sectoral : relation.evidence.kind === "economic_mechanism" ? c.inferred : c.sourceBased}</span>{relation.evidence.url ? <a className="text-link" href={relation.evidence.url} target="_blank" rel="noreferrer">{relation.evidence.ref ?? c.source}</a> : null}</div></>;
}
export function CommodityRelations({ data, locale, global = false }: { data: Awaited<ReturnType<typeof getCommodityRelations>>; locale: Locale; global?: boolean }) {
  const c = commodityCopy(locale);
  const commodityLink = (node: string) => { const code = node.slice(10); return <Link href={commodityHref(code) ?? "/commodities"} className="text-xs text-link">{classificationLabel(locale, COMMODITY_BY_CODE.get(code)?.name ?? code)}</Link>; };
  return <div className="grid min-w-0 gap-3 xl:grid-cols-2"><Panel title={<span className="flex items-center gap-2"><Network className="h-4 w-4" aria-hidden />{global ? c.drivers : c.moves}</span>} tone="ai" actions={<Badge variant="inferred">{c.inferred}</Badge>}><p className="border-b border-border p-3 text-xs text-fg-muted">{c.caveat}</p><ul className="divide-y divide-border">{data.drivers.length ? data.drivers.map(({ relation: r, label, href }) => <li key={r.id} className="space-y-1 p-3"><div className="flex flex-wrap items-center gap-2"><Link href={href ?? "/news"} className="text-xs font-bold text-link">{classificationLabel(locale, label)}</Link><span className="text-fg-muted">→</span>{commodityLink(r.to)}<Badge variant="inferred" title={c.relationHelp}>{c.potential} {r.sign > 0 ? "+" : r.sign < 0 ? "−" : "±"}</Badge></div><RelationEvidence relation={r} locale={locale} /></li>) : <li className="p-3 text-xs text-fg-muted">{c.noRelations}</li>}</ul></Panel>
    <Panel title={c.sectors} tone="market" actions={<Badge variant="inferred">{c.inferred}</Badge>}><ul className="divide-y divide-border">{data.groups.length ? data.groups.map(({ relation: r, label, href }) => <li key={r.id} className="space-y-1 p-3"><div className="flex flex-wrap items-center gap-2">{commodityLink(r.from)}<span className="text-fg-muted">→</span><Link href={href ?? "/sectors"} className="text-xs font-bold text-link">{classificationLabel(locale, label)}</Link></div><RelationEvidence relation={r} locale={locale} /></li>) : <li className="p-3 text-xs text-fg-muted">{c.noRelations}</li>}</ul></Panel>
    {data.driverPaths.length ? <Panel title={locale === "es" ? "Cadenas de mecanismos" : "Mechanism chains"} tone="ai" className="xl:col-span-2" actions={<Badge variant="inferred">{c.inferred}</Badge>}><p className="border-b border-border p-3 text-xs text-fg-muted">{c.caveat}</p><ul className="divide-y divide-border">{data.driverPaths.map((path) => <li key={path.relations.map((r) => r.id).join("/")} className="space-y-2 p-3"><p className="text-xs font-bold">{path.labels.map((label) => classificationLabel(locale, label)).join(" → ")}</p>{path.relations.map((r) => <RelationEvidence key={r.id} relation={r} locale={locale} />)}</li>)}</ul></Panel> : null}
    {!global ? <Panel title={c.companies} tone="market" className="xl:col-span-2"><p className="border-b border-border p-3 text-xs text-fg-muted">{c.relationHelp}</p><div className="grid divide-border sm:grid-cols-2 lg:grid-cols-3">{data.companies.length ? data.companies.map((company) => <div key={company.id} className="space-y-1 border-b border-border p-3"><Link href={company.href} className="text-xs font-bold text-link">{company.ticker} · {company.name}</Link><div><Badge variant={company.documented ? "official" : "inferred"}>{company.documented ? c.documented : c.sectoral}</Badge></div><RelationEvidence relation={company.relation} locale={locale} /></div>) : <p className="p-3 text-xs text-fg-muted">{c.noRelations}</p>}</div></Panel> : null}
  </div>;
}
