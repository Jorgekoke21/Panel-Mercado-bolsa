// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { CommodityNews } from "./news-filter";
import { LocaleProvider } from "@/i18n/provider";
import type { EventCardVM } from "@/services/news";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/news/event-card", () => ({ EventList: ({ events, empty }: { events: EventCardVM[]; empty: string }) => <div>{events.length ? events.map((e) => <p key={e.id}>{e.title}</p>) : empty}</div> }));
const events = [{ id: "one", title: "Macro source", type: "INFLATION", family: "macro", impacts: [] }, { id: "two", title: "Supply source", type: "SUPPLY_CHAIN_LOGISTICS", family: "risk", impacts: [] }] as unknown as EventCardVM[];
describe("Commodity news filters", () => {
  it("discloses ten events at a time and resets pagination when the evidence filter changes", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...events[0]!, id: `macro-${i}`, title: `Macro event ${i + 1}` }));
    render(<LocaleProvider initialLocale="en"><CommodityNews events={[...many, events[1]!]} /></LocaleProvider>);
    expect(screen.queryByText("Macro event 11")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load 10 more events" }));
    expect(screen.getByText("Macro event 11")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Supply" }));
    expect(screen.getByText("Supply source")).toBeInTheDocument();
    expect(screen.queryByText("Macro event 11")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Macro" }));
    expect(screen.queryByText("Macro event 11")).not.toBeInTheDocument();
    expect(screen.getByText("10 / 12 events shown")).toBeInTheDocument();
  });
  it("filters existing event evidence and shows a Spanish empty state", () => {
    render(<LocaleProvider initialLocale="es"><CommodityNews events={events} /></LocaleProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Oferta" }));
    expect(screen.queryByText("Macro source")).not.toBeInTheDocument(); expect(screen.getByText("Supply source")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Regulación" })); expect(screen.getByText(/No hay eventos/)).toBeInTheDocument();
  });
  it("uses English filter labels and accessible selection state", () => {
    render(<LocaleProvider initialLocale="en"><CommodityNews events={events} /></LocaleProvider>);
    const macro = screen.getByRole("button", { name: "Macro" }); fireEvent.click(macro);
    expect(macro).toHaveAttribute("aria-pressed", "true"); expect(screen.getByText("Macro source")).toBeInTheDocument();
    expect(screen.queryByText("Supply source")).not.toBeInTheDocument();
  });
});
