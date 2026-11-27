import type { CommodityPeriod, CommoditySeries } from "@/domain/commodities";
import { COMMODITY_PERIODS } from "@/domain/commodities";
import { atr, ema, macd, rsi, sma } from "@/lib/calculations/indicators";
import { simpleReturn } from "@/lib/calculations/returns";

export function periodTarget(date: string, period: CommodityPeriod, monthEnd = false): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (period === "YTD") return `${d.getUTCFullYear() - 1}-12-31`;
  if (period === "1D" || period === "1W") d.setUTCDate(d.getUTCDate() - (period === "1D" ? 1 : 7));
  else {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - ({ "1M": 1, "3M": 3, "6M": 6, "1Y": 12, "3Y": 36, "5Y": 60 }[period]));
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(monthEnd ? lastDay : Math.min(day, lastDay));
  }
  return d.toISOString().slice(0, 10);
}
export function commodityMetrics(series: CommoditySeries | null) {
  const bars = series?.observations ?? [];
  const last = bars.at(-1);
  const daily = series?.instrument.frequency === "daily";
  const returns = Object.fromEntries(COMMODITY_PERIODS.map((period) => {
    if (!last || (!daily && (period === "1D" || period === "1W"))) return [period, null];
    const target = periodTarget(last.date, period, !daily);
    const base = period === "1D" ? bars.at(-2) : bars.findLast((b) => b.date <= target);
    // Allow for daily market closures. Monthly returns require the specific month's average.
    const gap = base ? (Date.parse(target) - Date.parse(base.date)) / 86400000 : Infinity;
    return [period, base && gap <= (daily ? 7 : 0) ? simpleReturn(base.close, last.close) : null];
  })) as Record<CommodityPeriod, number | null>;
  const closes = daily ? bars.map((b) => b.close) : [];
  const tail = <T>(a: T[]) => a.at(-1) ?? null;
  const averages = Object.fromEntries([20, 50, 200].map((p) => [p, { sma: tail(sma(closes, p)), ema: tail(ema(closes, p)) }])) as Record<number, { sma: number | null; ema: number | null }>;
  const cutoff = last ? periodTarget(last.date, "1Y") : "";
  const fullYear = daily && !!bars.findLast((b) => b.date <= cutoff) && bars.filter((b) => b.date >= cutoff).length >= 200;
  const window = fullYear ? bars.filter((b) => b.date >= cutoff) : [];
  const realOhlc = daily && bars.length > 14 && bars.every((b) => b.high !== null && b.low !== null && b.open !== null);
  const changes = closes.slice(-21).map((v, i, a) => i && a[i - 1]! > 0 && v > 0 ? Math.log(v / a[i - 1]!) : null).filter((v): v is number => v !== null);
  const mean = changes.length ? changes.reduce((a, b) => a + b, 0) / changes.length : 0;
  const volatility = changes.length === 20 ? Math.sqrt(changes.reduce((sum, v) => sum + (v - mean) ** 2, 0) / 19) * Math.sqrt(252) : null;
  const m = macd(closes);
  return { close: last?.close ?? null, asOf: last?.date ?? null, returns, averages, rsi: tail(rsi(closes)),
    atr: realOhlc ? tail(atr(bars.map((b) => ({ high: b.high!, low: b.low!, close: b.close })))) : null,
    high52w: window.length ? Math.max(...window.map((b) => b.high ?? b.close)) : null,
    low52w: window.length ? Math.min(...window.map((b) => b.low ?? b.close)) : null,
    rangeBasis: realOhlc ? "OHLC" : "CLOSE", volatility,
    macd: { line: tail(m.macd), signal: tail(m.signal), histogram: tail(m.histogram) },
    overlays: [20, 50, 200].map((period) => ({ id: `ema${period}`, label: `EMA${period}`, points: ema(closes, period).flatMap((v, i) => v === null ? [] : [{ time: bars[i]!.date, value: v }]) })).filter((o) => o.points.length),
  };
}
