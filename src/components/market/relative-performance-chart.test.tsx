// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@/i18n/provider";
import type { ComparisonLine } from "@/services/relative-performance";
import { RelativePerformanceChart } from "./relative-performance-chart";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  LineSeries: {},
  PriceScaleMode: { Logarithmic: 1, Normal: 0 },
  createChart: () => ({ addSeries: () => ({ setData: () => undefined }), timeScale: () => ({ fitContent: () => undefined }), remove: () => undefined }),
}));

const lines: ComparisonLine[] = [{
  id: "industry:one", label: "Semiconductors", detail: "industry",
  single: null, equal: null, cap: [{ time: "2026-09-25", value: 100 }, { time: "2026-09-28", value: 102 }],
  coverage: { equal: null, cap: [2, 2] },
}];

describe("RelativePerformanceChart", () => {
  it("offers log scale for extreme returns and lets users hide a series while retaining table values", () => {
    const extreme = { ...lines[0]!, id: "extreme", label: "MU", cap: null, single: [{ time: "2026-09-25", value: 100 }, { time: "2026-09-28", value: 1000 }] };
    render(<LocaleProvider initialLocale="es"><RelativePerformanceChart lines={[extreme, ...lines]} ariaLabel="Comparison" /></LocaleProvider>);
    expect(screen.getByText(/Escala logarítmica/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lineal" }));
    expect(screen.getByText(/Escala lineal/)).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Mostrar serie: MU" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(/900,00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar serie: Semiconductores" }));
    expect(screen.getByRole("button", { name: "Mostrar serie: Semiconductores" })).toHaveAttribute("aria-pressed", "true");
  });
  it("uses the imported market detail function and renders Spanish classification labels", () => {
    render(<LocaleProvider initialLocale="es"><RelativePerformanceChart lines={lines} ariaLabel="Rendimiento relativo" /></LocaleProvider>);
    expect(screen.getByText("Semiconductores")).toBeInTheDocument();
    expect(screen.getByText(/industria · ponderado por capitalización/)).toBeInTheDocument();
  });

  it("renders the canonical English labels in EN", () => {
    render(<LocaleProvider initialLocale="en"><RelativePerformanceChart lines={lines} ariaLabel="Relative performance" /></LocaleProvider>);
    expect(screen.getByText("Semiconductors")).toBeInTheDocument();
    expect(screen.getByText(/industry · cap-weighted/)).toBeInTheDocument();
  });
});
