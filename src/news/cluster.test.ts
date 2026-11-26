import { describe, expect, it } from "vitest";
import type { ProcessedArticle, RawArticle } from "@/domain/news";
import { buildUniverse } from "@/knowledge/universe";
import { clusterArticles, deserializeSeed, serializeSeed } from "./cluster";
import { buildGazetteer } from "./entities";
import { processArticle } from "./process";
import { contentTokens } from "./text";

const NOW = new Date("2026-11-26T18:00:00Z");
const gazetteer = buildGazetteer(buildUniverse([], new Map()));

function article(headline: string, hours: number, overrides: Partial<RawArticle> = {}): ProcessedArticle {
  return processArticle({
    sourceId: "news", title: headline, publishedAt: new Date(NOW.getTime() - hours * 3_600_000).toISOString(),
    url: "https://example.test/" + encodeURIComponent(headline) + "/" + hours, publisher: "Example",
    language: "en", timeBasis: "published", ...overrides,
  }, gazetteer, { now: NOW, relevanceScope: "media", sourceTier: overrides.sourceId === "sec-8k" ? 1 : 3 });
}

function companyNews(headline: string, hours: number) {
  const story = article(headline, hours);
  story.signals.type = "GUIDANCE";
  story.signals.links = [{ node: "company:nvda", relation: "DIRECT", method: "ticker", confidence: 1, evidence: "NVDA", subject: true }];
  return story;
}

describe("news clustering", () => {
  it("separates official filings with the same item label and never merges them into a media group", () => {
    const title = "Nvidia files Form 8-K: Departure or Appointment of Directors or Officers";
    const first = article(title, 18, { sourceId: "sec-8k", hints: { accession: "0000000000-26-000001" } });
    const second = article(title, 17, { sourceId: "sec-8k", hints: { accession: "0000000000-26-000002" } });
    const copy = article(title, 16, { sourceId: "sec-8k", hints: first.hints });
    expect(first.titleHash).not.toBe(second.titleHash);
    expect(copy.titleHash).toBe(first.titleHash);
    expect(clusterArticles([first, second, article(title, 14)], []).seeds.size).toBe(3);
  });

  it("separates unrelated announcements by the same company", () => {
    const revenue = companyNews("Nvidia raises revenue guidance after record data center chip orders", 10);
    const exportBan = companyNews("Nvidia warns of new restrictions on accelerator exports to China", 8);
    expect(clusterArticles([revenue, exportBan], []).seeds.size).toBe(2);
  });

  it("keeps the time window anchored across serializations", () => {
    const title = "Nvidia raises revenue guidance after record data center chip orders";
    const first = companyNews(title, 30);
    const second = companyNews(title + " following strong demand", 12);
    const later = companyNews(title, 1);
    const initial = clusterArticles([first, second], []);
    const seed = initial.seeds.get("new:0")!;
    expect(initial.seeds.size).toBe(1);
    const persisted = deserializeSeed({
      id: "persisted", type: seed.type, secondaryTypes: [], articleCount: 2,
      firstSeenAt: first.publishedAt, lastSeenAt: second.publishedAt,
    }, serializeSeed(seed));
    expect(persisted.tokenCounts.size).toBe(contentTokens(title).length);
    expect(clusterArticles([later], [persisted]).assignments.get(0)).not.toBe("persisted");
  });

  it("keeps opposite market updates separate even when much of the title matches", () => {
    const titles = ["Nasdaq falls as Nvidia and other large chip stocks trade lower", "Nasdaq rises as Nvidia and other large chip stocks trade higher"];
    const stories = titles.map((title, index) => {
      const story = article(title, 6 - index);
      story.signals.type = "MARKET_MOVE";
      return story;
    });
    expect(clusterArticles(stories, []).seeds.size).toBe(2);
  });
});
