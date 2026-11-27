import type { Locale } from "@/i18n/messages";
import { agilentTitle, verifiedCompanyRelease } from "@/intelligence/verified-company-releases";
import { formatCompact, formatDate, formatPercent, formatPrice } from "@/lib/format";
import { filingIndexUrl } from "@/lib/sec-links";
import type { EarningsView } from "@/services/company-fundamentals";
import { ReadingPanel } from "./reading-panel";

export function EarningsReading({ data, locale, currency, compact }: { data: EarningsView; locale: Locale; currency: string; compact?: boolean }) {
  const es = locale === "es";
  const release = verifiedCompanyRelease(data.profile.cik, data.latestRelease);
  const latest = data.rows[0];
  if (!release && !latest && !data.latestUnmatchedRelease) return null;
  if (release) {
    return <div className="grid gap-2">
      <ReadingPanel locale={locale} title={agilentTitle(locale)} context={`${es ? "T4" : "Q4"} FY2026 · ${es ? "Comunicado publicado" : "Release published"} ${formatDate(release.published, locale)} · ${es ? "Periodo cerrado" : "Period ended"} ${formatDate(release.end, locale)}`}
        metrics={[
          { label: es ? "Ingresos" : "Revenue", metric: "revenue", value: formatCompact(release.revenue, currency, locale), hint: `${formatPercent(release.revenueYoY, { digits: 1, signed: true }, locale)} ${es ? "interanual" : "year over year"}` },
          { label: es ? "Margen operativo GAAP" : "GAAP operating margin", metric: "operating_margin", value: formatPercent(release.operatingMargin, { digits: 1 }, locale), hint: es ? "+1,2 pp interanuales" : "+1.2 pp year over year" },
          { label: es ? "BPA diluido GAAP" : "GAAP diluted EPS", metric: "eps_diluted", value: formatPrice(release.eps, currency, locale), hint: `${es ? "Antes" : "Prior"} ${formatPrice(release.priorEps, currency, locale)}` },
        ]} text={es ? "Por cada 100 USD vendidos, quedaron 25 USD de beneficio operativo. Agilent atribuyó aproximadamente 1,2 puntos del margen del trimestre al beneficio neto por devoluciones arancelarias." : "Agilent earned 25 USD of operating profit per 100 USD of sales. It attributed around 1.2 points of quarterly margin to the net benefit from tariff refunds."}
        check={es ? "Compara el margen del próximo trimestre y la contribución de cada segmento. La previsión de Agilent para FY2027 excluye futuras devoluciones." : "Compare next quarter’s margin and the contribution from each segment. Agilent’s FY2027 outlook excludes future tariff refunds."}
        links={[{ label: es ? "Comunicado en la SEC" : "SEC earnings release", href: release.url, external: true }]} />
      {!compact && <details className="rounded-card border border-border-strong bg-surface">
        <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-link">{es ? "Cifras ajustadas, conciliación y guía FY2027" : "Adjusted figures, reconciliation and FY2027 outlook"}</summary>
        <div className="grid gap-2 border-t border-border p-3 text-sm text-fg-secondary">
          <p>{es ? "El margen ajustado fue del 30,0 % y el BPA ajustado de 1,86 USD. Agilent declara 0,07 USD por acción de beneficio neto por devoluciones. La conciliación del comunicado también muestra ajustes por amortización, reestructuración y otras partidas." : "Adjusted operating margin was 30.0% and adjusted EPS was 1.86 USD. Agilent reports a 0.07 USD net refund benefit per share. The release reconciles these measures, including amortization, restructuring and other items."}</p>
          <p>{es ? "Guía del emisor para FY2027" : "Issuer outlook for FY2027"} · {es ? "BPA ajustado" : "Adjusted EPS"} {release.adjustedEpsOutlook.map((value) => formatPrice(value, currency, locale)).join(" – ")}</p>
          <a href={release.url} target="_blank" rel="noopener noreferrer" className="w-fit font-semibold text-link hover:underline">{es ? "Abrir conciliación del emisor" : "Open the issuer’s reconciliation"} ↗</a>
        </div>
      </details>}
    </div>;
  }
  const metrics = !latest ? [] : [
    { label: es ? "Ingresos" : "Revenue", value: latest.revenue.value, metric: "revenue", money: true, hint: latest.revenueYoY == null ? undefined : formatPercent(latest.revenueYoY, { digits: 1, signed: true }, locale) },
    { label: es ? "Beneficio neto" : "Net income", value: latest.netIncome.value, metric: "net_income", money: true },
    { label: es ? "BPA diluido" : "Diluted EPS", value: latest.epsDiluted.value, metric: "eps_diluted", money: false },
  ].flatMap((item) => item.value == null ? [] : [{ ...item, value: item.money ? formatCompact(item.value, currency, locale) : formatPrice(item.value, currency, locale) }]);
  const next = data.latestUnmatchedRelease;
  const accession = latest?.revenue.accessionNumber ?? latest?.netIncome.accessionNumber ?? latest?.epsDiluted.accessionNumber;
  return <ReadingPanel locale={locale} title={es ? "Cómo leer el último trimestre disponible" : "Reading the latest available quarter"}
    context={latest ? `${latest.label} · ${formatDate(latest.periodEnd, locale)} · SEC EDGAR` : "SEC EDGAR"} metrics={metrics}
    text={es ? "Compara la evolución de las ventas con el beneficio y el número de acciones. Así puedes ver qué parte del cambio viene del negocio y qué parte de cómo se reparte el beneficio por acción." : "Read sales growth alongside profit and share count to see how operating results and the number of shares each affect earnings per share."}
    check={next ? (es ? "Hay un comunicado posterior con cifras aún sin estructurar. Consulta su publicación original." : "A later release is available with figures that have yet to be structured. See the original release.") : undefined}
    links={[...(accession ? [{ label: es ? "Informe del trimestre" : "Quarterly filing", href: filingIndexUrl(data.profile.cik, accession), external: true }] : []), ...(next ? [{ label: `8-K · ${formatDate(next.filingDate, locale)}`, href: filingIndexUrl(data.profile.cik, next.accessionNumber), external: true }] : [])]} />;
}
