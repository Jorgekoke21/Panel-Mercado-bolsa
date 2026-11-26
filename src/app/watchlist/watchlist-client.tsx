"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { companyPath } from "@/lib/routes";
import { parseTickerParam } from "@/lib/ticker";
import type { Locale } from "@/i18n/messages";
import type { SearchEntry } from "@/services/search";

const STORAGE_KEY = "marketradar.watchlist.v1";
const STATES = {
  watching: ["En seguimiento", "Watching"],
  studying: ["En estudio", "Studying"],
  interested: ["Interés", "Interested"],
  portfolio: ["En cartera", "Portfolio"],
} as const;
type Status = keyof typeof STATES;
type Entry = { ticker: string; status: Status; note: string };
const statuses = Object.keys(STATES) as Status[];

function read(): string | null {
  try { return localStorage.getItem(STORAGE_KEY) ?? "[]"; } catch { return null; }
}

function subscribe(callback: () => void) {
  const sync = (event: StorageEvent) => { if (event.key === null || event.key === STORAGE_KEY) callback(); };
  window.addEventListener("storage", sync);
  window.addEventListener(STORAGE_KEY, callback);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(STORAGE_KEY, callback);
  };
}

function entriesFrom(raw: string | null): Entry[] {
  try {
    const items: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(items)) return [];
    return items.filter((entry): entry is Entry => entry && typeof entry.ticker === "string" &&
      !!parseTickerParam(entry.ticker) && statuses.includes(entry.status) && typeof entry.note === "string");
  } catch { return []; }
}

export function WatchlistClient({ securities, initialTicker, locale }: { securities: SearchEntry[]; initialTicker: string; locale: Locale }) {
  const es = locale === "es";
  const rows = entriesFrom(useSyncExternalStore(subscribe, read, () => null));
  const [ticker, setTicker] = useState(initialTicker);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const names = new Map(securities.map((entry) => [entry.ticker, entry.name]));
  const report = (text: string, error = false) => setNotice({ text, error });

  function update(transform: (current: Entry[]) => Entry[], success: string) {
    try {
      const next = transform(entriesFrom(read()));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(STORAGE_KEY));
      report(success);
    } catch {
      report(es ? "El navegador no ha podido guardar los cambios." : "Your browser could not save the changes.", true);
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const symbol = parseTickerParam(ticker);
    if (!symbol || !names.has(symbol)) {
      report(es ? "Elige un símbolo del catálogo." : "Choose a symbol from the catalog.", true);
      return;
    }
    update((current) => current.some((entry) => entry.ticker === symbol) ? current : [...current, { ticker: symbol, status: "watching", note: "" }], es ? "Empresa en seguimiento." : "Company on the watchlist.");
    setTicker("");
  }

  return (
    <Panel title={es ? "Seguimiento" : "Watchlist"} subtitle={es ? "Guardado en este navegador" : "Saved in this browser"}>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2 border-b border-border p-3">
        <label className="flex flex-col gap-1 text-xs font-semibold">
          {es ? "Símbolo" : "Symbol"}
          <input value={ticker} onChange={(event) => setTicker(event.target.value)} list="watchlist-symbols" className={inputClass} placeholder="NVDA" maxLength={18} required />
        </label>
        <datalist id="watchlist-symbols">
          {securities.map((entry) => <option key={entry.ticker} value={entry.ticker}>{entry.name}</option>)}
        </datalist>
        <button type="submit" className={buttonClass("primary", "sm", "h-8")}>{es ? "Añadir" : "Add"}</button>
        {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-xs text-negative" : "text-xs text-fg-muted"}>{notice.text}</p>}
      </form>
      {rows.length === 0 ? <p className="p-3 text-sm text-fg-muted">{es ? "Añade una empresa para guardar su estado y tus notas." : "Add a company to save its status and your notes."}</p> : (
        <ul className="divide-y divide-border">
          {rows.map((entry) => (
            <li key={entry.ticker} className="p-3">
              <form
                className="grid items-end gap-2 md:grid-cols-[minmax(8rem,1fr)_auto_minmax(12rem,2fr)_auto_auto]"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const status = String(fields.get("status")) as Status;
                  if (!statuses.includes(status)) return;
                  const note = String(fields.get("note") ?? "").trim().slice(0, 2000);
                  update((current) => current.map((item) => item.ticker === entry.ticker ? { ...item, status, note } : item), es ? "Cambios guardados." : "Changes saved.");
                }}
              >
                <div>
                  <Link href={companyPath(entry.ticker)} className="font-mono font-bold text-link hover:underline">{entry.ticker}</Link>
                  <p className="text-xs text-fg-muted">{names.get(entry.ticker)}</p>
                </div>
                <label className="flex flex-col gap-1 text-xs">
                  {es ? "Estado" : "Status"}
                  <select key={entry.status} name="status" defaultValue={entry.status} className={inputClass}>
                    {statuses.map((status) => <option key={status} value={status}>{STATES[status][es ? 0 : 1]}</option>)}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1 text-xs">
                  {es ? "Nota" : "Note"}
                  <textarea key={entry.note} name="note" defaultValue={entry.note} maxLength={2000} className={inputClass + " min-h-8 resize-y py-1"} />
                </label>
                <button type="submit" className={buttonClass("secondary", "sm", "h-8")}>{es ? "Guardar" : "Save"}</button>
                <button type="button" className={buttonClass("ghost", "sm", "h-8")} onClick={() => update((current) => current.filter((item) => item.ticker !== entry.ticker), es ? "Empresa retirada." : "Company removed.")}>{es ? "Quitar" : "Remove"}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
