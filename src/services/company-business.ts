import type { BusinessProfileState } from "@/domain/business";
import type { SecuritySummary } from "@/domain/reference";
import type { NodeKey } from "@/knowledge/types";
import type { Repositories } from "./market-rows";
import { getNewsWebContext } from "./news-context";

export function getCompanyBusiness(repos: Repositories, companyId: string): Promise<BusinessProfileState> {
  return repos.business?.get(companyId) ?? Promise.resolve({ profile: null, status: "pending", checkedAt: null, error: null });
}

/** Reuse curated graph relationships; never silently promote industry peers to direct competitors. */
export async function getBusinessDependencies(repos: Repositories, security: SecuritySummary) {
  const ctx = await getNewsWebContext(repos);
  const self: NodeKey = `company:${security.companyId}`;
  const c = security.classification;
  const industryNodes: NodeKey[] = c ? [`subIndustry:${c.subIndustry.code}`, `industry:${c.industry.code}`, `sector:${c.sector.code}`] : [];
  const direct = [...ctx.graph.incoming(self), ...ctx.graph.outgoing(self)].filter((r) => r.type === "SUPPLIES" || r.type === "EXPOSED_TO");
  const industry = industryNodes.flatMap((node) => ctx.graph.incoming(node).filter((r) => r.type === "DRIVES"));
  return [...new Map([...direct, ...industry].map((r) => [r.id, r])).values()].map((r) => {
    const node = r.from === self ? r.to : r.from;
    return { id: r.id, label: ctx.label(node), href: ctx.href(node), rationale: r.rationale, origin: r.origin, industry: !direct.includes(r), evidence: r.evidence, reviewedAt: r.reviewedAt };
  });
}
