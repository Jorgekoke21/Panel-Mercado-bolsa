import { COMMODITY_CATALOG, COMMODITY_INSTRUMENTS } from "@/commodities/catalog";
import type { CommoditySyncStore } from "@/data/repositories/commodity-repository";
import type { CommodityProviderAdapter } from "@/providers/commodities/ports";
import { validateCommoditySeries } from "@/commodities/validation";

export async function syncCommodities(store: CommoditySyncStore, adapters: readonly CommodityProviderAdapter[], options: { slug?: string; since: string; log?: (line: string) => void }) {
  if (options.slug && !COMMODITY_CATALOG.some((c) => c.slug === options.slug)) throw new Error(`Unknown commodity: ${options.slug}`);
  const report = { read: 0, written: 0, succeeded: 0, missing: [] as string[], failed: [] as { slug: string; message: string }[] };
  for (const commodity of COMMODITY_CATALOG.filter((c) => !options.slug || c.slug === options.slug)) {
    const instrument = COMMODITY_INSTRUMENTS.find((i) => i.commoditySlug === commodity.slug);
    if (!instrument) { report.missing.push(commodity.slug); options.log?.(`${commodity.slug}: MISSING (no approved free instrument)`); continue; }
    try {
      const adapter = adapters.find((a) => a.provider === instrument.provider);
      if (!adapter) throw new Error(`No adapter for ${instrument.provider}`);
      const previous = await store.read(instrument.id);
      // Reconcile 90 days for revisions; source workbooks themselves are whole structured downloads.
      const cursor = previous?.observations.at(-1)?.date;
      const overlap = cursor ? new Date(Date.parse(cursor) - 90 * 86400000).toISOString().slice(0, 10) : options.since;
      const fresh = await adapter.history(instrument, overlap > options.since ? overlap : options.since);
      validateCommoditySeries(fresh, instrument);
      if (cursor && fresh.provenance.asOf < cursor) throw new Error(`Provider returned an older edition (${fresh.provenance.asOf}; stored observation: ${cursor})`);
      const merged = new Map((previous?.observations ?? []).filter((b) => b.date >= options.since).map((b) => [b.date, b]));
      fresh.observations.forEach((b) => merged.set(b.date, b));
      const observations = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date));
      report.read += fresh.observations.length;
      if (JSON.stringify(observations) !== JSON.stringify(previous?.observations)) {
        await store.write({ ...fresh, observations });
        report.written += observations.length;
      }
      report.succeeded++;
      options.log?.(`${commodity.slug}: ${observations.length} observations, ${observations.at(-1)?.date}, ${instrument.frequency}, ${instrument.priceUnit}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      report.failed.push({ slug: commodity.slug, message });
      options.log?.(`${commodity.slug}: FAIL ${message}`);
    }
  }
  return report;
}
