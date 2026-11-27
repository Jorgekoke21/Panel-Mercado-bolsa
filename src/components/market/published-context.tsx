import Link from "next/link";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { Sparkline } from "@/components/market/sparkline";
import { formatPrice } from "@/lib/format";
import { commodityCopy, commodityName, commodityObservationLabel } from "@/i18n/commodities";
import { isCommodityObservationStale } from "@/commodities/freshness";
import type { Locale } from "@/i18n/messages";
import type { CommodityRecord } from "@/domain/commodities";

export function PublishedContext({ records, locale }: { records: readonly CommodityRecord[]; locale: Locale }) {
  const es = locale === "es";
  const c = commodityCopy(locale);
  const now = new Date();
  return (
    <section aria-labelledby="published-context" className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="published-context" className="text-sm font-bold">{es ? "Materias primas · precios publicados" : "Commodities · published prices"}</h2>
        <Link href="/commodities" className="text-xs font-semibold text-link hover:underline">{es ? "Ver materias primas" : "View commodities"}</Link>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {records.map(({ commodity, series }) => {
          const sample = series?.observations.slice(-24) ?? [];
          const latest = sample.at(-1);
          const previous = sample.at(-2);
          const change = previous && previous.close !== 0 && latest ? latest.close / previous.close - 1 : null;
          // EIA typically publishes these daily observations in a weekly batch.
          const stale = latest && series && isCommodityObservationStale(latest.date, series.instrument.frequency, now);
          return (
            <Link key={commodity.slug} href={`/commodity/${commodity.slug}`} className="min-w-0 rounded-card border border-border-strong bg-surface px-3 py-2 hover:border-link">
              <div className="font-semibold">{commodityName(locale, commodity.slug)}</div>
              {latest && series ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="num text-lg font-bold">{formatPrice(latest.close, series.instrument.currency, locale)}</span>
                    <Sparkline values={sample.map(({ close }) => close)} width={60} />
                    {!stale && <PerformanceBadge value={change} label={es ? "Desde la observación anterior" : "Since previous observation"} />}
                  </div>
                  <div className="text-xs text-fg-muted">{series.instrument.provider === "eia" ? "EIA" : series.provenance.sourceLabel} · {commodityObservationLabel(latest.date, series.instrument.frequency === "monthly", locale)}{stale ? ` · ${c.possibleDelay}` : series.instrument.frequency === "daily" ? ` · ${c.delayed}` : ""}</div>
                </>
              ) : <span className="text-xs text-fg-muted">{es ? "Serie pendiente de sincronizar" : "Series awaiting sync"}</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
