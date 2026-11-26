import { extractNarrative, filingText } from "./narrative";
const paragraph = "We design memory products used by cloud customers and sell these products through distributors. ".repeat(9);
describe("SEC narrative extraction", () => {
  it("decodes inline XBRL and excludes hidden content", () => {
    expect(filingText('<p>A &amp; B <ix:nonNumeric>memory</ix:nonNumeric></p><ix:header>secret</ix:header><div style="display:none">hidden</div><script>bad()</script>')).toBe("A & B memory");
  });
  it("ignores the TOC, supports headings in table cells, and stops at Item 1B/7A", () => {
    const html = `<div>Item 1. Business 2</div><div>Item 1A. Risk Factors 9</div><div>Item 7. Management’s Discussion 30</div><div>Item 8. Statements 80</div><table><tr><td>ITEM 1.</td><td>BUSINESS</td></tr></table><p>${paragraph}</p><div>Item 1A. Risk Factors</div><p>${paragraph}Risks affect demand.</p><div>Item 1B. Unresolved Comments</div><p>Must not enter risks</p><div>Item 7. Management’s Discussion and Analysis</div><p>${paragraph}</p><div>Item 7A. Market risk</div><p>Must not enter MD&A</p>`;
    const doc = extractNarrative(html);
    expect(Object.keys(doc.sections).sort()).toEqual(["1", "1A", "7"].sort());
    expect(doc.sections["1"]?.some((p) => p.text.includes("design memory"))).toBe(true);
    expect(JSON.stringify(doc.sections)).not.toContain("Must not enter");
    expect(doc.hash).toMatch(/^[a-f0-9]{64}$/);
  });
  it("does not mistake a short incorporation-by-reference stub for full MD&A", () => {
    expect(extractNarrative('<h2>Item 7. Management’s Discussion</h2><p>Refer to exhibit 13.</p><h2>Item 7A. Market risk</h2>').sections["7"]).toBeUndefined();
  });
});
