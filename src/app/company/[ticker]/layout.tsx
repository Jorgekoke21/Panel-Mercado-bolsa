import type { Metadata } from "next";
import Link from "next/link";
import { EntityHeader } from "@/components/entity/entity-header";
import { EntityPage } from "@/components/entity/entity-page";
import { IndexBadge } from "@/components/market/index-badge";
import { PerformanceBadge } from "@/components/market/performance-badge";
import { DataProvenanceBadge } from "@/components/states/data-provenance-badge";
import { TabNav } from "@/components/ui/tab-nav";
import { formatPrice } from "@/lib/format";
import { companyPath } from "@/lib/routes";
import { loadCompanyHeader } from "./load";
import { getServerMessages } from "@/i18n/server";
import { timeRangeLabel } from "@/i18n/domain";
import { parseTickerParam } from "@/lib/ticker";

export async function generateMetadata({ params }: LayoutProps<"/company/[ticker]">): Promise<Metadata> {
  const { ticker } = await params;
  return { title: parseTickerParam(ticker) ?? "MarketRadar" };
}

export default async function CompanyLayout({ children, params }: LayoutProps<"/company/[ticker]">) {
  const { ticker } = await params;
  const [{ locale, messages }, header] = await Promise.all([getServerMessages(), loadCompanyHeader(ticker)]);
  const { security, row, provenance } = header;
  const s = row.snapshot;

  return (
    <EntityPage>
      <EntityHeader
        locale={locale}
        title={security.companyName}
        code={security.ticker}
        crumbs={header.crumbs}
        meta={
          <>
            <span title={security.exchange.name}>{security.exchange.acronym ?? security.exchange.mic}{security.shareClass ? ' · ' + (locale === "es" ? "Clase " : "Class ") + security.shareClass : ""}</span>
            {header.memberships.map((m) => (
              <IndexBadge key={m.indexId} slug={m.indexSlug} label={m.indexShortName ?? m.indexName} kind={m.indexKind} />
            ))}
            {header.otherListings.map((listing) => (
              <Link key={listing.securityId} href={companyPath(listing.ticker)} className="font-mono font-semibold text-link hover:underline">
                {listing.ticker}
              </Link>
            ))}
            <Link href={"/watchlist?ticker=" + encodeURIComponent(security.ticker)} className="font-semibold text-link hover:underline">
              {locale === "es" ? "Añadir a seguimiento" : "Add to watchlist"}
            </Link>
          </>
        }
        aside={
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="num font-display text-[27px] leading-tight font-extrabold text-fg">{formatPrice(s?.price, security.currency, locale)}</span>
              <PerformanceBadge value={s?.returns["1D"]} variant="pill" arrow label={timeRangeLabel(locale, "1D")} className="text-xs" />
            </div>
            <DataProvenanceBadge provenance={provenance} />
          </>
        }
      />

      <TabNav
        label={messages.company.companySections}
        compact
        items={[
          { label: messages.company.overview, href: companyPath(security.ticker) },
          { label: messages.company.technical, href: companyPath(security.ticker, "technical") },
          { label: messages.company.earnings, href: companyPath(security.ticker, "earnings") },
          { label: messages.company.financials, href: companyPath(security.ticker, "financials") },
          { label: messages.company.valuation, href: companyPath(security.ticker, "valuation") },
          { label: locale === "es" ? "Negocio" : "Business", href: companyPath(security.ticker, "business") },
          { label: messages.company.news, href: companyPath(security.ticker, "news") },
          { label: messages.company.peers, href: companyPath(security.ticker, "peers") },
          { label: messages.company.ai, href: companyPath(security.ticker, "ai"), tone: "ai" },
        ]}
      />
      {children}
    </EntityPage>
  );
}
