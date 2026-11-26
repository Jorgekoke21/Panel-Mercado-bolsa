import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { RelationEvidence } from "./panels";
import { commodityCopy } from "@/i18n/commodities";
import { classificationLabel } from "@/i18n/classification";
import { horizonLabel, mechanismLabel } from "@/i18n/domain";
import { commodityHref } from "@/commodities/catalog";
import { COMMODITY_BY_CODE } from "@/knowledge/commodities";
import type { getCommodityRelations } from "@/services/commodities";
import type { Locale } from "@/i18n/messages";
import type { Relation } from "@/knowledge/types";

type Relations = Awaited<ReturnType<typeof getCommodityRelations>>;
const localizedLabel = (locale: Locale, label: string) => locale === "es" && label === "Geopolitical risk" ? "Riesgo geopolítico" : classificationLabel(locale, label);
const sorted = <T extends { relation: Relation }>(rows: T[]) => [...rows].sort((a, b) => b.relation.confidence - a.relation.confidence || a.relation.id.localeCompare(b.relation.id));
function CommodityTarget({ node, locale }: { node: string; locale: Locale }) {
  const code = node.slice(10);
  return <Link className="text-link hover:underline" href={commodityHref(code) ?? "/commodities"}>{classificationLabel(locale, COMMODITY_BY_CODE.get(code)?.name ?? code)}</Link>;
}
export function DriverPanel({ data, locale, compact = false, limit = 5, href, global = false }: { data: Relations; locale: Locale; compact?: boolean; limit?: number; href?: string; global?: boolean }) {
  const c = commodityCopy(locale);
  const groups = new Map<string, Relations["drivers"]>();
  for (const d of sorted(data.drivers)) groups.set(d.relation.from, [...(groups.get(d.relation.from) ?? []), d]);
  const entries = [...groups.values()].sort((a, b) => Number(b[0]!.relation.from.startsWith("factor:")) - Number(a[0]!.relation.from.startsWith("factor:")));
  const row = (drivers: Relations["drivers"]) => <li key={drivers[0]!.relation.from} className="min-w-0 space-y-1.5 p-3"><Link className="text-xs font-bold text-link" href={drivers[0]!.href ?? "/news"}>{localizedLabel(locale, drivers[0]!.label)}</Link><div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">{drivers.map(({ relation: r }) => <span key={r.id}><CommodityTarget node={r.to} locale={locale} /> <span title={c.potential} className="font-bold">{r.sign > 0 ? "+" : r.sign < 0 ? "−" : "±"}</span> · {horizonLabel(locale, r.horizon)} · {Math.round(r.confidence * 100)}%</span>)}</div>{!compact && drivers.map(({ relation }) => <details key={relation.id} open className="text-xs"><summary className="cursor-pointer text-fg-muted">{mechanismLabel(locale, relation.mechanism ?? "")} · {c.evidence}</summary><div className="pt-1"><RelationEvidence relation={relation} locale={locale} /></div></details>)}</li>;
  return <Panel title={global ? c.drivers : c.moves} tone="ai" actions={<>{href && <Link href={href} className="text-xs font-semibold text-link">{c.seeAll}</Link>}<Badge variant="inferred">{c.inferred}</Badge></>}><p className="border-b border-border px-3 py-2 text-[11px] text-fg-muted">{c.caveat}</p><ul className={`grid divide-y divide-border ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>{entries.slice(0, limit).map(row)}</ul>{!entries.length && <p className="p-3 text-xs text-fg-muted">{c.noRelations}</p>}{entries.length > limit && !href && <details className="border-t border-border"><summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-link">{c.seeAll} · {entries.length - limit} {c.additional}</summary><ul className="grid divide-y divide-border md:grid-cols-2">{entries.slice(limit).map(row)}</ul></details>}</Panel>;
}
export function SectorPanel({ data, locale, limit = 6, compact = false, href }: { data: Relations; locale: Locale; limit?: number; compact?: boolean; href?: string }) {
  const c = commodityCopy(locale);
  const groups = new Map<string, Relations["groups"]>();
  for (const g of sorted(data.groups)) groups.set(g.relation.to, [...(groups.get(g.relation.to) ?? []), g]);
  const rows = [...groups.values()];
  const row = (gs: Relations["groups"]) => <li key={gs[0]!.relation.to} className="min-w-0 border-b border-border p-2.5 text-xs"><Link className="font-semibold text-link" href={gs[0]!.href ?? "/sectors"}>{classificationLabel(locale, gs[0]!.label)}</Link><div className="mt-1 flex flex-wrap gap-2 text-[10px] text-fg-muted">{gs.map(({ relation }) => <CommodityTarget key={relation.id} node={relation.from} locale={locale} />)}</div>{!compact && gs.map(({ relation }) => <details key={relation.id} className="mt-1"><summary className="cursor-pointer text-fg-muted">{c.evidence} · {Math.round(relation.confidence * 100)}%</summary><RelationEvidence relation={relation} locale={locale} /></details>)}</li>;
  return <Panel title={c.sectors} tone="market" actions={<><Badge variant="inferred">{c.inferred}</Badge>{href && <Link href={href} className="text-xs font-semibold text-link">{c.seeAll}</Link>}</>}><ul className={`grid ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>{rows.slice(0, limit).map(row)}</ul>{!rows.length && <p className="p-3 text-xs text-fg-muted">{c.noRelations}</p>}{rows.length > limit && !href && <details><summary className="cursor-pointer p-3 text-xs font-semibold text-link">{c.moreRelations} · {rows.length - limit}</summary><ul className="grid sm:grid-cols-2">{rows.slice(limit).map(row)}</ul></details>}</Panel>;
}
export function CompanyPanel({ data, locale, compact = false, href }: { data: Relations; locale: Locale; compact?: boolean; href?: string }) {
  const c = commodityCopy(locale);
  const rows = [...data.companies].sort((a, b) => Number(b.documented) - Number(a.documented) || b.relation.confidence - a.relation.confidence || a.ticker.localeCompare(b.ticker));
  const row = (company: Relations["companies"][number]) => <li key={company.id} className="min-w-0 space-y-1 border-b border-border p-2.5 text-xs"><Link className="font-bold text-link" href={company.href}>{company.ticker} · {company.name}</Link><div><Badge variant={company.documented ? "official" : "inferred"}>{company.documented ? c.documented : c.sectoral}</Badge></div>{!compact && <details><summary className="cursor-pointer text-fg-muted">{c.evidence} · {Math.round(company.relation.confidence * 100)}%</summary><RelationEvidence relation={company.relation} locale={locale} /></details>}</li>;
  return <Panel title={c.companies} tone="market" actions={href && <Link className="text-xs font-semibold text-link" href={href}>{c.seeAll}</Link>}>
    {compact ? <ul className="grid sm:grid-cols-3">{rows.slice(0, 3).map(row)}</ul> : <div className="p-3"><p className="mb-3 text-xs text-fg-muted">{c.relationHelp}</p>{[true, false].map((documented) => { const group = rows.filter((company) => company.documented === documented); return <section key={String(documented)} className="mb-4"><h3 className="text-xs font-bold">{documented ? c.documented : c.sectoral} · {group.length}</h3>{group.length ? <><ul className="grid sm:grid-cols-2 xl:grid-cols-3">{group.slice(0, 6).map(row)}</ul>{group.length > 6 && <details><summary className="cursor-pointer py-2 text-xs font-semibold text-link">{c.moreRelations} · {group.length - 6}</summary><ul className="grid sm:grid-cols-2 xl:grid-cols-3">{group.slice(6).map(row)}</ul></details>}</> : <p className="mt-2 text-xs text-fg-muted">{c.noDocumented}</p>}</section>; })}<section><h3 className="text-xs font-bold">{c.inferred}</h3><p className="mt-2 text-xs text-fg-muted">{c.noSeparateInference}</p></section></div>}
    {compact && !rows.length && <p className="p-3 text-xs text-fg-muted">{c.noRelations}</p>}
  </Panel>;
}
export function ChainPanel({ data, locale }: { data: Relations; locale: Locale }) {
  const c = commodityCopy(locale);
  const paths = [...data.driverPaths].sort((a, b) => b.relations.length - a.relations.length);
  const renderPath = (path: Relations["driverPaths"][number]) => <li key={path.relations.map((r) => r.id).join("/")} className="space-y-2 border-t border-border p-3"><ol aria-label={c.chains} className="flex flex-wrap items-center gap-2">{path.labels.map((label, index) => <li key={`${label}-${index}`} className="flex items-center gap-2 text-xs">{index > 0 && <span aria-hidden>→</span>}<span className="rounded-ctl border-2 border-border-brand bg-surface px-2 py-1 font-semibold">{classificationLabel(locale, label)}</span></li>)}</ol><details><summary className="cursor-pointer text-xs text-link">{c.evidence}</summary><div className="space-y-2 pt-2">{path.relations.map((r) => <div key={r.id}><RelationEvidence relation={r} locale={locale} /></div>)}</div></details></li>;
  return paths.length ? <Panel title={c.chains} tone="ai" actions={<Badge variant="inferred">{c.inferred}</Badge>}><p className="p-3 text-xs text-fg-muted">{c.caveat}</p><ul>{paths.slice(0, 1).map(renderPath)}</ul>{paths.length > 1 && <details><summary className="cursor-pointer p-3 text-xs text-link">{c.seeMore} · {paths.length - 1}</summary><ul>{paths.slice(1).map(renderPath)}</ul></details>}</Panel> : null;
}
