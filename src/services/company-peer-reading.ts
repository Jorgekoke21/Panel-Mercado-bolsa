import type { CompanyHeaderData } from "@/services/companies";
import { computeRatios, type RatioId } from "@/lib/calculations/ratios";
import { computeTtm } from "@/lib/calculations/ttm";
import type { MarketRow, Repositories } from "./market-rows";

const origins = ["reported", "derived"] as const;

export async function getPeerReading(repos: Repositories, header: CompanyHeaderData, peers: readonly MarketRow[], includeDetails = false) {
  const rows = [header.row, ...peers];
  const data = await repos.fundamentals.listFundamentalSnapshots(rows.map((row) => row.summary.companyId));
  const baseline = data.get(header.security.companyId);
  const quoteDate = header.row.snapshot?.asOfDate ?? null;
  const results = await Promise.all(rows.map(async (row) => {
    const facts = data.get(row.summary.companyId);
    const period = facts?.asOfPeriodEnd ?? null;
    const comparable = Boolean(baseline?.asOfPeriodEnd && facts?.asOfPeriodEnd === baseline.asOfPeriodEnd && facts.template === baseline.template);
    const statements = comparable && period ? (await repos.fundamentals.getStatementValues(row.summary.companyId, "sec")).filter((value) => value.fiscalPeriodEnd <= period) : [];
    const ratios = facts && includeDetails && statements.length ? computeRatios({ template: facts.template, statements, origins, price: null, marketCap: null, dividendsTtmPerShare: null }) : [];
    const market = row.snapshot;
    const cap = market?.marketCap ?? null;
    const income = computeTtm(statements, "net_income", origins);
    const pe = comparable && quoteDate && market?.asOfDate === quoteDate && income && income.asOfPeriodEnd === period && period <= quoteDate && market.marketCapStatus === "VERIFIED" && cap != null && income.value > 0 ? cap / income.value : null;
    const get = (metric: RatioId) => ratios.find((ratio) => ratio.id === metric && ratio.status === "ok" && ratio.asOfPeriodEnd === period)?.value ?? null;
    const balance = (item: "total_debt" | "cash_and_equivalents") => includeDetails && facts?.template === "general" ? statements.find((point) => point.lineItem === item && point.periodType === "quarterly" && point.fiscalPeriodEnd === period && origins.some((origin) => origin === point.origin))?.value ?? null : null;
    const debt = balance("total_debt"), cash = balance("cash_and_equivalents");
    return { row, comparable, period, growth: get("revenue_growth"), margin: get("operating_margin"), cash: get("fcf_margin"), roe: get("roe"), pe, netDebt: debt != null && cash != null ? debt - cash : null };
  }));
  const peSample = results.slice(1).flatMap(({ pe }) => pe == null ? [] : [pe]).sort((a, b) => a - b);
  const middle = Math.floor(peSample.length / 2);
  const medianPe = peSample.length ? (peSample[middle]! + peSample[Math.floor((peSample.length - 1) / 2)]!) / 2 : null;
  return { results, medianPe, peCount: peSample.length, fiscalDate: baseline?.asOfPeriodEnd ?? null, quoteDate, template: baseline?.template };
}
