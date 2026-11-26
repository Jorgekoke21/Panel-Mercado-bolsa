import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getRepositories } from "@/data/registry";
import { companyPath } from "@/lib/routes";
import { type CompanyHeaderData, getCompanyHeader } from "@/services/companies";
import { getCompanyMarketData } from "@/services/company-market-data";

/**
 * Carga la cabecera de la ficha una sola vez por petición (layout + pestaña comparten resultado).
 * Normaliza la URL: /company/nvda → /company/NVDA.
 */
export const loadCompanyHeader = cache(async (tickerParam: string): Promise<CompanyHeaderData> => {
  const lookup = await getCompanyHeader(getRepositories(), tickerParam, "snapshot");
  if (lookup.kind === "redirect") redirect(companyPath(lookup.ticker));
  if (lookup.kind === "not_found") notFound();
  return lookup.data;
});

export const loadCompanyWithHistory = cache(async (ticker: string): Promise<CompanyHeaderData> => {
  const header = await loadCompanyHeader(ticker);
  if (header.realMarketData || header.provenance.isDemo) return header;
  const real = await getCompanyMarketData(getRepositories(), header.security, { listingsOfIssuer: header.otherListings.length + 1 });
  if (real.kind !== "real") return header;
  return { ...header, realMarketData: real, row: { ...header.row, snapshot: real.snapshot }, provenance: real.provenance };
});
