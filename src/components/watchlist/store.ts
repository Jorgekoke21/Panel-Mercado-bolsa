"use client";

import { useSyncExternalStore } from "react";
import { decodeWatchlist, normalizeWatchTarget, watchKey, type WatchEntry, type WatchStatus, type WatchTarget } from "@/lib/watchlist";

const STORAGE_KEY = "marketradar.watchlist.v2";
const LEGACY_KEY = "marketradar.watchlist.v1";
const INITIAL = { entries: [] as WatchEntry[], ready: false, unavailable: false };
const UNAVAILABLE = { ...INITIAL, ready: true, unavailable: true };
let cachedRaw: string | null | undefined;
let cachedLegacy: boolean;
let snapshot = INITIAL;

function getSnapshot() {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    const legacy = current === null;
    const raw = legacy ? localStorage.getItem(LEGACY_KEY) : current;
    if (raw !== cachedRaw || legacy !== cachedLegacy) {
      cachedRaw = raw;
      cachedLegacy = legacy;
      snapshot = { entries: decodeWatchlist(raw, legacy), ready: true, unavailable: false };
    }
    return snapshot;
  } catch { return UNAVAILABLE; }
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY || event.key === LEGACY_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_KEY, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_KEY, callback);
  };
}

export function useWatchlist() {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL);
}

async function mutate(transform: (entries: WatchEntry[]) => WatchEntry[]) {
  function write() {
    const current = getSnapshot();
    if (current.unavailable) throw new Error("Watchlist storage unavailable");
    const next = transform(current.entries);
    if (next === current.entries) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_KEY));
  }
  // Serialize read-modify-write across tabs on browsers that support Web Locks.
  if (navigator.locks) await navigator.locks.request(STORAGE_KEY, write);
  else write();
}

export async function setWatched(target: WatchTarget, saved: boolean) {
  const clean = normalizeWatchTarget(target);
  if (!clean) throw new Error("Invalid watch target");
  const key = watchKey(clean);
  await mutate((entries) => {
    const exists = entries.some((entry) => watchKey(entry) === key);
    if (exists === saved) return entries;
    return saved ? [{ ...clean, savedAt: new Date().toISOString(), status: "watching", note: "" }, ...entries] : entries.filter((entry) => watchKey(entry) !== key);
  });
}

export async function editWatched(entry: WatchEntry, patch: { status: WatchStatus; note: string }) {
  await mutate((entries) => entries.map((item) => watchKey(item) === watchKey(entry) ? { ...item, status: patch.status, note: patch.note.trim().slice(0, 2000) } : item));
}

export async function markEventSeen(href: string, lastSeenAt: string) {
  const observed = Date.parse(lastSeenAt);
  if (!Number.isFinite(observed)) return;
  await mutate((entries) => {
    const entry = entries.find((item) => item.kind === "event" && item.href === href);
    if (!entry || observed <= Date.parse(entry.eventUpdatedAt ?? entry.savedAt ?? "")) return entries;
    return entries.map((item) => item === entry ? { ...entry, eventUpdatedAt: lastSeenAt } : item);
  });
}
