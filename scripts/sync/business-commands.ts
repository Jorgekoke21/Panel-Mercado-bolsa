import { resolve } from "node:path";
import { SecClient } from "@/providers/sec/client";
import { syncBusinessProfiles } from "@/sync/business-job";
import { SupabaseBusinessStore } from "@/sync/business-store";
import { OllamaTranslateGemmaProvider } from "@/translation/server";
import { localModelUrl } from "@/business/local-model";
import { argValue, parseTickers, type CommandDeps } from "./shared";

export const BUSINESS_COMMANDS = ["business", "business-report"] as const;
export const BUSINESS_PILOT = ["MU", "AAPL", "JPM", "WMT", "CAT", "CVX", "JNJ", "ACN"];
export async function runBusinessCommand(command: string, args: string[], deps: CommandDeps) {
  if (command === "business-report") {
    const { data, error } = await deps.db.from("company_business_profiles").select("company_id,status,profile,checked_at");
    if (error) throw new Error(error.message);
    const counts: Record<string, number> = {};
    let bytes = 0;
    for (const row of data) { counts[row.status] = (counts[row.status] ?? 0) + 1; bytes += Buffer.byteLength(JSON.stringify(row.profile ?? {})); }
    const universe = new Set((await deps.store.listIndexSecurities(argValue(args, "--index") ?? "sp500")).map((s) => s.companyId));
    const covered = data.filter((r) => r.profile && universe.has(r.company_id)).length;
    const known = data.filter((r) => universe.has(r.company_id)).length;
    deps.log(JSON.stringify({ issuers: data.length, profiles: covered, universe: universe.size, pending: universe.size - known, statuses: counts, payloadBytes: bytes, ceiling500MiB: 500 * 98304 / 1024 ** 2, note: "Payload only; use pg_database_size and pg_total_relation_size for actual free-tier usage" }));
    return;
  }
  if (!deps.env.SEC_USER_AGENT && !args.includes("--offline")) throw new Error("SEC_USER_AGENT with a contact is required for business filings");
  const index = argValue(args, "--index");
  const securities = index ? await deps.store.listIndexSecurities(index) : await deps.store.findSecuritiesByTicker(parseTickers(args, BUSINESS_PILOT));
  const model = argValue(args, "--model") ?? process.env.BUSINESS_OLLAMA_MODEL;
  const translationUrl = process.env.TRANSLATION_OLLAMA_URL ?? "http://127.0.0.1:11434";
  if (args.includes("--translate")) localModelUrl(translationUrl);
  const translator = new OllamaTranslateGemmaProvider(process.env.TRANSLATION_OLLAMA_MODEL ?? "translategemma:4b", translationUrl, fetch, 90000, "Preserve every brand name and uppercase acronym EXACTLY (CDBU stays CDBU). Preserve numeric magnitudes and dates. 'We sell' means 'Vendemos', never 'Vemos'. Return only a faithful Spanish translation.");
  const report = await syncBusinessProfiles(securities, {
    client: new SecClient({ userAgent: deps.env.SEC_USER_AGENT }), store: new SupabaseBusinessStore(deps.db),
    cacheDir: resolve("data/cache/sec"), offline: args.includes("--offline"), force: args.includes("--force"),
    model, modelUrl: process.env.BUSINESS_OLLAMA_URL ?? "http://127.0.0.1:11434", log: deps.log,
    translate: args.includes("--translate") ? (texts) => translator.translateBatch(texts, "en", "es") : undefined,
  });
  deps.log(JSON.stringify(report));
  if (report.failed) process.exitCode = 1;
}
