import type { ReactNode } from "react";
import { ClassificationBreadcrumb } from "@/components/market/classification-breadcrumb";
import type { EntityCrumb } from "@/domain/entity";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/messages";
import { classificationLabel } from "@/i18n/classification";

interface EntityHeaderProps {
  title: string;
  /** Código o ticker junto al título. */
  code?: string;
  crumbs?: EntityCrumb[];
  /** Badges (índice oficial/sintético, taxonomía, índices, país…). */
  badges?: ReactNode;
  /** Datos de contexto en línea (bolsa, divisa, nº de componentes…). */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Bloque derecho (precio, rendimiento, selector de periodo). */
  aside?: ReactNode;
  locale?: Locale;
}

export function EntityHeader({ title, code, crumbs = [], badges, meta, actions, aside, locale = DEFAULT_LOCALE }: EntityHeaderProps) {
  const breadcrumb = crumbs.map((crumb) => ({ ...crumb, label: classificationLabel(locale, crumb.label) }));
  return (
    <header className="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border-strong px-0.5 pb-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <ClassificationBreadcrumb crumbs={breadcrumb.filter((crumb, i) => crumb.label !== breadcrumb[i + 1]?.label)} />
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-tight break-words text-fg sm:text-[30px]">{title}</h1>
          {code && <span className="rounded-chip border border-border-strong px-1.5 text-xs font-semibold text-fg-secondary">{code}</span>}
          {actions}
        </div>
        {(badges || meta) && <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-secondary">{badges}{meta}</div>}
      </div>
      {aside && <div className="flex min-w-0 max-w-full flex-col items-start gap-1 sm:items-end">{aside}</div>}
    </header>
  );
}
