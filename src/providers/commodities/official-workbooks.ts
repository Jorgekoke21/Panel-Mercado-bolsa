import { read, utils, SSF } from "xlsx";
import { COMMODITY_INSTRUMENTS } from "@/commodities/catalog";
import type { CommodityInstrument, CommodityObservation, CommoditySeries } from "@/domain/commodities";
import type { CommodityProviderAdapter } from "./ports";

const emptyFields = { open: null, high: null, low: null, volume: null };
export function parseOfficialWorkbook(buffer: ArrayBuffer | Uint8Array, instrument: CommodityInstrument): CommodityObservation[] {
  const workbook = read(buffer, { type: "array" });
  const sheet = workbook.Sheets[instrument.provider === "eia" ? "Data 1" : "Monthly Prices"];
  if (!sheet) throw new Error("Official workbook has an unexpected sheet schema");
  const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null });
  let column = 1;
  let start = 3;
  if (instrument.provider === "eia") {
    if (rows[1]?.[1] !== instrument.providerSymbol || rows[2]?.[0] !== "Date") throw new Error("EIA source key mismatch");
    const header = String(rows[2][1]);
    if (!header.includes(instrument.priceUnit === "barrel" ? "Dollars per Barrel" : "Dollars per Million Btu")) throw new Error("EIA unit mismatch");
  } else {
    start = rows.findIndex((row) => row.includes(instrument.providerSymbol));
    column = rows[start]?.indexOf(instrument.providerSymbol) ?? -1;
    if (column < 1) throw new Error("World Bank commodity column missing");
    const expectedUnit = instrument.priceUnit === "troy_ounce" ? "($/troy oz)" : "($/mt)";
    if (rows[start + 1]?.[column] !== expectedUnit) throw new Error("World Bank unit mismatch");
    start += 2;
  }
  const observations: CommodityObservation[] = [];
  for (const row of rows.slice(start)) {
    const value = row[column];
    if (typeof value !== "number" || !Number.isFinite(value)) continue; // Missing markers never become zero.
    let date: string;
    if (instrument.provider === "eia") {
      if (typeof row[0] !== "number") continue;
      const parsed = SSF.parse_date_code(row[0]);
      if (!parsed) throw new Error("Invalid EIA session date");
      date = `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    } else {
      const match = String(row[0]).match(/^(\d{4})M(\d{2})$/);
      if (!match) continue;
      date = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).toISOString().slice(0, 10);
    }
    observations.push({ date, close: value, ...emptyFields });
  }
  if (!observations.length) throw new Error("Official workbook contains no valid observations");
  return observations.sort((a, b) => a.date.localeCompare(b.date));
}

/** Published structured downloads, not HTML price scraping. One request per URL per run. */
export class OfficialWorkbookAdapter implements CommodityProviderAdapter {
  private downloads = new Map<string, Promise<ArrayBuffer>>();
  constructor(public readonly provider: "eia" | "world-bank", private readonly fetcher: typeof fetch = fetch) {}
  metadata(id: string) { return COMMODITY_INSTRUMENTS.find((i) => i.id === id && i.provider === this.provider) ?? null; }
  async history(instrument: CommodityInstrument, since: string): Promise<CommoditySeries> {
    if (instrument.provider !== this.provider || !this.metadata(instrument.id)) throw new Error("Provider/instrument mapping mismatch");
    let download = this.downloads.get(instrument.sourceUrl);
    if (!download) {
      download = this.fetcher(instrument.sourceUrl, { signal: AbortSignal.timeout(45000) }).then(async (r) => {
        if (!r.ok) throw new Error(`Official commodity download HTTP ${r.status}`);
        const body = await r.arrayBuffer();
        if (body.byteLength > 10_000_000) throw new Error("Unexpected commodity workbook size");
        return body;
      });
      this.downloads.set(instrument.sourceUrl, download);
    }
    const observations = parseOfficialWorkbook(await download, instrument).filter((b) => b.date >= since);
    if (!observations.length) throw new Error("No observations in requested window");
    const retrievedAt = new Date().toISOString();
    return { instrument, observations, retrievedAt, provenance: {
      source: instrument.provider, sourceLabel: instrument.provider === "eia" ? "U.S. Energy Information Administration" : "World Bank Pink Sheet",
      dataset: instrument.id, asOf: observations.at(-1)!.date, ingestedAt: retrievedAt, isDelayed: true, isDemo: false,
      ...(instrument.frequency === "daily" ? { frequency: "eod" as const } : {}),
    } };
  }
}
