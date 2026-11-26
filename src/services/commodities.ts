import { COMMODITY_CATALOG } from "@/commodities/catalog";
import { commodityMetrics } from "@/commodities/metrics";
import type { CommodityRecord } from "@/domain/commodities";
import type { NodeKey, Relation } from "@/knowledge/types";
import type { Repositories } from "./market-rows";
import { getNewsWebContext } from "./news-context";

export type CommodityView = CommodityRecord & { metrics: ReturnType<typeof commodityMetrics> };
export async function getCommodityViews(repos: Repositories): Promise<CommodityView[]> {
  const records = repos.commodities ? await repos.commodities.list() : COMMODITY_CATALOG.map((commodity) => ({ commodity, series: null, status: "MISSING" as const }));
  return records.map((r) => ({ ...r, metrics: commodityMetrics(r.series) }));
}
export async function getCommodityRelations(repos: Repositories, nodes: readonly NodeKey[]) {
  const ctx = await getNewsWebContext(repos);
  const set = new Set<string>(nodes);
  const relationships = ctx.graph.relations.filter((r) => r.type === "DRIVES" && (set.has(r.from) || set.has(r.to)));
  const drivers = relationships.filter((r) => set.has(r.to));
  const driverPaths: { relations: Relation[]; labels: string[] }[] = [];
  const extend = (path: Relation[]) => {
    if (path.length >= 3) return;
    const seen = new Set(path.flatMap((r) => [r.from, r.to]));
    for (const upstream of ctx.graph.relations.filter((r) => r.type === "DRIVES" && r.to === path[0]!.from && r.from.startsWith("factor:") && !seen.has(r.from))) {
      const chain = [upstream, ...path];
      driverPaths.push({ relations: chain, labels: [ctx.label(upstream.from), ...chain.map((r) => ctx.label(r.to))] });
      extend(chain);
    }
  };
  for (const driver of drivers.filter((r) => r.from.startsWith("factor:"))) extend([driver]);
  const groups = relationships.filter((r) => set.has(r.from) && /^(sector|industry|subIndustry):/.test(r.to));
  const companies = new Map<string, { id: string; ticker: string; name: string; href: string; relation: Relation; documented: boolean }>();
  for (const r of groups) for (const id of ctx.graph.companiesUnder(r.to)) {
    const c = ctx.universe.byCompanyId.get(id);
    if (c && !companies.has(id)) companies.set(id, { id, ticker: c.primaryTicker, name: c.name, href: ctx.href(`company:${id}`)!, relation: r, documented: false });
  }
  // Only a filing/list-backed direct edge can claim company exposure. Industry membership cannot.
  for (const r of ctx.graph.relations) {
    const company = set.has(r.from) && r.to.startsWith("company:") ? r.to : set.has(r.to) && r.from.startsWith("company:") ? r.from : null;
    if (!company || !["company_filing", "official_list"].includes(r.evidence.kind)) continue;
    const c = ctx.universe.byCompanyId.get(company.slice(8));
    if (c) companies.set(c.companyId, { id: c.companyId, ticker: c.primaryTicker, name: c.name, href: ctx.href(company)!, relation: r, documented: true });
  }
  return { driverPaths, drivers: drivers.map((relation) => ({ relation, label: ctx.label(relation.from), href: ctx.href(relation.from) })), groups: groups.map((relation) => ({ relation, label: ctx.label(relation.to), href: ctx.href(relation.to) })), companies: [...companies.values()] };
}

/** Reverse traversal retains sectoral evidence instead of upgrading it to direct exposure. */
export async function getCompanyCommodityRelations(repos: Repositories, companyId: string) {
  const ctx = await getNewsWebContext(repos);
  return COMMODITY_CATALOG.filter((c) => c.nodes.some((node) => ctx.graph.outgoing(node).some((r) => ctx.graph.companiesUnder(r.to).includes(companyId))));
}
