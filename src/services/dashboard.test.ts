import { describe, expect, it, vi } from "vitest";
import { COMMODITY_CATALOG } from "@/commodities/catalog";
import { getDashboardCommodityContext } from "./dashboard";

describe("optional dashboard commodity context", () => {
  it("keeps available records when another series query fails", async () => {
    const commodity = COMMODITY_CATALOG.find((item) => item.slug === "wti");
    if (!commodity) throw new Error("WTI is missing from the catalog");
    const record = { commodity, series: null, status: "MISSING" as const };
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const records = await getDashboardCommodityContext({
        list: async () => [],
        get: async (slug) => {
          if (slug === "brent") throw new Error("commodity_price_series is unavailable");
          return slug === "wti" ? record : null;
        },
      });
      expect(records).toEqual([record]);
      expect(warning).toHaveBeenCalledWith(expect.stringContaining("brent"), expect.any(Error));
    } finally {
      warning.mockRestore();
    }
  });

  it("allows a dashboard without a configured commodity repository", async () => {
    expect(await getDashboardCommodityContext()).toEqual([]);
  });
});
