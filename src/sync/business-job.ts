import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { businessProfileSchema, type BusinessProfile, type BusinessSource } from "@/domain/business";
import { extractNarrative, NARRATIVE_VERSION, type NarrativeDocument } from "@/providers/sec/narrative";
import { type SecClient } from "@/providers/sec/client";
import { filingColumnsSchema, parseFilingColumns, submissionsSchema } from "@/providers/sec/parse";
import { BUSINESS_PIPELINE_VERSION, extractiveProfile, validateGrounding } from "@/business/extract";
import { BUSINESS_SYNTHESIS_VERSION, localModelUrl, synthesizeLocal } from "@/business/local-model";
import { CachedSecSource } from "./sec-cache";
import type { SyncSecurity } from "./store";

export interface BusinessStore {
  read(companyId: string): Promise<BusinessProfile | null>;
  write(profile: BusinessProfile, checkedAt: string): Promise<void>;
  failure(companyId: string, status: "failed" | "unsupported", reason: string, checkedAt: string): Promise<void>;
  checked?(companyId: string, status: "partial" | "ready", checkedAt: string): Promise<void>;
}
export interface BusinessJobOptions {
  client: SecClient; store: BusinessStore; cacheDir: string; offline?: boolean; force?: boolean; maxAgeHours?: number;
  model?: string; modelUrl?: string; now?: () => Date; log?: (line: string) => void;
  translate?: (texts: readonly string[]) => Promise<string[]>;
}

export class CachedNarrativeSource {
  constructor(private client: SecClient, private dir: string, private offline = false) { mkdirSync(dir, { recursive: true }); }
  async load(cik: string, accession: string, file: string): Promise<{ document: NarrativeDocument; retrievedAt: string }> {
    if (!/^\d{10}$/.test(cik) || !/^\d{10}-\d{2}-\d{6}$/.test(accession) || !/^[\w.-]+$/.test(file)) throw new Error("Invalid SEC document identity");
    const path = join(this.dir, `${cik}-${accession}-${file}.json`);
    if (existsSync(path)) {
      const cached = JSON.parse(readFileSync(path, "utf8")) as { version: string; html: string; retrievedAt: string; document: NarrativeDocument };
      if (cached.version === NARRATIVE_VERSION) return cached;
      const updated = { ...cached, version: NARRATIVE_VERSION, document: extractNarrative(cached.html) };
      writeFileSync(path, JSON.stringify(updated)); return updated;
    }
    if (this.offline) throw new Error("Filing unavailable in offline cache");
    const html = await this.client.filingFile(cik, accession, file);
    const cached = { version: NARRATIVE_VERSION, retrievedAt: new Date().toISOString(), html, document: extractNarrative(html) };
    writeFileSync(path, JSON.stringify(cached)); return cached;
  }
}

export async function syncBusinessProfiles(securities: readonly SyncSecurity[], options: BusinessJobOptions) {
  const source = new CachedSecSource(options.client, options.cacheDir, { offline: options.offline ?? false, maxAgeHours: options.maxAgeHours ?? 20 });
  const narratives = new CachedNarrativeSource(options.client, join(options.cacheDir, "narratives"), options.offline);
  const issuers = [...new Map(securities.map((s) => [s.companyId, s])).values()];
  const report = { issuers: issuers.length, written: 0, unchanged: 0, failed: 0, unsupported: 0, requests: 0 };
  if (options.model) localModelUrl(options.modelUrl ?? "http://127.0.0.1:11434");
  for (const issuer of issuers) {
    const now = (options.now?.() ?? new Date()).toISOString();
    try {
      if (!issuer.cik) { await options.store.failure(issuer.companyId, "unsupported", "No SEC CIK registered", now); report.unsupported++; continue; }
      const cik = issuer.cik.padStart(10, "0");
      const raw = submissionsSchema.parse(await source.submissions(cik));
      let filings = parseFilingColumns(raw.filings.recent);
      // Banks can have >1,000 submissions since their annual filing. Follow historical index pages.
      if (!filings.some((f) => f.form === "10-K")) {
        for (const page of raw.filings.files ?? []) {
          filings = filings.concat(parseFilingColumns(filingColumnsSchema.parse(await source.submissionsPage(page.name))));
          if (filings.some((f) => f.form === "10-K")) break;
        }
      }
      const filing = filings.filter((f) => f.form === "10-K" && f.primaryDocument).sort((a, b) => b.filingDate.localeCompare(a.filingDate))[0];
      if (!filing) { await options.store.failure(issuer.companyId, "unsupported", "No supported annual 10-K in SEC submissions; 20-F/40-F not yet supported", now); report.unsupported++; continue; }
      const previous = await options.store.read(issuer.companyId);
      const pipelineVersion = `${BUSINESS_PIPELINE_VERSION}:${NARRATIVE_VERSION}:${options.model ?? "extractive"}:${options.translate ? "es" : "en"}`;
      if (!options.force && previous?.sources[0]?.accession === filing.accessionNumber && previous.pipelineVersion === pipelineVersion) { await options.store.checked?.(issuer.companyId, previous.status, now); report.unchanged++; options.log?.(`${issuer.ticker}: unchanged`); continue; }
      const { document, retrievedAt } = await narratives.load(cik, filing.accessionNumber, filing.primaryDocument!);
      const evidence: BusinessSource = { id: filing.accessionNumber, cik, accession: filing.accessionNumber, form: "10-K", url: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${filing.accessionNumber.replaceAll("-", "")}/${filing.primaryDocument}`, filedAt: filing.filingDate, periodEnd: filing.reportDate, retrievedAt, hash: document.hash, sections: Object.keys(document.sections) as BusinessSource["sections"] };
      let profile = extractiveProfile(issuer.companyId, evidence, document, now);
      if (options.model) try { profile = await synthesizeLocal(profile, document, { model: options.model, url: options.modelUrl ?? "http://127.0.0.1:11434", log: options.log, cache: {
        get(key) { const file = join(options.cacheDir, "narratives", `synthesis-${createHash("sha256").update(`${BUSINESS_SYNTHESIS_VERSION}:${key}`).digest("hex")}.json`); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; },
        put(key, value) { const file = join(options.cacheDir, "narratives", `synthesis-${createHash("sha256").update(`${BUSINESS_SYNTHESIS_VERSION}:${key}`).digest("hex")}.json`); writeFileSync(file, JSON.stringify(value)); },
      } }); } catch {
        options.log?.(`${issuer.ticker}: local synthesis unavailable; sourced extractive profile retained`);
      }
      if (previous?.sources[0]?.hash === document.hash) {
        const previousTranslations = new Map(Object.values(previous.sections).flat().filter((c) => c.text.es).map((c) => [c.text.en, c.text.es]));
        for (const claim of Object.values(profile.sections).flat()) if (!claim.text.es) {
          claim.text.es = previousTranslations.get(claim.text.en) ?? null;
          try { validateGrounding(profile, document); } catch { claim.text.es = null; }
        }
      }
      if (options.translate) {
        const claims = Object.values(profile.sections).flat().filter((c) => !c.text.es);
        // Persist translations by source text; repeat syncs and share classes never retranslate.
        const translationPath = join(options.cacheDir, "narratives", `${cik}-${filing.accessionNumber}-es.json`);
        const translations: Record<string, string> = existsSync(translationPath) ? JSON.parse(readFileSync(translationPath, "utf8")) : {};
        for (const claim of claims) {
          try {
            let es = translations[claim.text.en] ?? (await options.translate([claim.text.en]))[0];
            if (!es) continue;
            claim.text.es = es;
            try { validateGrounding(profile, document); } catch {
              claim.text.es = null;
              if (!translations[claim.text.en]) continue;
              delete translations[claim.text.en];
              es = (await options.translate([claim.text.en]))[0];
              if (!es) continue;
              claim.text.es = es;
              try { validateGrounding(profile, document); } catch { claim.text.es = null; continue; }
            }
            translations[claim.text.en] = es;
            writeFileSync(translationPath, JSON.stringify(translations));
          } catch { options.log?.(`${issuer.ticker}: translation unavailable; English source retained`); }
        }
      }
      profile.pipelineVersion = profile.method === "local_ai" || !options.model ? pipelineVersion : `${BUSINESS_PIPELINE_VERSION}:${NARRATIVE_VERSION}:extractive:${options.translate ? "es" : "en"}`;
      validateGrounding(profile, document);
      businessProfileSchema.parse(profile);
      await options.store.write(profile, now); report.written++;
      options.log?.(`${issuer.ticker}: ${profile.status} · ${Object.values(profile.sections).flat().length} sourced claims · ${document.warnings.join("; ")}`);
    } catch (error) {
      report.failed++;
      const reason = error instanceof Error ? error.message : "Business ingestion failed";
      await options.store.failure(issuer.companyId, "failed", reason.slice(0, 500), now);
      options.log?.(`${issuer.ticker}: failed · ${reason.slice(0, 200)}`);
    }
  }
  report.requests = source.requestCount;
  return report;
}
