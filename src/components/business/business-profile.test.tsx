// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { BUSINESS_FIELDS, type BusinessProfile, type BusinessProfileState } from "@/domain/business";
import { BusinessDNA, BusinessSection, BusinessSources, BusinessHero } from "./business-profile";
import { EvidenceProvider } from "./evidence-drawer";
import { SegmentRevenue } from "./segment-revenue";
import { BusinessTimeline, GeographicExposure } from "./business-sections";
import { geographicMentions, selectBusinessClaims, claimPreview } from "./presentation";
const claim = { text: { en: "Makes memory chips for data centers.", es: "Fabrica chips de memoria para centros de datos." }, kind: "company_statement" as const, sourceId: "filing", section: "1" as const, paragraph: "1:p1", quote: "We manufacture memory chips for data centers and sell them to customers." };
const profile: BusinessProfile = { version: 1, companyId: "00000000-0000-4000-8000-000000000001", updatedAt: "2026-09-30T12:00:00.000Z", status: "partial", method: "extractive", model: null, pipelineVersion: "1", segmentMetrics: [], sources: [{ id: "filing", cik: "0000000001", accession: "0000000001-26-000001", form: "10-K", url: "https://www.sec.gov/Archives/report.htm", filedAt: "2026-02-01", periodEnd: "2025-12-31", retrievedAt: "2026-09-30T12:00:00.000Z", hash: "a".repeat(64), sections: ["1"] }], sections: Object.fromEntries(BUSINESS_FIELDS.map((f) => [f, f === "activity" ? [claim] : []])) as BusinessProfile["sections"] };
const state: BusinessProfileState = { profile, status: "partial", checkedAt: null, error: null };
describe("Company business reading", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  });
  it("shows ES text, preserves EN evidence and links to the actual filing", () => {
    render(<BusinessDNA state={state} ticker="MU" locale="es" />);
    expect(screen.getByText(claim.text.es)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explorar negocio →" })).toHaveAttribute("href", "/company/MU/business");
    const trigger = screen.getByRole("button", { name: /Evidencia: SEC 10-K/ });
    fireEvent.click(trigger);
    expect(screen.getByText(claim.quote)).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir informe oficial ↗" })).toHaveAttribute("href", profile.sources[0]!.url);
    expect(screen.getByRole("dialog", { name: "Evidencia" })).toBeInTheDocument();
    expect(screen.getByText(profile.sources[0]!.accession)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar evidencia" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(trigger).toHaveFocus();
  });
  it("renders EN and explicitly marks missing sections", () => {
    render(<><BusinessSection field="activity" profile={profile} locale="en" /><BusinessSection field="competitors" profile={profile} locale="en" /></>);
    expect(screen.getByText(claim.text.en)).toBeInTheDocument();
    expect(screen.getByText(/Not documented in the retrieved profile/)).toBeInTheDocument();
  });
  it("discloses failed refresh without removing the last good profile", () => {
    render(<BusinessSources state={{ ...state, status: "failed" }} locale="es" />);
    expect(screen.getByText(/Última actualización fallida/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /SEC EDGAR/ })).toBeInTheDocument();
  });
  it("distinguishes missing translation, complete field coverage and local synthesis", () => {
    const complete = { ...profile, status: "ready" as const, method: "local_ai" as const, sections: { ...profile.sections, activity: [{ ...claim, presentation: "synthesis" as const, text: { en: claim.text.en, es: null } }] } };
    render(<EvidenceProvider locale="es"><BusinessHero state={{ ...state, profile: complete }} name="Test issuer" ticker="TST" locale="es" /></EvidenceProvider>);
    expect(screen.getByText("Original EN · traducción no disponible")).toBeInTheDocument();
    expect(screen.getByText("Todos los campos documentados")).toBeInTheDocument();
    expect(screen.getByText("MarketRadar · síntesis local")).toBeInTheDocument();
  });
  it("never computes shares from an incomplete quantitative breakdown", () => {
    const metric = { name: { en: "Cloud business", es: null }, value: 1000000000, unit: "USD" as const, periodStart: null, periodEnd: "2025-12-31", sourceId: "filing", paragraph: "1:p4", quote: "Cloud business revenue was $1 billion in 2025." };
    render(<EvidenceProvider locale="en"><SegmentRevenue profile={{ ...profile, segmentMetrics: [metric] }} locale="en" /></EvidenceProvider>);
    expect(screen.getByText(/No revenue shares inferred/)).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("aria-label", "Cloud business: 1000000000 USD");
    expect(screen.queryByText(/100%/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Evidence: SEC/ }));
    expect(screen.getAllByText("Reported amount").length).toBeGreaterThan(0);
  });
  it("shows one discreet unavailable state without fictitious segment rows", () => {
    render(<SegmentRevenue profile={profile} locale="es" />);
    expect(screen.getByText(/Sin desglose cuantitativo verificado/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
  it("uses the issuer profile unchanged across share-class overview CTAs", () => {
    const first = render(<BusinessDNA state={state} ticker="GOOG" locale="en" />);
    expect(screen.getByRole("link", { name: "Explore business →" })).toHaveAttribute("href", "/company/GOOG/business");
    first.rerender(<BusinessDNA state={state} ticker="GOOGL" locale="en" />);
    expect(screen.getByRole("link", { name: "Explore business →" })).toHaveAttribute("href", "/company/GOOGL/business");
    expect(screen.getByText(claim.text.en)).toBeInTheDocument();
  });
  it("excludes executive biographies without mutating persisted history", () => {
    const biography = { ...claim, text: { en: "Mr. Smith was president when Other Company was acquired in 2016.", es: null } };
    const historical = { ...profile, sections: { ...profile.sections, history: [biography] } };
    expect(selectBusinessClaims(historical, "history")).toEqual([]);
    expect(historical.sections.history).toEqual([biography]);
    const { container } = render(<BusinessTimeline profile={historical} locale="es" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("requires geographic names in both displayed claim and quote", () => {
    const geography = { ...claim, text: { en: "We operate facilities in Taiwan and Japan.", es: null }, quote: "We operate facilities in Taiwan, with suppliers in Japan and China." };
    expect(geographicMentions([geography]).map((place) => place.en)).toEqual(["Taiwan", "Japan"]);
    render(<EvidenceProvider locale="es"><GeographicExposure profile={{ ...profile, sections: { ...profile.sections, geography: [geography] } }} locale="es" /></EvidenceProvider>);
    expect(screen.getByText("Taiwán")).toBeInTheDocument();
    expect(screen.queryByText("China", { exact: true })).not.toBeInTheDocument();
  });
  it("limits visible excerpts while keeping original claims intact", () => {
    const long = "Documented business description ".repeat(20);
    expect(claimPreview(long, 140).length).toBeLessThanOrEqual(141);
    expect(claimPreview(long, 140)).toMatch(/…$/);
    expect(long.length).toBeGreaterThan(500);
  });
  it("prioritizes a stored operational description over HR boilerplate", () => {
    const hr = { ...claim, text: { en: "The Company is an equal opportunity employer committed to inclusion.", es: null } };
    const operational = { ...claim, text: { en: "The Company designs, manufactures and markets smartphones and tablets.", es: null } };
    const data = { ...profile, sections: { ...profile.sections, activity: [hr], products: [operational] } };
    expect(selectBusinessClaims(data, "activity")[0]).toBe(operational);
    expect(data.sections.activity).toEqual([hr]);
    expect(selectBusinessClaims(data, "activity")[0]?.paragraph).toBe(claim.paragraph);
  });
  it("does not merge values from different periods onto the same bar scale", () => {
    const metric = { name: { en: "Business", es: null }, value: 100, unit: "USD" as const, periodStart: null, periodEnd: "2025-12-31", sourceId: "filing", paragraph: "1:p4", quote: "Business revenue was 100 USD in fiscal 2025." };
    const { container } = render(<SegmentRevenue profile={{ ...profile, segmentMetrics: [metric, { ...metric, value: 1000, paragraph: "1:p5", periodEnd: "2024-12-31" }] }} locale="en" />);
    const bars = container.querySelectorAll('[role="img"] > div');
    expect([...bars].map((bar) => (bar as HTMLElement).style.width)).toEqual(["100%", "100%"]);
  });
});
