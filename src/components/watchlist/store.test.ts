// @vitest-environment jsdom
import { decodeWatchlist, companyWatch, normalizeWatchTarget, watchKey } from "@/lib/watchlist";
import { editWatched, markEventSeen, setWatched } from "./store";

const legacyKey = "marketradar.watchlist.v1";
const key = "marketradar.watchlist.v2";
const event = { kind: "event", href: "/news/event/4c1c828e-d58e-4973-9398-7dd36c191510", title: "Tariffs", eventUpdatedAt: "2026-11-24T10:00:00Z" } as const;

beforeEach(() => localStorage.clear());

it("carries legacy companies, status and notes forward and never duplicates a ticker", async () => {
  localStorage.setItem(legacyKey, JSON.stringify([{ ticker: "BRK-B", status: "portfolio", note: "Nota existente" }]));
  await setWatched(event, true);
  await setWatched(companyWatch("BRK.B", "Berkshire Hathaway"), true);
  const entries = decodeWatchlist(localStorage.getItem(key), false);
  expect(entries).toHaveLength(2);
  expect(entries[1]).toMatchObject({ href: "/company/BRK.B", status: "portfolio", note: "Nota existente" });
  await setWatched(companyWatch("BRK.B"), false);
  expect(decodeWatchlist(localStorage.getItem(key), false).map(watchKey)).toEqual([watchKey(event)]);
});

it("marks newer coverage as read without overwriting edits or resetting the date backwards", async () => {
  await setWatched(event, true);
  const [entry] = decodeWatchlist(localStorage.getItem(key), false);
  await editWatched(entry!, { status: "studying", note: "Revisar la fuente" });
  await markEventSeen(event.href, "2026-11-26T10:00:00Z");
  await markEventSeen(event.href, "2026-11-25T10:00:00Z");
  expect(decodeWatchlist(localStorage.getItem(key), false)[0]).toMatchObject({ status: "studying", note: "Revisar la fuente", eventUpdatedAt: "2026-11-26T10:00:00.000Z" });
});

it("canonicalizes saved filters and rejects external URLs that are unsafe to open", () => {
  expect(normalizeWatchTarget({ kind: "view", title: "Markets in China", href: "/news?node=country:CN&view=markets&ignored=1" })?.href).toBe("/news?view=markets&node=country%3ACN");
  expect(normalizeWatchTarget({ kind: "event", title: "Invalid", href: "/news/event/../watchlist" })).toBeNull();
  expect(normalizeWatchTarget({ kind: "view", title: "Invalid", href: "//example.test/news" })).toBeNull();
  expect(normalizeWatchTarget({ kind: "article", title: "Invalid", href: "javascript:alert(1)" })).toBeNull();
  expect(normalizeWatchTarget({ kind: "article", title: "Invalid", href: "https://user:password@example.test/" })).toBeNull();
});
