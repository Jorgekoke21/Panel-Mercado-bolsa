import { appendFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { getSyncEnv } from "@/config/sync-env";
import type { Database } from "@/data/supabase/database.types";
import { headlineCacheKey, localizeHeadlines, type HeadlineInput } from "@/translation/headlines";
import { headlineProvider, SupabaseHeadlineCache } from "@/translation/server";

async function main() {
  const env = getSyncEnv();
  const db = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const provider = headlineProvider(120_000);
  if (!provider) throw new Error("Headline translation is disabled");
  const cache = new SupabaseHeadlineCache(db);
  const events: { id: string; title: string; representative_article_id: number | null }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("news_events").select("id,title,representative_article_id").neq("fingerprint", "pending").order("last_seen_at", { ascending: false }).order("id").range(offset, offset + 999);
    if (error) throw new Error(`Headline events: ${error.message}`);
    events.push(...data ?? []);
    if ((data?.length ?? 0) < 1000) break;
  }
  const ids = [...new Set((events ?? []).flatMap(e => e.representative_article_id === null ? [] : [e.representative_article_id]))];
  const articles = new Map<number, { language: string | null; url: string; publisher: string }>();
  for (let start = 0; start < ids.length; start += 100) {
    const response = await db.from("news_articles").select("id,language,url,publisher").in("id", ids.slice(start, start + 100));
    if (response.error) throw new Error(`Headline sources: ${response.error.message}`);
    for (const article of response.data ?? []) articles.set(article.id, article);
  }
  const items: HeadlineInput[] = (events ?? []).map(event => {
    const article = event.representative_article_id === null ? undefined : articles.get(event.representative_article_id);
    return { id: event.id, title: event.title, originalLanguage: article?.language ?? null, originalUrl: article?.url ?? null, source: article?.publisher ?? null };
  });
  // Detail pages also display titles from every original source, using the same cache keys.
  for (let start = 0; start < events.length; start += 100) {
    const eventIds = events.slice(start, start + 100).map((event) => event.id);
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.from("news_articles").select("id,event_id,title,language,url,publisher").in("event_id", eventIds).order("id").range(offset, offset + 999);
      if (error) throw new Error(`Headline source titles: ${error.message}`);
      for (const article of data ?? []) {
        if (article.event_id) items.push({ id: article.event_id, title: article.title, originalLanguage: article.language, originalUrl: article.url, source: article.publisher });
      }
      if ((data?.length ?? 0) < 1000) break;
    }
  }
  const requestedLimit = Number(process.env.HEADLINE_TRANSLATION_LIMIT || 24);
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 10000) throw new Error("HEADLINE_TRANSLATION_LIMIT must be between 1 and 10000");
  let pendingCount = 0;
  let failures = 0;
  for (const locale of ["es", "en"] as const) {
    const candidates = [...new Map(items.filter(item => item.originalLanguage?.toLowerCase().split(/[-_]/)[0] !== locale && item.title.trim()).map(item => [headlineCacheKey(item, locale, provider), item])).values()];
    const cached = await cache.getMany(candidates.map(item => headlineCacheKey(item, locale, provider)));
    const pending = candidates.filter(item => !cached.get(headlineCacheKey(item, locale, provider))?.trim());
    pendingCount += pending.length;
    console.log(`Headlines ${locale}: ${pending.length} pending`);
    if (!process.argv.includes("--plan")) {
      const translated = await localizeHeadlines(pending.slice(0, requestedLimit), locale, provider, cache, { requireCacheWrite: true });
      const succeeded = translated.filter(item => item.headline.status === "translated").length;
      failures += translated.length - succeeded;
      console.log(`Headlines ${locale}: ${succeeded} cached, ${translated.length - succeeded} deferred`);
      console.log(`Headlines ${locale}: ${pending.length - succeeded} remaining`);
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\nHeadlines ${locale} · ${succeeded} saved · ${pending.length - succeeded} pending\n`);
    }
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `needs_translation=${pendingCount > 0}\n`);
  if (failures > 0) process.exitCode = 1;
}

main().catch(() => { console.error("Headline cache update failed; original titles remain available."); process.exitCode = 1; });
