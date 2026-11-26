// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type { EventCardVM, ImpactVM } from "@/services/news";
import { BusinessCurrentContext, EconomicConnections } from "./business-context";
const event = (id: string): EventCardVM => ({ id, title: `Documented event ${id}`, originalLanguage: "en", originalUrl: null, source: "Source", type: "AI_DATA_CENTERS", typeLabel: "AI", family: "technology", familyLabel: "Technology", secondaryLabels: [], status: "active", summary: "", summaryOrigin: "deterministic", firstSeenAt: "2026-09-30T10:00:00Z", lastSeenAt: "2026-09-30T10:00:00Z", articleCount: 2, independentSources: 2, official: false, confidence: { score: .7, sourceQuality: .7, corroboration: .7, entityMatch: .7, recency: .7, classification: .7, agreement: .7, eventCertainty: .7, notes: [] }, confidenceLabel: "Medium", importance: .7, contradictory: false, unconfirmed: false, languages: ["en"], horizon: "weeks", companies: [], groups: [], countries: [], commodities: [], factors: [], externals: [], impacts: [], reactions: [] });
const impact: ImpactVM = { target: "company:test", label: "Issuer", href: null, kind: "company", channel: "DIRECT", direction: "potential_positive", directionLabel: "Positive", strength: 2, horizon: "weeks", confidence: .7, mechanism: "demand", rationale: "Documented mechanism", path: [], origin: "rule" };

describe("Business current context", () => {
  it("initially displays four unique events and preserves their additional relationships", () => {
    const impacts = Array.from({ length: 6 }, (_, i) => ({ event: event(String(i)), impact }));
    impacts.unshift({ event: event("0"), impact: { ...impact, target: "industry:test", label: "Industry" } });
    render(<BusinessCurrentContext impacts={impacts} locale="es" />);
    const initiallyVisible = screen.getAllByRole("heading", { level: 3 }).filter((heading) => !heading.closest("details") || heading.closest("details")!.open);
    expect(initiallyVisible).toHaveLength(4);
    expect(screen.getByText("Ver todos los eventos (6)")).toBeInTheDocument();
    expect(screen.getByText("Relación (+1)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Ver todos los eventos (6)"));
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(screen.getAllByText("Documented event 0")).toHaveLength(1);
    expect(screen.getByText(/no implica causalidad/)).toBeInTheDocument();
  });
  it("does not promote an industry relationship to a verified company exposure", () => {
    render(<EconomicConnections locale="es" connections={[{ id: "r1", label: "AI demand", href: null, rationale: "Industry-level demand mechanism", origin: "STATIC", industry: true, evidence: { kind: "economic_mechanism", ref: "Concept" }, reviewedAt: "2026-09-30" }]} />);
    expect(screen.getByText(/Relación sectorial · no confirma exposición individual/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Mecanismo y procedencia ↗"));
    expect(screen.getByText("Industry-level demand mechanism")).toBeVisible();
    expect(screen.getByText(/Relación potencial/)).toBeInTheDocument();
  });
});
