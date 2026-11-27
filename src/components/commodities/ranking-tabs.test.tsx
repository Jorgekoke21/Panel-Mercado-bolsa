// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { RankingTabs, type RankingEntry } from "./ranking-tabs";
import { LocaleProvider } from "@/i18n/provider";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
function view(slug: string, frequency: string, value: number | null, asOf = "2026-11-24"): RankingEntry {
  return { slug, frequency, asOf, metrics: { returns: { "1D": value }, volatility: value, rsi: value === null ? null : 55, close: 100, high52w: value === null ? null : 120, low52w: value === null ? null : 80 } } as unknown as RankingEntry;
}
describe("Commodity ranking presentation", () => {
  it("keeps monthly benchmarks out of daily rankings across all four tabs", () => {
    render(<LocaleProvider initialLocale="es"><RankingTabs views={[view("gold", "monthly", .02), view("wti", "daily", .01), view("brent", "daily", -.01)]} /></LocaleProvider>);
    for (const name of ["Rendimiento", "Volatilidad", "RSI", "52 semanas"]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(screen.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
      expect(within(screen.getByRole("tabpanel")).queryByText("Oro")).not.toBeInTheDocument();
      expect(within(screen.getByRole("tabpanel")).getAllByRole("link").some((link) => link.textContent === "Petróleo WTI")).toBe(true);
    }
  });
  it("compares the latest common observation date and distinguishes a market without losses", () => {
    render(<LocaleProvider initialLocale="es"><RankingTabs views={[view("wti", "daily", .01), view("brent", "daily", -.01, "2026-11-23")]} /></LocaleProvider>);
    expect(screen.queryByText("Petróleo Brent")).not.toBeInTheDocument();
    expect(screen.getByText("Sin caídas")).toBeInTheDocument();
  });
  it("shows an honest empty ranking for insufficient daily history", () => {
    render(<LocaleProvider initialLocale="en"><RankingTabs views={[view("wti", "daily", null)]} /></LocaleProvider>);
    fireEvent.click(screen.getByRole("tab", { name: "RSI" }));
    expect(within(screen.getByRole("tabpanel")).queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getAllByText("Insufficient comparable data")).toHaveLength(2);
  });
});
