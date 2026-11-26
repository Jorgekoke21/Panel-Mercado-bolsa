import { EntityPage } from "@/components/entity/entity-page";
import { getRepositories } from "@/data/registry";
import { getServerMessages } from "@/i18n/server";
import { parseTickerParam } from "@/lib/ticker";
import { getSearchIndex } from "@/services/search";
import { WatchlistClient } from "./watchlist-client";

export default async function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  const [{ locale, messages }, query, securities] = await Promise.all([getServerMessages(), searchParams, getSearchIndex(getRepositories())]);
  const ticker = typeof query.ticker === "string" ? parseTickerParam(query.ticker) : null;
  return <EntityPage><h1 className="sr-only">{messages.navigation.watchlist}</h1><WatchlistClient securities={securities} initialTicker={ticker ?? ""} locale={locale} /></EntityPage>;
}
