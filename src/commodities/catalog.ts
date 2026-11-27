import type { Commodity, CommodityInstrument } from "@/domain/commodities";

export const COMMODITY_CATALOG: readonly Commodity[] = [
  { slug: "gold", canonicalSymbol: "GOLD", family: "precious", nodes: ["commodity:gold"] },
  { slug: "silver", canonicalSymbol: "SILVER", family: "precious", nodes: ["commodity:silver"] },
  { slug: "wti", canonicalSymbol: "WTI", family: "energy", nodes: ["commodity:wti", "commodity:crude_oil"] },
  { slug: "brent", canonicalSymbol: "BRENT", family: "energy", nodes: ["commodity:brent", "commodity:crude_oil"] },
  { slug: "natural-gas", canonicalSymbol: "NATURAL_GAS", family: "energy", nodes: ["commodity:natural_gas"] },
  { slug: "copper", canonicalSymbol: "COPPER", family: "industrial", nodes: ["commodity:copper"] },
  { slug: "uranium", canonicalSymbol: "URANIUM", family: "strategic", nodes: ["commodity:uranium"] },
  { slug: "lithium", canonicalSymbol: "LITHIUM", family: "strategic", nodes: ["commodity:lithium"] },
];
export const WORLD_BANK_WORKBOOK = "https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx";
export function commodityPublicationUrl(instrument: CommodityInstrument): string {
  if (instrument.provider === "world-bank") return "https://www.worldbank.org/en/research/commodity-markets";
  if (instrument.provider === "eia") return instrument.sourceUrl.toLowerCase().replace("/hist_xls/", "/hist/").replace(/\.xls$/, ".htm");
  return instrument.sourceUrl;
}
const eia = (slug: string, symbol: string, name: string, region: string, priceUnit: CommodityInstrument["priceUnit"], section: string): CommodityInstrument => ({
  id: `eia-${slug}`, commoditySlug: slug, provider: "eia", providerSymbol: symbol, name, region, priceUnit,
  instrumentType: "SPOT", currency: "USD", frequency: "daily", exchange: null, contractUnit: null,
  sourceUrl: `https://www.eia.gov/dnav/${section}/hist_xls/${symbol}d.xls`, licenseClass: "PUBLIC_DOMAIN_EIA", rolloverMethod: null,
});
const wb = (slug: string, name: string, priceUnit: CommodityInstrument["priceUnit"]): CommodityInstrument => ({
  id: `wb-${slug}-monthly`, commoditySlug: slug, provider: "world-bank", providerSymbol: name, name: `World Bank Pink Sheet · ${name} · monthly average`,
  instrumentType: "BENCHMARK", currency: "USD", priceUnit, contractUnit: null, exchange: null,
  region: slug === "copper" ? "LME" : "London", frequency: "monthly", sourceUrl: WORLD_BANK_WORKBOOK,
  licenseClass: "CC_BY_4_WORLD_BANK", rolloverMethod: null,
});
/** No ETF substitution, no silently stitched futures, no fabricated uranium/lithium instrument. */
export const COMMODITY_INSTRUMENTS: readonly CommodityInstrument[] = [
  wb("gold", "Gold", "troy_ounce"), wb("silver", "Silver", "troy_ounce"),
  eia("wti", "RWTC", "WTI Cushing spot", "Cushing, Oklahoma", "barrel", "pet"),
  eia("brent", "RBRTE", "Brent Europe spot", "Europe", "barrel", "pet"),
  eia("natural-gas", "RNGWHHD", "Henry Hub spot", "Henry Hub, Louisiana", "MMBtu", "ng"),
  wb("copper", "Copper", "metric_tonne"),
];
export function commodityHref(code: string): string | null {
  if (code === "crude_oil") return "/commodities#energy";
  const c = COMMODITY_CATALOG.find((c) => c.nodes.includes(`commodity:${code}`));
  return c ? `/commodity/${c.slug}` : null;
}
