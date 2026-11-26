import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { assembleEvent, type EventArticle } from "@/news/assemble";
import { clusterArticles, NEWS_CLUSTER_VERSION, serializeSeed } from "@/news/cluster";
import { contentTokens } from "@/news/text";
import { loadNewsContext } from "@/sync/news-job";
import { SupabaseNewsStore } from "@/sync/news-store";
import { argValue, type CommandDeps } from "./shared";

export async function repairNewsClusters(args: readonly string[], deps: CommandDeps) {
  const days = Number(argValue(args, "--days") ?? 7);
  const limit = Number(argValue(args, "--limit") ?? 120);
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error("--days must be between 1 and 30");
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("--limit must be between 1 and 500");
  const eventId = argValue(args, "--event");
  if (args.includes("--event") && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(eventId ?? "")) throw new Error("--event must be a UUID");
  const dryRun = args.includes("--dry-run");
  const { db, store: syncStore, log } = deps;
  const lease = "market-news-ingest";
  const holder = hostname() + ":recluster:" + process.pid;
  const now = new Date();
  if (!dryRun && !(await syncStore.acquireLease(lease, holder, 2 * 3_600_000))) throw new Error("Another news job holds the lease");

  try {
    const context = await loadNewsContext(db);
    const store = new SupabaseNewsStore(db);
    const since = new Date(now.getTime() - days * 86_400_000).toISOString();
    let query = db.from("news_events").select("id,rule_version,representative_article_id,article_count");
    if (eventId) query = query.eq("id", eventId);
    else query = query.gte("last_seen_at", since)
      .or("fingerprint.eq.pending,and(rule_version.neq." + NEWS_CLUSTER_VERSION + ",or(article_count.gt.25,and(has_official_source.eq.true,article_count.gt.1)))");
    const found = await query.order("last_seen_at", { ascending: false }).limit(limit);
    if (found.error) throw Error(found.error.message);
    const eventRows = found.data;
    if (eventId && eventRows.length === 0) throw new Error("Event not found");
    const articlesByEvent = await store.loadEventArticles(eventRows.map(({ id }) => id));
    let repaired = 0;
    let split = 0;
    for (const event of eventRows) {
      const articles = articlesByEvent.get(event.id) ?? [];
      if (articles.length === 0) continue;
      const { assignments, seeds } = clusterArticles(articles.map((article) => ({
        ...article,
        canonicalUrl: article.url,
        signals: { ...article.signals, tokens: contentTokens(article.title) },
      })), []);
      const groups = new Map<string, EventArticle[]>();
      for (const [index, key] of assignments) {
        const list = groups.get(key) ?? [];
        list.push(articles[index]!);
        groups.set(key, list);
      }
      const original = [...groups].find(([, group]) => group.some(({ id }) => id === event.representative_article_id))?.[0] ?? groups.keys().next().value;
      const partition = [...groups].map(([key, members]) => ({
        id: key === original ? event.id : randomUUID(),
        articles: members,
        event: assembleEvent(members, { ...context, now }),
        seed: serializeSeed(seeds.get(key)!),
      }));
      if (!dryRun) await store.recluster(event.id, event.rule_version, partition);
      repaired++;
      split += Math.max(0, partition.length - 1);
      log(event.id + ": " + articles.length + " stored articles → " + partition.length + " distinct events");
    }
    log((dryRun ? "Preview: " : "") + repaired + " groups checked · " + split + " splits");
  } finally {
    if (!dryRun) await syncStore.releaseLease(lease, holder);
  }
}
