"use client";
import { useState } from "react";
import { EventList } from "@/components/news/event-card";
import { segmentGroupClass, segmentItemClass } from "@/components/ui/styles";
import { commodityCopy } from "@/i18n/commodities";
import { useI18n } from "@/i18n/provider";
import type { EventCardVM } from "@/services/news";

const filters = ["all", "macro", "geopolitics", "supply", "demand", "corporate", "regulation"] as const;
type Filter = typeof filters[number];
export function commodityEventMatches(e: EventCardVM, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "regulation") return ["REGULATION", "SANCTIONS_EXPORT_CONTROLS", "TRADE_TARIFFS"].includes(e.type);
  if (filter === "supply") return e.impacts.some((i) => i.mechanism === "supply_constraint") || e.type === "SUPPLY_CHAIN_LOGISTICS";
  if (filter === "demand") return e.impacts.some((i) => i.mechanism === "demand") || e.type === "AI_DATA_CENTERS";
  return e.family === filter;
}
export function CommodityNews({ events, now, pageSize = 10 }: { events: EventCardVM[]; now?: Date; pageSize?: number }) {
  const { locale } = useI18n();
  const c = commodityCopy(locale);
  const [filter, setFilter] = useState<Filter>("all");
  const [visible, setVisible] = useState(pageSize);
  const filtered = events.filter((e) => commodityEventMatches(e, filter));
  return <><div className="p-2"><div role="group" aria-label={c.news} className={`${segmentGroupClass} flex-wrap`}>
    {filters.map((f) => <button key={f} type="button" aria-pressed={filter === f} className={segmentItemClass(filter === f)} onClick={() => { setFilter(f); setVisible(pageSize); }}>{c[f]}</button>)}
  </div></div><EventList events={filtered.slice(0, visible)} now={now} empty={c.noNews} /><div className="flex items-center justify-between gap-2 p-3 text-xs text-fg-muted"><span>{Math.min(visible, filtered.length)} / {filtered.length} {c.shown}</span>{visible < filtered.length && <button className={segmentItemClass(false)} onClick={() => setVisible((count) => count + pageSize)}>{c.loadMore}</button>}</div></>;
}
