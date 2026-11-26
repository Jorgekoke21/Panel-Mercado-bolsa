"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, FileText, X } from "lucide-react";
import type { BusinessClaim, BusinessSource } from "@/domain/business";
import { businessText } from "@/domain/business";
import { getMessages, type Locale } from "@/i18n/messages";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export interface BusinessEvidence { claim: BusinessClaim; source?: BusinessSource; synthesis: boolean; reported?: boolean; displayed?: string }
const EvidenceContext = createContext<((evidence: BusinessEvidence, trigger: HTMLButtonElement) => void) | null>(null);

/** Native modal dialog supplies focus trapping, Escape and focus restoration in all supported browsers. */
export function EvidenceProvider({ children, locale }: { children: ReactNode; locale: Locale }) {
  const [evidence, setEvidence] = useState<BusinessEvidence | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const open = useCallback((next: BusinessEvidence, button: HTMLButtonElement) => { trigger.current = button; setEvidence(next); }, []);
  const t = getMessages(locale).business;
  useEffect(() => {
    if (!evidence || !dialog.current) return;
    const current = dialog.current;
    current.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { current.close(); document.body.style.overflow = previous; trigger.current?.focus({ preventScroll: true }); };
  }, [evidence]);
  const contentType = evidence?.reported ? t.reported : evidence?.claim.kind === "interpretation" ? t.inference : evidence?.synthesis ? t.unreviewed : evidence?.claim.kind === "documented" ? t.documented : t.excerpt;
  return <EvidenceContext.Provider value={open}>
    {children}
    {evidence && <dialog ref={dialog} aria-labelledby="business-evidence-title" className="business-evidence-drawer" onCancel={() => setEvidence(null)} onClick={(event) => { if (event.target === event.currentTarget) { const box = event.currentTarget.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) setEvidence(null); } }}>
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-2 border-border-brand bg-surface p-4">
        <h2 id="business-evidence-title" className="flex items-center gap-2 font-display text-xl font-extrabold"><FileText size={20} />{t.evidence}</h2>
        <button autoFocus type="button" onClick={() => setEvidence(null)} aria-label={t.close} className="rounded-ctl border-2 border-border-brand p-2 hover:bg-surface-hover"><X size={20} /></button>
      </header>
      <div className="space-y-5 p-5 text-sm leading-relaxed">
        <Badge variant={evidence.synthesis || evidence.claim.kind === "interpretation" ? "ai" : "official"} className="h-auto whitespace-normal py-1">{contentType}</Badge>
        <section><h3 className="business-eyebrow">{t.shown}</h3><p className="mt-2 font-semibold" lang={locale === "es" && evidence.claim.text.es ? "es" : "en"}>{evidence.displayed ?? businessText(evidence.claim, locale)}</p>{locale === "es" && !evidence.claim.text.es && <p className="mt-1 text-xs text-fg-muted">{t.untranslated}</p>}</section>
        <section><h3 className="business-eyebrow">{t.quote}</h3><blockquote lang="en" className="mt-2 border-l-4 border-border-brand bg-surface-raised p-4">{evidence.claim.quote}</blockquote></section>
        <section><h3 className="business-eyebrow">{t.translation}</h3><p className="mt-2" lang={evidence.claim.text.es ? "es" : "en"}>{evidence.claim.text.es ?? t.untranslated}</p></section>
        <section><h3 className="business-eyebrow">{t.original}</h3><p lang="en" className="mt-2">{evidence.claim.text.en}</p></section>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-y border-border py-4 text-xs">
          <dt>{t.type}</dt><dd>{contentType}</dd><dt>{t.source}</dt><dd>SEC EDGAR</dd><dt>{t.form}</dt><dd>{evidence.source?.form ?? "—"}</dd><dt>{t.item}</dt><dd>{evidence.claim.section}</dd><dt>{t.accession}</dt><dd className="break-all font-mono">{evidence.source?.accession ?? "—"}</dd><dt>{t.date}</dt><dd>{formatDate(evidence.source?.filedAt, locale)}</dd><dt>{t.paragraph}</dt><dd className="font-mono">{evidence.claim.paragraph}</dd>
        </dl>
        {evidence.source && <a href={evidence.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-link hover:underline">{t.officialUrl}<ArrowUpRight size={16} /></a>}
        <p className="text-xs text-fg-muted">{t.sourceNotice}</p>
      </div>
    </dialog>}
  </EvidenceContext.Provider>;
}

export function SourceReference({ evidence, locale, label }: { evidence: BusinessEvidence; locale: Locale; label?: string }) {
  const open = useContext(EvidenceContext);
  const t = getMessages(locale).business;
  return <button type="button" onClick={(event) => open?.(evidence, event.currentTarget)} aria-label={`${t.evidence}: SEC 10-K · Item ${evidence.claim.section} · ${evidence.claim.paragraph}`} className="business-source-reference">
    {label ?? `SEC 10-K · Item ${evidence.claim.section}`}<ArrowUpRight aria-hidden="true" size={12} />
  </button>;
}
