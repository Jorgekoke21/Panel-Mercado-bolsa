import { parseNodeKey } from "@/knowledge/types";
import { eventPath } from "@/lib/event-routes";
import { companyPath, parseTickerParam } from "@/lib/ticker";

export const WATCH_STATES = {
  watching: ["En seguimiento", "Watching"],
  studying: ["En estudio", "Studying"],
  interested: ["Interés", "Interested"],
  portfolio: ["En cartera", "Portfolio"],
} as const;
export type WatchStatus = keyof typeof WATCH_STATES;
export const WATCH_KINDS = ["event", "article", "company", "market", "sector", "commodity", "view"] as const;
export type WatchKind = (typeof WATCH_KINDS)[number];
export type WatchTarget = { kind: WatchKind; href: string; title: string; detail?: string; eventUpdatedAt?: string; originalUrl?: string };
export type WatchEntry = WatchTarget & { status: WatchStatus; note: string; savedAt: string | null };
export const WATCH_PAGES = [
  { href: "/news", label: "worldPulse" }, { href: "/world", label: "world" },
  { href: "/markets", label: "markets" }, { href: "/sectors", label: "sectors" },
  { href: "/companies", label: "companies" }, { href: "/commodities", label: "commodities" },
] as const;
export const EVENT_ID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const EVENT_BATCH_LIMIT = 40;
export type SavedEventUpdate = { id: string; lastSeenAt: string; articleCount: number };

export function isWatchStatus(value: unknown): value is WatchStatus {
  return typeof value === "string" && Object.hasOwn(WATCH_STATES, value);
}

export function externalNewsUrl(value: string) {
  try {
    const url = new URL(value);
    if (value.length > 4096 || !["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

function watchHref(kind: WatchKind, href: string): string | null {
  if (kind === "article") return externalNewsUrl(href);
  if (kind === "view") {
    if (WATCH_PAGES.some((page) => page.href === href) || href === "/commodities?view=news") return href;
    if (!href.startsWith("/news?")) return null;
    const query = new URLSearchParams(href.slice(6));
    const view = query.get("view");
    const node = query.get("node");
    const clean = new URLSearchParams();
    if (view && ["markets", "companies", "sectors", "commodities", "macro", "geopolitics", "regulation", "technology"].includes(view)) clean.set("view", view);
    if (node && node.length <= 180 && parseNodeKey(node)) clean.set("node", node);
    return clean.size ? `/news?${clean}` : null;
  }
  if (kind === "event") {
    const id = href.startsWith("/news/event/") ? href.slice(12) : "";
    return EVENT_ID_PATTERN.test(id) ? eventPath(id.toLowerCase()) : null;
  }
  if (kind === "company") {
    const ticker = href.startsWith("/company/") && !href.slice(9).includes("/") ? parseTickerParam(href.slice(9)) : null;
    return ticker ? companyPath(ticker) : null;
  }
  const slug = "[a-z0-9]+(?:-[a-z0-9]+)*";
  const path = kind === "market" ? `index/${slug}` : kind === "commodity" ? `commodity/${slug}` : `(?:sector/${slug}|industry/${slug}(?:/${slug})?)`;
  return new RegExp(`^/${path}$`).test(href) ? href : null;
}

function textField(value: unknown, limit: number): string | undefined {
  return typeof value === "string" ? value.trim().slice(0, limit) || undefined : undefined;
}

function dateField(value: unknown): string | undefined {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined;
}

export function normalizeWatchTarget(value: unknown): WatchTarget | null {
  if (!value || typeof value !== "object" || !("kind" in value) || !("href" in value) || typeof value.href !== "string" || value.href.length > 4096) return null;
  const kind = WATCH_KINDS.find((kind) => kind === value.kind);
  if (!kind) return null;
  const href = watchHref(kind, value.href);
  const title = textField("title" in value ? value.title : null, 500);
  if (!href || !title) return null;
  const detail = textField("detail" in value ? value.detail : null, 240);
  const eventUpdatedAt = kind === "event" ? dateField("eventUpdatedAt" in value ? value.eventUpdatedAt : null) : undefined;
  const originalUrl = kind === "event" && "originalUrl" in value && typeof value.originalUrl === "string" ? externalNewsUrl(value.originalUrl) ?? undefined : undefined;
  return { kind, href, title, detail, eventUpdatedAt, originalUrl };
}

export function watchKey(target: WatchTarget) {
  return `${target.kind}:${target.href}`;
}

export function companyWatch(ticker: string, title = ticker): WatchTarget {
  return { kind: "company", href: companyPath(ticker), title, detail: ticker };
}

export function eventWatch(event: { id: string; lastSeenAt: string; source: string | null; originalUrl: string | null }, title: string): WatchTarget {
  return { kind: "event", href: eventPath(event.id), title, detail: event.source ?? undefined, eventUpdatedAt: event.lastSeenAt, originalUrl: event.originalUrl ?? undefined };
}

export function decodeWatchlist(raw: string | null, legacy: boolean): WatchEntry[] {
  if (!raw) return [];
  let values: unknown;
  try { values = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(values)) return [];
  const unique = new Map<string, WatchEntry>();
  for (const candidate of values as unknown[]) {
    if (!candidate || typeof candidate !== "object") continue;
    const ticker = legacy && "ticker" in candidate && typeof candidate.ticker === "string" ? parseTickerParam(candidate.ticker) : null;
    const target = normalizeWatchTarget(ticker ? companyWatch(ticker) : candidate);
    if (!target) continue;
    const status = "status" in candidate && isWatchStatus(candidate.status) ? candidate.status : "watching";
    const note = "note" in candidate && typeof candidate.note === "string" ? candidate.note : "";
    const savedAt = dateField("savedAt" in candidate ? candidate.savedAt : null) ?? null;
    const key = watchKey(target);
    if (!unique.has(key)) unique.set(key, { ...target, status, note, savedAt });
  }
  return [...unique.values()];
}
