import Link from "next/link";
import { Factory, Package, Coins, TrendingUp, ShieldCheck, Link2, Users, Building2, BookOpen, type LucideIcon } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { businessText, isBusinessStale, type BusinessClaim, type BusinessField, type BusinessProfile, type BusinessProfileState } from "@/domain/business";
import { companyPath } from "@/lib/routes";
import { formatDate } from "@/lib/format";
import { getMessages, type Locale } from "@/i18n/messages";
import { EvidenceProvider, SourceReference, type BusinessEvidence } from "./evidence-drawer";
import { claimPreview, documentedTerms, selectBusinessClaims } from "./presentation";

export function evidenceFor(claim: BusinessClaim, profile: BusinessProfile): BusinessEvidence {
  return { claim, source: profile.sources.find((s) => s.id === claim.sourceId), synthesis: claim.presentation === "synthesis" || (!claim.presentation && profile.method === "local_ai") };
}

export function ClaimOrigin({ claim, profile, locale }: { claim: BusinessClaim; profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const synthesis = evidenceFor(claim, profile).synthesis;
  return <span className={`text-[10px] font-bold ${claim.kind === "interpretation" || synthesis ? "text-ai" : "text-fg-muted"}`}>{claim.kind === "interpretation" ? t.inference : synthesis ? t.synthesis : t.issuer}</span>;
}

export function ClaimReading({ claim, profile, locale, max = 260 }: { claim: BusinessClaim; profile: BusinessProfile; locale: Locale; max?: number }) {
  const t = getMessages(locale).business;
  return <div className="min-w-0 space-y-2"><p className="text-sm leading-relaxed text-fg-secondary" lang={locale === "es" && claim.text.es ? "es" : "en"}>{claimPreview(businessText(claim, locale), max)}</p>{locale === "es" && !claim.text.es && <p className="text-[11px] text-fg-muted">{t.untranslated}</p>}<SourceReference evidence={evidenceFor(claim, profile)} locale={locale} /></div>;
}

export function BusinessStatus({ state, locale }: { state: BusinessProfileState; locale: Locale }) {
  const t = getMessages(locale).business;
  const profile = state.profile;
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-fg-muted"><Badge variant={profile ? "official" : "warning"}>{profile ? "SEC · 10-K" : t.noProfile}</Badge>{profile && <><span>{t.report}: {formatDate(profile.sources[0]?.filedAt, locale)}</span><span>{t.updated}: {formatDate(profile.updatedAt, locale)}</span><Badge title={t.coverageHint} variant={profile.status === "ready" ? "positive" : "warning"}>{profile.status === "ready" ? t.complete : t.partial}</Badge></>}{profile && isBusinessStale(profile) && <Badge variant="warning">{t.stale}</Badge>}{state.status === "failed" && <span className="text-warning">{t.failed}</span>}</div>;
}

export function BusinessHero({ state, name, ticker, classification, locale }: { state: BusinessProfileState; name: string; ticker: string; classification?: string; locale: Locale }) {
  const t = getMessages(locale).business;
  const profile = state.profile;
  const claim = selectBusinessClaims(profile, "activity")[0];
  return <section id="business-dna" className="rounded-card border-2 border-border-brand bg-surface p-4 md:p-5" aria-labelledby="business-dna-title"><div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-xs font-semibold text-fg-muted">{name} <span className="ml-1 rounded-chip bg-ink px-1.5 py-0.5 font-mono text-paper">{ticker}</span>{classification && <span className="ml-2">· {classification}</span>}</p><BookOpen size={20} aria-hidden="true" /></div><h2 id="business-dna-title" className="mt-2 font-display text-3xl font-extrabold tracking-tight md:text-4xl">{t.hero}</h2><div className="mt-4 flex flex-col gap-2"><p className="business-eyebrow">{t.sentence}</p>{claim && profile ? <><p className="max-w-5xl font-display text-lg leading-snug font-semibold md:text-[22px]" lang={locale === "es" && claim.text.es ? "es" : "en"}>{claimPreview(businessText(claim, locale), 310)}</p>{locale === "es" && !claim.text.es && <p className="text-xs text-fg-muted">{t.untranslated}</p>}<div className="flex flex-wrap items-center gap-3"><ClaimOrigin claim={claim} profile={profile} locale={locale} /><SourceReference evidence={evidenceFor(claim, profile)} locale={locale} /></div></> : <p className="text-sm text-fg-muted">{state.status === "unsupported" ? t.unsupported : t.noSummary}</p>}</div><div className="mt-4 border-t border-border pt-3"><BusinessStatus state={state} locale={locale} /></div></section>;
}

const summaryIcons = { activity: Factory, products: Package, revenue: Coins };
export function BusinessSummaryCard({ field, profile, locale, compact = false, number }: { field: "activity" | "products" | "revenue"; profile: BusinessProfile | null; locale: Locale; compact?: boolean; number: number }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, field);
  const primary = claims[0];
  const Icon = summaryIcons[field];
  const terms = documentedTerms(claims);
  return <article id={compact ? undefined : `business-${field}`} className="flex min-w-0 flex-col rounded-card border-2 border-border-brand bg-surface p-4"><div className="flex items-center justify-between gap-3"><span className="font-mono text-sm font-bold text-fg-muted">0{number}</span><Icon size={22} strokeWidth={1.8} aria-hidden="true" /></div><h3 className="mt-2 font-display text-lg font-extrabold">{t[field]}</h3><div className="mt-2 flex-1">{primary && profile ? <><ClaimReading claim={primary} profile={profile} locale={locale} max={compact ? 170 : 210} />{!compact && claims.length > 1 && <ul className="mt-3 space-y-2 border-t border-border pt-3">{claims.slice(1, 3).map((claim) => <li key={`${claim.paragraph}-${claim.text.en}`} className="flex gap-2 text-xs"><span aria-hidden="true" className="pt-1">•</span><div className="min-w-0"><p lang={locale === "es" && claim.text.es ? "es" : "en"} className="leading-relaxed text-fg-secondary">{claimPreview(businessText(claim, locale), 105)}</p>{locale === "es" && !claim.text.es && <p className="text-[10px] text-fg-muted">{t.untranslated}</p>}<SourceReference evidence={evidenceFor(claim, profile)} locale={locale} /></div></li>)}</ul>}</> : <p className="text-xs leading-relaxed text-fg-muted">{t.noSummary}</p>}</div>{terms.length > 0 && <div className="mt-3 flex flex-wrap gap-1" aria-label={t.topics}>{terms.map((term) => <span key={term} className="rounded-chip border border-border-strong px-2 py-1 font-mono text-[11px] font-semibold">{term}</span>)}</div>}{primary && profile && <div className="mt-3"><ClaimOrigin claim={primary} profile={profile} locale={locale} /></div>}{!compact && claims.length > 3 && profile && <details className="mt-3 border-t border-border pt-2 text-xs"><summary className="cursor-pointer font-bold text-link">{t.more} ({claims.length - 3})</summary><div className="mt-3 space-y-4">{claims.slice(3).map((claim) => <ClaimReading key={`${claim.paragraph}-${claim.text.en}`} claim={claim} profile={profile} locale={locale} />)}</div></details>}</article>;
}

export function BusinessDNA({ state, ticker, locale }: { state: BusinessProfileState; ticker: string; locale: Locale }) {
  const t = getMessages(locale).business;
  return <EvidenceProvider locale={locale}><Panel title={t.dna} tone="market" id="company-dna" actions={<Link href={companyPath(ticker, "business")} className="text-xs font-bold text-link hover:underline">{t.explore}</Link>}><div className="grid gap-3 p-3 md:grid-cols-3">{(["activity", "products", "revenue"] as const).map((field, i) => <BusinessSummaryCard key={field} field={field} profile={state.profile} locale={locale} number={i + 1} compact />)}</div><div className="border-t border-border px-3 py-2"><BusinessStatus state={state} locale={locale} /></div></Panel></EvidenceProvider>;
}

const fieldIcons: Partial<Record<BusinessField, LucideIcon>> = { drivers: TrendingUp, strengths: ShieldCheck, dependencies: Link2, customers: Users, competitors: Building2 };
export function BusinessSection({ field, profile, locale }: { field: BusinessField; profile: BusinessProfile | null; locale: Locale }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, field);
  const Icon = fieldIcons[field] ?? Package;
  return <Panel title={<span className="flex items-center gap-2 font-display text-base"><Icon size={18} aria-hidden="true" />{t[field]}</span>} id={`business-${field}`}>
    {field === "strengths" && <p className="px-4 pt-3 text-xs text-fg-muted">{t.declared}</p>}
    <div className="grid gap-4 p-4">{claims.length && profile ? <>{claims.slice(0, 2).map((claim) => <div key={`${claim.paragraph}-${claim.text.en}`} className="border-l-2 border-border-strong pl-3"><ClaimReading claim={claim} profile={profile} locale={locale} /><div className="mt-2"><ClaimOrigin claim={claim} profile={profile} locale={locale} /></div></div>)}{claims.length > 2 && <details className="border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-bold text-link">{t.more} ({claims.length - 2})</summary><div className="mt-3 space-y-4">{claims.slice(2).map((claim) => <ClaimReading key={`${claim.paragraph}-${claim.text.en}`} claim={claim} profile={profile} locale={locale} />)}</div></details>}</> : <p className="text-sm text-fg-muted">{t.undocumented}</p>}</div></Panel>;
}

export function BusinessSources({ state, locale }: { state: BusinessProfileState; locale: Locale }) {
  const t = getMessages(locale).business;
  return <Panel title={t.sources} id="business-sources"><div className="space-y-3 p-4 text-xs leading-relaxed"><BusinessStatus state={state} locale={locale} /><p className="max-w-4xl text-fg-secondary">{t.sourceNotice}</p><p className="text-fg-muted">{t.coverageHint}</p>{state.profile?.sources.map((source) => <article key={source.id} className="border-t border-border pt-3"><a href={source.url} target="_blank" rel="noopener noreferrer" className="font-bold text-link hover:underline">SEC EDGAR · {source.form} · {source.filedAt} ↗</a><p className="mt-1">{t.fiscal}: {formatDate(source.periodEnd, locale)} · Items {source.sections.join(", ")}</p><details className="mt-2"><summary className="cursor-pointer font-semibold">{t.provenance}</summary><dl className="mt-2 space-y-1 break-all"><div>CIK: {source.cik}</div><div>Accession: {source.accession}</div><div>SHA-256: {source.hash}</div><div>{source.retrievedAt}</div><div>{state.profile?.pipelineVersion}</div><div>{state.profile?.method} {state.profile?.model}</div></dl></details></article>)}{!state.profile && <p>{state.status === "unsupported" ? t.unsupported : t.noSummary}</p>}</div></Panel>;
}
