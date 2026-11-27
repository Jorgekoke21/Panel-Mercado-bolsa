"use client";

import { EventLink } from "@/components/news/event-link";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Bookmark, Building2, ChartNoAxesCombined, Gem, Globe, Layers, Newspaper, Pencil, Trash2 } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass, tabItemClass } from "@/components/ui/styles";
import { Badge } from "@/components/ui/badge";
import { WatchButton } from "@/components/watchlist/watch-button";
import { editWatched, setWatched, useWatchlist } from "@/components/watchlist/store";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { parseTickerParam } from "@/lib/ticker";
import { companyWatch, EVENT_BATCH_LIMIT, externalNewsUrl, isWatchStatus, WATCH_PAGES, WATCH_STATES, watchKey, type SavedEventUpdate, type WatchEntry, type WatchTarget } from "@/lib/watchlist";
import { getMessages, type Locale } from "@/i18n/messages";
import type { SearchEntry } from "@/services/search";

const ICONS = { event: Newspaper, article: ArrowUpRight, company: Building2, market: ChartNoAxesCombined, sector: Layers, commodity: Gem, view: Globe };
const FILTERS = ["all", "event", "company", "market", "sector", "commodity", "view"] as const;
type Filter = typeof FILTERS[number];
const UPDATE_EMPTY = new Map<string, SavedEventUpdate>();

function useEventUpdates(ids: string) {
  const [state, setState] = useState<{ ids: string; data: Map<string, SavedEventUpdate>; failed: boolean }>();
  useEffect(() => {
    if (!ids) return;
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const values = ids.split(",");
        const batches: string[][] = [];
        for (let i = 0; i < values.length; i += EVENT_BATCH_LIMIT) batches.push(values.slice(i, i + EVENT_BATCH_LIMIT));
        const rows = await Promise.all(batches.map(async (batch) => {
          const response = await fetch("/api/watchlist/events?" + new URLSearchParams({ ids: batch.join(",") }), { signal: current.signal });
          if (!response.ok) throw new Error("Event updates unavailable");
          return await response.json() as SavedEventUpdate[];
        }));
        if (!current.signal.aborted) setState({ ids, data: new Map(rows.flat().map((row) => [row.id, row])), failed: false });
      } catch {
        if (!current.signal.aborted) setState((previous) => ({ ids, data: previous?.ids === ids ? previous.data : UPDATE_EMPTY, failed: true }));
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { request?.abort(); window.removeEventListener("focus", refresh); };
  }, [ids]);
  return state?.ids === ids ? state : undefined;
}

function groupFor(entry: WatchEntry): Filter {
  return entry.kind === "article" ? "event" : entry.kind;
}

function isNewCoverage(entry: WatchEntry, latest?: SavedEventUpdate) {
  return entry.kind === "event" && latest && Date.parse(latest.lastSeenAt) > Date.parse(entry.eventUpdatedAt ?? entry.savedAt ?? "");
}

function SavedRow({ entry, title, category, latest, unavailable, locale, report }: {
  entry: WatchEntry; title: string; category: string; latest?: SavedEventUpdate; unavailable: boolean; locale: Locale;
  report: (text: string, error?: boolean) => void;
}) {
  const es = locale === "es";
  const Icon = ICONS[entry.kind];
  const external = entry.kind === "article";
  const href = unavailable && entry.originalUrl ? entry.originalUrl : entry.href;
  const openExternally = external || (unavailable && Boolean(entry.originalUrl));
  const titleClass = "break-words font-semibold text-link hover:underline";
  const [pending, setPending] = useState(false);

  async function change(action: () => Promise<void>, message: string) {
    setPending(true);
    try { await action(); report(message); }
    catch { report(es ? "El navegador no pudo guardar el cambio." : "Your browser could not save the change.", true); }
    finally { setPending(false); }
  }

  return (
    <li className="flex min-w-0 gap-2.5 px-3 py-3 sm:gap-3 sm:px-4">
      <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-ctl border border-border bg-bg text-fg-secondary"><Icon size={15} aria-hidden /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
          <span>{category}</span>
          {entry.detail && <span className="break-all">{entry.detail}</span>}
          {isNewCoverage(entry, latest) && <Badge variant="accent">{es ? "Nueva cobertura" : "New coverage"}</Badge>}
        </div>
        <div className="mt-0.5 text-sm leading-snug">
          {openExternally ? <a href={href} target="_blank" rel="noopener noreferrer" className={titleClass}>{title} <span aria-hidden>↗</span></a>
            : unavailable ? <span className="break-words font-semibold">{title}</span>
            : entry.kind === "event" ? <EventLink eventId={entry.href.slice(12)} prefetch={false} className={titleClass}>{title}</EventLink>
            : <Link href={href} prefetch={false} className={titleClass}>{title}</Link>}
        </div>
        {latest && <p className="mt-1 text-xs text-fg-muted">{es ? "Última cobertura" : "Latest coverage"} {formatDateTime(latest.lastSeenAt, locale)} UTC · {latest.articleCount} {es ? (latest.articleCount === 1 ? "artículo" : "artículos") : (latest.articleCount === 1 ? "article" : "articles")}</p>}
        {unavailable && <p className="mt-1 text-xs text-fg-muted">{es ? (entry.originalUrl ? "Ficha no disponible · enlace a la fuente original" : "Ficha no disponible") : (entry.originalUrl ? "Event unavailable · original source link" : "Event unavailable")}</p>}
        {entry.note && <p className="mt-1 line-clamp-2 break-words text-xs text-fg-secondary">{entry.note}</p>}
        <details className="mt-1.5 text-xs">
          <summary className="w-fit cursor-pointer font-medium text-fg-muted hover:text-link"><Pencil size={11} className="mr-1 inline" aria-hidden />{WATCH_STATES[entry.status][es ? 0 : 1]} · {es ? "Editar" : "Edit"}</summary>
          <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const status = fields.get("status");
            if (isWatchStatus(status)) void change(() => editWatched(entry, { status, note: String(fields.get("note") ?? "") }), es ? "Cambios guardados." : "Changes saved.");
          }}>
            <label className="grid gap-1">{es ? "Estado" : "Status"}
              <select key={entry.status} name="status" defaultValue={entry.status} className={inputClass}>
                {Object.entries(WATCH_STATES).filter(([status]) => status !== "portfolio" || entry.kind === "company" || entry.status === "portfolio").map(([status, texts]) => <option key={status} value={status}>{texts[es ? 0 : 1]}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 flex-1 basis-40 gap-1">{es ? "Nota" : "Note"}
              <textarea key={entry.note} name="note" defaultValue={entry.note} maxLength={2000} rows={2} className={cn(inputClass, "h-auto w-full resize-y py-1")} />
            </label>
            <button type="submit" disabled={pending} className={buttonClass("secondary", "sm", "h-8")}>{es ? "Guardar cambios" : "Save changes"}</button>
          </form>
        </details>
      </div>
      <button type="button" disabled={pending} className={buttonClass("ghost", "sm", "size-8 border-transparent px-0 hover:text-negative")} title={es ? "Quitar" : "Remove"} aria-label={(es ? "Quitar " : "Remove ") + title} onClick={() => void change(() => setWatched(entry, false), es ? "Elemento retirado de Seguimiento." : "Item removed from Watchlist.")}>
        <Trash2 size={15} aria-hidden />
      </button>
    </li>
  );
}

export function WatchlistClient({ securities, initialTicker, locale }: { securities: SearchEntry[]; initialTicker: string; locale: Locale }) {
  const es = locale === "es";
  const { navigation } = getMessages(locale);
  const { entries, ready, unavailable } = useWatchlist();
  const [filter, setFilter] = useState<Filter>("all");
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [ticker, setTicker] = useState(initialTicker);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  const [saving, setSaving] = useState(false);
  const ids = entries.filter((entry) => entry.kind === "event").map((entry) => entry.href.slice(12)).sort().join(",");
  const updates = useEventUpdates(ids);
  const counts = new Map<Filter, number>();
  for (const entry of entries) counts.set(groupFor(entry), (counts.get(groupFor(entry)) ?? 0) + 1);
  const labels = { all: es ? "Todo" : "All", event: es ? "Noticias" : "News", company: navigation.companies, market: es ? "Índices" : "Indices", sector: navigation.sectors, commodity: navigation.commodities, view: es ? "Vistas" : "Views" };
  const byTicker = new Map(securities.map((security) => [security.ticker, security.name]));
  function titleFor(entry: WatchEntry) {
    if (entry.kind === "company") return byTicker.get(entry.detail ?? "") ?? entry.title;
    const page = entry.kind === "view" ? WATCH_PAGES.find((page) => page.href === entry.href) : undefined;
    return page ? navigation[page.label] : entry.title;
  }
  const eventUpdate = (entry: WatchEntry) => entry.kind === "event" ? updates?.data.get(entry.href.slice(12)) : undefined;
  const newCount = entries.filter((entry) => isNewCoverage(entry, eventUpdate(entry))).length;
  const term = search.trim().toLocaleLowerCase(locale);
  const matching = entries.filter((entry) => (
    (filter === "all" || groupFor(entry) === filter) &&
    (!showNewOnly || isNewCoverage(entry, eventUpdate(entry))) &&
    `${titleFor(entry)} ${entry.detail ?? ""} ${entry.note}`.toLocaleLowerCase(locale).includes(term)
  ));
  const rows = [...matching].sort((a, b) => Number(Boolean(isNewCoverage(b, eventUpdate(b)))) - Number(Boolean(isNewCoverage(a, eventUpdate(a)))));
  const report = (text: string, error = false) => setNotice({ text, error });

  async function save(target: WatchTarget) {
    setSaving(true);
    try {
      await setWatched(target, true);
      setFilter("all");
      setShowNewOnly(false);
      setSearch("");
      report(es ? "Guardado en Seguimiento." : "Saved to Watchlist.");
      return true;
    } catch {
      report(es ? "El navegador no pudo guardar el cambio." : "Your browser could not save the change.", true);
      return false;
    } finally { setSaving(false); }
  }

  async function addCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const symbol = parseTickerParam(ticker);
    if (!symbol || !byTicker.has(symbol)) { report(es ? "Elige un símbolo del catálogo." : "Choose a symbol from the catalog.", true); return; }
    if (await save(companyWatch(symbol, byTicker.get(symbol)))) setTicker("");
  }

  async function addArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const href = externalNewsUrl(String(fields.get("url") ?? "").trim());
    if (!href) { report(es ? "Introduce una dirección web HTTP o HTTPS válida." : "Enter a valid HTTP or HTTPS web address.", true); return; }
    const host = new URL(href).hostname;
    if (await save({ kind: "article", href, title: String(fields.get("title") ?? "").trim() || host, detail: host })) form.reset();
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border-strong pb-3">
        <div><h1 className="font-display text-[26px] leading-tight font-extrabold tracking-tight sm:text-[30px]">{navigation.watchlist}</h1>
          <p className="mt-1 text-xs text-fg-muted">{es ? "Guardado en este navegador" : "Saved in this browser"}{ready && !unavailable && <> · {entries.length} {es ? (entries.length === 1 ? "elemento" : "elementos") : (entries.length === 1 ? "item" : "items")}</>}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {(newCount > 0 || showNewOnly) && <button type="button" aria-pressed={showNewOnly} className={buttonClass(showNewOnly ? "secondary" : "ghost", "sm")} onClick={() => { setFilter("all"); setShowNewOnly(!showNewOnly); setSearch(""); }}>{newCount} {es ? "con nueva cobertura" : "with new coverage"}</button>}
          <a href="#watchlist-add" className="text-xs font-semibold text-link hover:underline xl:hidden">{es ? "Añadir contenido ↓" : "Add content ↓"}</a>
        </div>
      </header>
      {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-xs text-negative" : "text-xs text-fg-secondary"}>{notice.text}</p>}
      {unavailable && <p role="alert" className="text-xs text-negative">{es ? "El almacenamiento de este navegador no está disponible." : "Browser storage is unavailable."}</p>}
      <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0" aria-label={es ? "Contenido guardado" : "Saved content"}>
          {entries.length > 0 && (
            <div className="mb-2 flex flex-col gap-2">
              <div role="group" aria-label={es ? "Filtrar por tipo" : "Filter by type"} className="flex flex-wrap gap-1">
                {FILTERS.map((kind) => <button type="button" key={kind} aria-pressed={!showNewOnly && filter === kind} className={tabItemClass(!showNewOnly && filter === kind, "default", "px-2 text-xs")} onClick={() => { setFilter(kind); setShowNewOnly(false); }}>
                  {labels[kind]} <span className="num text-[10px] opacity-75">{kind === "all" ? entries.length : counts.get(kind) ?? 0}</span>
                </button>)}
              </div>
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={cn(inputClass, "w-full max-w-sm")} aria-label={es ? "Buscar en Seguimiento" : "Search Watchlist"} placeholder={es ? "Buscar por nombre, símbolo o nota" : "Search by name, symbol, or note"} />
            </div>
          )}
          {updates?.failed && <p role="status" className="mb-2 text-xs text-fg-muted">{es ? "La nueva cobertura no está disponible en este momento." : "New coverage is unavailable right now."}</p>}
          {!ready ? <p className="p-3 text-xs text-fg-muted">{es ? "Cargando seguimiento…" : "Loading watchlist…"}</p>
            : rows.length > 0 ? <ul className="divide-y divide-border rounded-card border border-border-strong bg-surface">
              {rows.map((entry) => <SavedRow key={watchKey(entry)} entry={entry} title={titleFor(entry)} category={entry.kind === "article" ? (es ? "Artículo externo" : "External article") : labels[groupFor(entry)]} latest={eventUpdate(entry)} unavailable={entry.kind === "event" && Boolean(updates && !updates.failed && !eventUpdate(entry))} locale={locale} report={report} />)}
            </ul>
            : !unavailable && <div className="rounded-card border border-border-strong bg-surface p-5">
              <Bookmark aria-hidden size={22} className="mb-2 text-fg-muted" />
              <h2 className="font-bold">{entries.length ? (es ? "Sin resultados" : "No matches") : (es ? "Aún no hay elementos guardados" : "No saved items yet")}</h2>
              <p className="mt-1 text-xs text-fg-muted">{entries.length ? (es ? "Prueba otra búsqueda o cambia el filtro." : "Try another search or filter.") : (es ? "Usa el marcador en noticias y fichas, o añade una vista desde aquí." : "Use the bookmark on news and detail pages, or add a view here.")}</p>
              {!entries.length && <Link href="/news" className="mt-3 inline-block text-xs font-semibold text-link hover:underline">{navigation.worldPulse} →</Link>}
            </div>}
        </section>
        <aside id="watchlist-add" className="grid min-w-0 scroll-mt-16 gap-2">
          <Panel title={es ? "Vistas para seguir" : "Views to follow"} className="border border-border-strong">
            <ul className="divide-y divide-border">
              {WATCH_PAGES.map(({ href, label }) => <li key={href} className="flex min-w-0 items-center justify-between gap-2 px-3 py-1.5">
                <Link href={href} className="text-xs font-semibold text-link hover:underline">{navigation[label]}</Link>
                <WatchButton target={{ kind: "view", href, title: navigation[label] }} compact />
              </li>)}
            </ul>
          </Panel>
          <Panel title={es ? "Añadir empresa" : "Add company"} className="border border-border-strong">
            <form onSubmit={addCompany} className="flex items-end gap-2 p-3">
              <label className="grid min-w-0 flex-1 gap-1 text-xs">{es ? "Símbolo" : "Symbol"}
                <input value={ticker} onChange={(event) => setTicker(event.target.value)} list="watchlist-symbols" className={cn(inputClass, "w-full")} placeholder="NVDA" maxLength={18} required />
              </label>
              <datalist id="watchlist-symbols">{securities.map((entry) => <option key={entry.ticker} value={entry.ticker}>{entry.name}</option>)}</datalist>
              <button type="submit" disabled={saving || !ready || unavailable} className={buttonClass("primary", "sm", "h-8")}>{es ? "Añadir" : "Add"}</button>
            </form>
          </Panel>
          <details className="rounded-card border border-border-strong bg-surface">
            <summary className="cursor-pointer px-3 py-2.5 text-xs font-bold text-link">{es ? "Guardar un enlace de noticia" : "Save a news link"}</summary>
            <form onSubmit={addArticle} className="grid gap-2 border-t border-border p-3">
              <label className="grid gap-1 text-xs">URL<input name="url" type="url" required maxLength={4096} placeholder="https://" className={cn(inputClass, "w-full")} /></label>
              <label className="grid gap-1 text-xs">{es ? "Título (opcional)" : "Title (optional)"}<input name="title" maxLength={500} className={cn(inputClass, "w-full")} /></label>
              <button type="submit" disabled={saving || !ready || unavailable} className={buttonClass("secondary", "sm", "w-fit")}>{es ? "Guardar enlace" : "Save link"}</button>
            </form>
          </details>
        </aside>
      </div>
    </>
  );
}
