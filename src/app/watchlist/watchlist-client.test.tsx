// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { markEventSeen, setWatched } from "@/components/watchlist/store";
import { WatchlistClient } from "./watchlist-client";

it("filters by new coverage and clears the indicator once the event has been read", async () => {
  localStorage.clear();
  const id = "4c1c828e-d58e-4973-9398-7dd36c191510";
  const href = `/news/event/${id}`;
  const lastSeenAt = "2026-11-26T15:00:00Z";
  const fetchUpdates = vi.fn(async () => Response.json([{ id, lastSeenAt, articleCount: 6 }]));
  vi.stubGlobal("fetch", fetchUpdates);
  try {
    await setWatched({ kind: "event", href, title: "Aranceles", eventUpdatedAt: "2026-11-24T10:00:00Z" }, true);
    await setWatched({ kind: "view", href: "/world", title: "Mundo" }, true);
    render(<WatchlistClient securities={[]} initialTicker="" locale="es" />);

    const coverage = await screen.findByRole("button", { name: "1 con nueva cobertura" });
    fireEvent.click(coverage);
    const items = within(screen.getByRole("region", { name: "Contenido guardado" }));
    expect(items.getByRole("link", { name: "Aranceles" })).toBeInTheDocument();
    expect(items.queryByRole("link", { name: "Mundo" })).not.toBeInTheDocument();

    await act(() => markEventSeen(href, lastSeenAt));
    expect(items.queryByText("Nueva cobertura")).not.toBeInTheDocument();
    expect(items.getByText("Sin resultados")).toBeInTheDocument();
    expect(fetchUpdates).toHaveBeenCalledWith(`/api/watchlist/events?ids=${id}`, expect.any(Object));
  } finally {
    vi.unstubAllGlobals();
    localStorage.clear();
  }
});
