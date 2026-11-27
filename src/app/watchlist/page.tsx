import { EntityPage } from "@/components/entity/entity-page";
import { getRepositories } from "@/data/registry";
import { getServerMessages } from "@/i18n/server";
import { parseTickerParam } from "@/lib/ticker";
import { getSearchIndex } from "@/services/search";
import { WatchlistClient } from "./watchlist-client";

export async function generateMetadata() {
  return { title: (await getServerMessages()).messages.navigation.watchlist };
}

export default async function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  const [{ locale }, query, securities] = await Promise.all([getServerMessages(), searchParams, getSearchIndex(getRepositories())]);
  const ticker = typeof query.ticker === "string" ? parseTickerParam(query.ticker) : null;
  return <EntityPage><WatchlistClient key={ticker ?? ""} securities={securities} initialTicker={ticker ?? ""} locale={locale} /></EntityPage>;
}
