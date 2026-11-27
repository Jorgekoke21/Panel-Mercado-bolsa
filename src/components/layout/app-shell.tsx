import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { MarketDataStatusSummary } from "@/data/repositories/market-data-repository";
import type { SearchEntry } from "@/services/search";
import { CompanySearch } from "./company-search";
import { Sidebar } from "./sidebar";
import { LanguageSwitcher } from "./language-switcher";
import { getMessages, type Locale, interpolate } from "@/i18n/messages";
import { formatDate } from "@/lib/format";

/** Marco de la terminal: barra lateral + barra superior (buscador protagonista, estado de datos, idioma) + contenido. */
export function AppShell({
  children,
  searchEntries,
  marketStatus,
  universeSize,
  locale,
}: {
  children: ReactNode;
  searchEntries: SearchEntry[];
  marketStatus: MarketDataStatusSummary | null;
  universeSize: number;
  locale: Locale;
}) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b-2 border-border-brand bg-bg pr-2 pl-24 md:gap-3 md:pr-3 md:pl-4">
          <CompanySearch entries={searchEntries} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <MarketStatusBadge status={marketStatus} universeSize={universeSize} locale={locale} />
            <LanguageSwitcher />
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Estado global de los datos de mercado: REAL (todas las securities con la última sesión), PARTIAL o
 * DEMO.
 */
function MarketStatusBadge({ status, universeSize, locale }: { status: MarketDataStatusSummary | null; universeSize: number; locale: Locale }) {
  const messages = getMessages(locale);
  const equityLabel = locale === "es" ? "Acciones" : "Equities";
  if (!status || status.realSecurities === 0) {
    return (
      <Badge variant="demo" title={locale === "es" ? "Precios de acciones de demostración" : "Demo equity prices"}>
        <span>{equityLabel} · Demo</span>
      </Badge>
    );
  }
  const partial = universeSize > 0 && status.realSecurities < universeSize;
  const title = `${interpolate(messages.market.endOfDayPrices, { provider: status.sourceLabel ?? (locale === "es" ? "el proveedor" : "the provider"), date: formatDate(status.asOf, locale) })} ${status.realSecurities}/${universeSize} ${locale === "es" ? "valores tienen datos reales" : "securities have real data"}${partial ? messages.market.missingRemainder : ""}.`;
  const state = partial ? (locale === "es" ? "parcial" : "partial") : "real";
  return (
    <Badge variant={partial ? "warning" : "official"} title={title}>
      <span className="hidden xl:inline">{equityLabel} · {state} ·</span>
      <span className="sr-only xl:hidden">{equityLabel}, {state}</span>
      <span>{universeSize > 0 ? `${status.realSecurities}/${universeSize}` : "EOD"}</span>
      <span className="hidden xl:inline">· EOD {formatDate(status.asOf, locale)}</span>
    </Badge>
  );
}
