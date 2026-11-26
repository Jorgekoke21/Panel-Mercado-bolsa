import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { syncBusinessProfiles, type BusinessStore } from "./business-job";
import { SecClient } from "@/providers/sec/client";
import type { BusinessProfile } from "@/domain/business";
import type { SyncSecurity } from "./store";

const html = `<h2>Item 1. Business</h2><p>${"We develop products for our customers and sell services to clients through contracts. ".repeat(15)}</p><h2>Item 1A. Risk Factors</h2><p>${"Demand and suppliers pose risks to the company and may adversely affect its revenue. ".repeat(15)}</p><h2>Item 1B. Comments</h2>`;
const raw = { cik: "1", name: "Issuer", filings: { recent: { accessionNumber: ["0000000001-26-000001"], filingDate: ["2026-02-01"], reportDate: ["2025-12-31"], acceptanceDateTime: ["2026-02-01T12:00:00Z"], form: ["10-K"], items: [""], primaryDocument: ["report.htm"] } } };
const security = { companyId: "00000000-0000-4000-8000-000000000001", securityId: "one", ticker: "ONE", cik: "0000000001" } as SyncSecurity;
describe("Business incremental job", () => {
  it("deduplicates share classes, writes once, repeats without network and preserves valid data on failure", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mr-business-"));
    const profiles = new Map<string, BusinessProfile>();
    const failures: string[] = [];
    const store: BusinessStore = { read: async (id) => profiles.get(id) ?? null, write: vi.fn(async (p) => { profiles.set(p.companyId, p); }), failure: async (_id, _status, reason) => { failures.push(reason); } };
    const fetcher = vi.fn(async (url: string | URL | Request) => String(url).includes("submissions") ? Response.json(raw) : new Response(html)) as unknown as typeof fetch;
    const client = new SecClient({ fetchImpl: fetcher, sleep: async () => {}, maxRetries: 0 });
    try {
      const report = await syncBusinessProfiles([security, { ...security, ticker: "ONE.B", securityId: "two" }], { store, client, cacheDir: dir });
      expect(report).toMatchObject({ issuers: 1, written: 1, failed: 0 });
      const before = profiles.get(security.companyId);
      const calls = vi.mocked(fetcher).mock.calls.length;
      const repeat = await syncBusinessProfiles([security], { store, client, cacheDir: dir, offline: true });
      expect(repeat.unchanged).toBe(1);
      expect(vi.mocked(fetcher).mock.calls.length).toBe(calls);
      expect(store.write).toHaveBeenCalledTimes(1);
      const failed = await syncBusinessProfiles([security], { store, client, cacheDir: join(dir, "missing"), offline: true });
      expect(failed.failed).toBe(1);
      expect(profiles.get(security.companyId)).toEqual(before);
      expect(failures.length).toBe(1);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
