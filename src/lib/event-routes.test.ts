import { describe, expect, it } from "vitest";
import { eventOrigin, eventPath } from "./event-routes";

describe("news reading navigation", () => {
  it("retains the company section and filtered pulse origin across reloads", () => {
    expect(eventOrigin("/company/BRK.B/news", "es")).toEqual({ href: "/company/BRK.B/news", label: "BRK.B · Noticias" });
    const origin = "/news?view=markets&node=country%3AUS";
    const link = new URL(eventPath("event-id", origin), "https://marketradar.test");
    expect(eventOrigin(link.searchParams.get("from"), "es")?.href).toBe(origin);
  });

  it("rejects external, traversal and nested event return targets", () => {
    for (const path of ["https://other.test", "//other.test", "/company/../watchlist", "/news/event/another", ["/watchlist"], undefined]) {
      expect(eventOrigin(path, "es")).toBeNull();
    }
    expect(eventOrigin("/news?view=companies&from=%2Fwatchlist&redirect=other", "es")?.href).toBe("/news?view=companies");
    expect(eventPath("event-id", "//other.test")).toBe("/news/event/event-id");
  });
});
