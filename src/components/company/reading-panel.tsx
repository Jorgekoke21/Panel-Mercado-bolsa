import type { ReactNode } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/messages";
import { metricExplanation } from "@/intelligence/company-reading";

export function ReadingHelp({ locale, metric, explanation, children }: { locale: Locale; metric?: string; explanation?: string; children?: ReactNode }) {
  const text = explanation ?? (metric ? metricExplanation(metric, locale) : undefined);
  if (!text && !children) return null;
  return <details className="min-w-0 text-xs text-fg-secondary">
    <summary className="w-fit cursor-pointer rounded-ctl py-1 font-semibold text-link focus-visible:outline-2 focus-visible:outline-link">{locale === "es" ? "Cómo leerlo" : "How to read it"}</summary>
    {text && <p className="pb-1.5 leading-relaxed">{text}</p>}
    {children}
  </details>;
}

export function ReadingPanel({ title, text, check, context, metrics, links, locale }: {
  title: string; text?: string; check?: string; context?: ReactNode; locale: Locale;
  metrics?: { label: string; value: string; hint?: string; metric?: string }[];
  links?: { label: string; href: string; external?: boolean }[];
}) {
  return <section className="min-w-0 rounded-card border border-border-strong border-l-4 border-l-brand-yellow bg-surface px-3 py-3 sm:px-4">
    {context && <div className="mb-1 text-xs text-fg-muted">{context}</div>}
    <h2 className="font-display text-lg leading-tight font-bold tracking-tight">{title}</h2>
    {text && <p className="mt-1.5 max-w-4xl text-sm leading-relaxed text-fg-secondary">{text}</p>}
    {!!metrics?.length && <dl className="mt-3 grid min-w-0 gap-x-5 gap-y-2 border-t border-border pt-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {metrics.map((item) => <div key={item.label} className="min-w-0">
        <dt className="text-xs font-medium text-fg-secondary">{item.label}</dt>
        <dd className="flex flex-wrap items-baseline gap-x-2">
          <span className="num text-base font-bold text-fg">{item.value}</span>
          {item.hint && <span className="text-xs text-fg-muted">{item.hint}</span>}
        </dd>
        {item.metric && <dd><ReadingHelp locale={locale} metric={item.metric} /></dd>}
      </div>)}
    </dl>}
    {check && <p className="mt-2 text-xs leading-relaxed text-fg-secondary"><strong>{locale === "es" ? "Qué comprobar después" : "What to check next"}</strong> · {check}</p>}
    {!!links?.length && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-link">
      {links.map((link) => link.external ? <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="hover:underline">{link.label} ↗</a> : <Link key={link.href} href={link.href} className="hover:underline">{link.label} →</Link>)}
    </div>}
  </section>;
}
