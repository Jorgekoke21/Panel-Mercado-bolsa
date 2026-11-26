import { Globe2, Users, ShieldAlert, History, Package, Factory, Link2 } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { getMessages, type Locale } from "@/i18n/messages";
import type { BusinessProfile } from "@/domain/business";
import { ClaimReading, ClaimOrigin, evidenceFor } from "./business-profile";
import { SourceReference } from "./evidence-drawer";
import { geographicMentions, riskCategory, selectBusinessClaims } from "./presentation";

export function CustomerMarkets({ profile, locale }: { profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, "customers");
  if (!claims.length) return null;
  return <Panel id="business-customers" title={<span className="flex items-center gap-2 font-display text-base"><Users size={18} />{t.customers}</span>}><div className="grid gap-3 p-4 sm:grid-cols-2">{claims.slice(0, 2).map((claim) => <article key={claim.text.en} className="rounded-card border border-border-strong p-3"><Badge variant="outline">{t.customerType}</Badge><div className="mt-3"><ClaimReading claim={claim} profile={profile} locale={locale} /></div></article>)}</div>{claims.length > 2 && <details className="border-t border-border px-4 py-3 text-xs"><summary className="cursor-pointer font-bold text-link">{t.more} ({claims.length - 2})</summary><div className="mt-3 space-y-4">{claims.slice(2).map((c) => <ClaimReading key={c.text.en} claim={c} profile={profile} locale={locale} />)}</div></details>}</Panel>;
}

export function GeographicExposure({ profile, locale }: { profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, "geography");
  if (!claims.length) return null;
  const places = geographicMentions(claims);
  return <Panel id="business-geography" title={<span className="flex items-center gap-2 font-display text-base"><Globe2 size={18} />{t.geography}</span>}><div className="space-y-3 p-4">{places.length > 0 && <><p className="text-xs leading-relaxed text-fg-muted">{t.locations}</p><div className="business-geographic-chips flex flex-wrap gap-2">{places.map((place) => <SourceReference key={place.en} evidence={evidenceFor(place.claim, profile)} locale={locale} label={locale === "es" ? place.es : place.en} />)}</div></>}<ClaimReading claim={claims[0]!} profile={profile} locale={locale} max={180} />{claims.length > 1 && <details className="border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-bold text-link">{t.more} ({claims.length - 1})</summary><div className="mt-3 space-y-4">{claims.slice(1).map((claim) => <ClaimReading key={claim.text.en} claim={claim} profile={profile} locale={locale} />)}</div></details>}</div></Panel>;
}

export function RiskGroups({ profile, locale }: { profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, "risks");
  if (!claims.length) return null;
  const renderRisk = (claim: typeof claims[number]) => <article key={claim.text.en} className="rounded-card border border-border-strong p-4"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><ShieldAlert size={18} aria-hidden="true" />{t[riskCategory(claim)]}</h3><ClaimReading claim={claim} profile={profile} locale={locale} max={210} /><div className="mt-2"><ClaimOrigin claim={claim} profile={profile} locale={locale} /></div></article>;
  return <Panel id="business-risks" title={<span className="font-display text-base">{t.risks}</span>}><p className="px-4 pt-3 text-xs text-fg-muted">{t.categories}</p><div className="grid gap-3 p-4 md:grid-cols-3">{claims.slice(0, 3).map(renderRisk)}</div>{claims.length > 3 && <details className="border-t border-border p-4 text-xs"><summary className="cursor-pointer font-bold text-link">{t.more} ({claims.length - 3})</summary><div className="mt-3 grid gap-3 md:grid-cols-3">{claims.slice(3).map(renderRisk)}</div></details>}</Panel>;
}

export function BusinessTimeline({ profile, locale }: { profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const claims = selectBusinessClaims(profile, "history");
  if (!claims.length) return null;
  const milestones = claims.map((claim) => {
    // Only assign a date when the displayed statement has one unambiguous calendar year.
    const years = [...new Set(claim.text.en.match(/\b(?:19|20)\d{2}\b/g) ?? [])];
    return { claim, year: years.length === 1 ? years[0]! : null };
  }).sort((a, b) => (a.year ? Number(a.year) : Infinity) - (b.year ? Number(b.year) : Infinity));
  return <Panel id="business-history" title={<span className="flex items-center gap-2 font-display text-base"><History size={18} />{t.history}</span>}><ol className="space-y-4 p-4">{milestones.map(({ claim, year }) => <li key={claim.text.en} className="flex gap-4"><span className="relative flex w-12 shrink-0 justify-center border-r-2 border-border-strong pr-3 font-mono text-xs font-bold">{year ?? "—"}</span><div className="min-w-0"><ClaimReading claim={claim} profile={profile} locale={locale} max={240} /></div></li>)}</ol></Panel>;
}

/** No implied edges: only show the three documented stages when every stage has support. */
export function ValueChain({ profile, locale }: { profile: BusinessProfile; locale: Locale }) {
  const t = getMessages(locale).business;
  const input = profile.sections.dependencies.find((c) => /suppliers|raw materials|manufacturing equipment/i.test(c.quote));
  const operations = profile.sections.activity.find((c) => /we manufacture|manufacturing facilities/i.test(c.quote));
  const output = selectBusinessClaims(profile, "products")[0];
  const buyer = profile.sections.customers.find((c) => /customers|OEM|distributor/i.test(c.quote));
  if (!input || !operations || !output || !buyer) return null;
  const stages = [{ title: t.input, claim: input, Icon: Link2 }, { title: t.activity, claim: operations, Icon: Factory }, { title: t.output, claim: output, Icon: Package }, { title: t.buyers, claim: buyer, Icon: Users }];
  return <Panel id="business-chain" title={<span className="font-display text-base">{t.chain}</span>}><div className="grid divide-y divide-border md:grid-cols-4 md:divide-x md:divide-y-0">{stages.map(({ title, claim, Icon }) => <article key={title} className="min-w-0 p-4"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Icon size={18} />{title}</h3><ClaimReading claim={claim} profile={profile} locale={locale} max={140} /></article>)}</div><p className="border-t border-border px-4 py-3 text-xs text-fg-muted">{t.chainNotice}</p></Panel>;
}
