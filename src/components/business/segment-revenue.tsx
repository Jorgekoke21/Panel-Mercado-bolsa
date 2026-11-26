import { Panel } from "@/components/ui/panel";
import type { BusinessProfile } from "@/domain/business";
import type { Locale } from "@/i18n/messages";
import { formatCompact, formatDate } from "@/lib/format";
import { getMessages } from "@/i18n/messages";
import { SourceReference } from "./evidence-drawer";
import { groupBusinessRows } from "./presentation";

/** Bars show absolute reported revenue; no invented shares or totals from incomplete segments. */
export function SegmentRevenue({ profile, locale }: { profile: BusinessProfile | null; locale: Locale }) {
  const t = getMessages(locale).business;
  const metrics = profile?.segmentMetrics ?? [];
  if (!metrics.length) return <Panel title={t.mix} id="business-mix"><p className="p-4 text-sm leading-relaxed text-fg-muted">{t.noQuantities}</p></Panel>;
  // Never compare incompatible periods or units on one scale. No completeness flag exists.
  const groups = groupBusinessRows(metrics, (m) => `${m.unit}:${m.periodStart ?? "unknown"}:${m.periodEnd}`);
  return <Panel title={<span className="font-display text-base">{t.mix}</span>} id="business-mix" surface="data">
    <div className="space-y-5 p-4 md:p-5">{[...groups].map(([key, rows]) => {
      const max = Math.max(...rows.map((m) => m.value));
      return <div key={key} className="space-y-4"><p className="text-xs text-fg-secondary">{t.fiscal}: {formatDate(rows[0]!.periodEnd, locale)} · {rows[0]!.unit}</p>{[...rows].sort((a, b) => b.value - a.value).map((m) => {
      const source = profile?.sources.find((s) => s.id === m.sourceId);
      return <article key={`${m.paragraph}-${m.periodEnd}`} className="text-[13px]">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="max-w-full text-sm font-semibold" lang={locale === "es" && m.name.es ? "es" : "en"}>{locale === "es" ? m.name.es ?? m.name.en : m.name.en}</h3><span className="num font-display text-lg font-extrabold">{formatCompact(m.value, m.unit === "USD" ? "USD" : null, locale)}{m.unit === "percent" ? " %" : ""}</span></div>
        {locale === "es" && !m.name.es && <p className="mt-1 text-[10px] text-fg-muted">{t.untranslated}</p>}
        <div role="img" aria-label={`${m.name.en}: ${m.value} ${m.unit}`} className="mt-2 h-4 overflow-hidden rounded-chip border border-border-strong bg-surface-raised"><div className="h-full bg-brand-yellow" style={{ width: `${max ? m.value / max * 100 : 0}%` }} /></div>
        <div className="mt-2"><SourceReference locale={locale} evidence={{ source, synthesis: false, reported: true, displayed: `${locale === "es" ? m.name.es ?? m.name.en : m.name.en}: ${formatCompact(m.value, m.unit === "USD" ? "USD" : null, locale)}${m.unit === "percent" ? " %" : ""}`, claim: { text: { en: `${m.name.en}: ${m.value} ${m.unit}`, es: null }, kind: "documented", sourceId: m.sourceId, section: m.paragraph.startsWith("7:") ? "7" : "1", paragraph: m.paragraph, quote: m.quote } }} /></div>
      </article>;
    })}</div>;})}<p className="border-t border-border pt-3 text-xs leading-relaxed text-fg-secondary">{t.absolute} {t.compared}</p></div>
  </Panel>;
}
