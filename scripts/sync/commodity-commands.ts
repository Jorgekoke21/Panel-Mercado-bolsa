import { writeFile, mkdir } from "node:fs/promises";
import { commodityMetrics } from "@/commodities/metrics";
import { SupabaseCommodityRepository } from "@/data/supabase/supabase-commodity-repository";
import { OfficialWorkbookAdapter } from "@/providers/commodities/official-workbooks";
import { syncCommodities } from "@/sync/commodity-job";
import { argValue, type CommandDeps } from "./shared";

export const COMMODITY_COMMANDS = ["commodities", "commodities-report"] as const;
export async function runCommodityCommand(command: string, args: string[], deps: CommandDeps) {
  const store = new SupabaseCommodityRepository(deps.db);
  if (command === "commodities-report" || args.includes("--status")) {
    const records = await store.list();
    const coverage = records.map((r) => {
      const m = commodityMetrics(r.series), i = r.series?.instrument;
      return { commodity: r.commodity.slug, instrument: i?.name ?? null, instrumentType: i?.instrumentType ?? null,
        provider: i?.provider ?? null, symbol: i?.providerSymbol ?? null, currency: i?.currency ?? null, unit: i?.priceUnit ?? null,
        frequency: i?.frequency ?? null, historyFrom: r.series?.observations[0]?.date ?? null, latestSession: m.asOf,
        latestValue: m.close, downloadedAt: r.series?.retrievedAt ?? null,
        observations: r.series?.observations.length ?? 0, ohlc: r.series?.observations.some((b) => b.open !== null) ?? false,
        volume: r.series?.observations.some((b) => b.volume !== null) ?? false, return1D: m.returns["1D"], return1M: m.returns["1M"], return1Y: m.returns["1Y"], rsi: m.rsi, atr: m.atr,
        high52w: m.high52w, low52w: m.low52w, license: i?.licenseClass ?? null, dataStatus: r.status,
        status: r.status === "MISSING" ? "MISSING" : r.status === "PARTIAL" || m.atr === null ? "WARNING" : "PASS" };
    });
    deps.log(JSON.stringify(coverage, null, 2));
    if (args.includes("--write")) {
      await mkdir("docs/data", { recursive: true });
      await writeFile("docs/data/commodities-coverage.json", JSON.stringify({ generatedAt: new Date().toISOString(), coverage }, null, 2) + "\n");
    }
    return;
  }
  const today = new Date();
  today.setUTCFullYear(today.getUTCFullYear() - 6); // 5Y returns need a boundary before the chart window.
  const since = argValue(args, "--since") ?? today.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since) || !Number.isFinite(Date.parse(since))) throw new Error("Invalid --since date");
  const run = await deps.store.startRun({ provider: "commodities", jobType: "commodity_prices", scope: argValue(args, "--slug") ?? "all", startedAt: new Date().toISOString(), params: { since } });
  try {
    const report = await syncCommodities(store, [new OfficialWorkbookAdapter("eia"), new OfficialWorkbookAdapter("world-bank")], { since, slug: argValue(args, "--slug"), log: deps.log });
    await deps.store.finishRun(run, { status: report.failed.length ? report.succeeded ? "partial" : "failed" : report.missing.length ? "partial" : "succeeded", finishedAt: new Date().toISOString(), recordsRead: report.read, recordsWritten: report.written, requestsMade: null, creditsUsed: 0, creditsEstimated: 0,
      errors: report.failed.map((e) => ({ security: e.slug, kind: "commodity_provider", message: e.message })),
      warnings: report.missing.map((slug) => ({ security: slug, kind: "missing", message: "No approved free benchmark" })) });
    deps.log(JSON.stringify(report));
    if (report.failed.length) process.exitCode = 1;
  } catch (error) {
    await deps.store.finishRun(run, { status: "failed", finishedAt: new Date().toISOString(), recordsRead: 0, recordsWritten: 0, requestsMade: null, creditsUsed: 0, creditsEstimated: 0, errors: [{ security: null, kind: "job", message: error instanceof Error ? error.message : String(error) }], warnings: [] });
    throw error;
  }
}
