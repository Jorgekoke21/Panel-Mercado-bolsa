import { parse, type DefaultTreeAdapterMap } from "parse5";
import { createHash } from "node:crypto";

export const NARRATIVE_VERSION = "sec-narrative-2";
export type Item = "1" | "1A" | "7";
export interface NarrativeParagraph { id: string; text: string; section: Item }
export interface NarrativeDocument {
  hash: string;
  sections: Partial<Record<Item, NarrativeParagraph[]>>;
  warnings: string[];
}

type Node = DefaultTreeAdapterMap["node"];
const blocks = new Set(["p", "div", "tr", "h1", "h2", "h3", "h4", "li", "br", "hr"]);
/** Parse HTML entities and inline XBRL; remove executable and hidden presentation content. */
export function filingText(html: string): string {
  const out: string[] = [];
  function visit(node: Node) {
    if ("tagName" in node) {
      if (["script", "style", "noscript", "ix:header", "ix:hidden"].includes(node.tagName)) return;
      const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
      if ("hidden" in attrs || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.style ?? "")) return;
      if (blocks.has(node.tagName)) out.push("\n");
      if (node.tagName === "td" || node.tagName === "th") out.push(" | ");
    }
    if ("value" in node) out.push(node.value);
    if ("childNodes" in node) for (const child of node.childNodes) visit(child);
    if ("tagName" in node && blocks.has(node.tagName)) out.push("\n");
  }
  visit(parse(html));
  return out.join("").replace(/\u00a0/g, " ").replace(/[\t \r]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Choose body headings over the TOC; stop at ALL next Item headings (incl. 1B and 7A). */
export function extractNarrative(html: string): NarrativeDocument {
  const text = filingText(html);
  const headings = [...text.matchAll(/(?:^|\n)[\s|]*Item\s+(\d{1,2}[A-C]?)\s*[.:–—-]?[\s|]*/gi)]
    .map((m) => ({ item: m[1]!.toUpperCase(), start: m.index! + m[0].length, heading: m.index! }));
  const sections: NarrativeDocument["sections"] = {};
  const warnings: string[] = [];
  for (const item of ["1", "1A", "7"] as const) {
    const title = item === "1" ? /^Business\b/i : item === "1A" ? /^Risk\s+Factors\b/i : /^Management.{0,35}Discussion\b/i;
    const candidates = headings.flatMap((h, index) => {
      if (h.item !== item) return [];
      const body = text.slice(h.start, headings[index + 1]?.heading ?? text.length).trim();
      if (!title.test(body.replace(/\n/g, " ")) || body.length < 500) return [];
      return [{ body, score: body.length }];
    }).sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (!best) { warnings.push(`Item ${item} unavailable or ambiguous`); continue; }
    // Stable paragraph addresses refer to the NORMALIZED document, never invented page numbers.
    const paragraphs = best.body.split(/\n+/).map((p) => p.trim()).filter((p) => p.length >= 35);
    sections[item] = paragraphs.map((p, i) => ({ id: `${item}:p${i + 1}`, text: p, section: item }));
  }
  return { hash: createHash("sha256").update(html).digest("hex"), sections, warnings };
}
