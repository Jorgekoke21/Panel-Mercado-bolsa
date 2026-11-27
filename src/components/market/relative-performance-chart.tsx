"use client";

import { ColorType, createChart, type IChartApi, LineSeries, PriceScaleMode, type Time } from "lightweight-charts";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { rebase } from "@/lib/calculations/synthetic-index";
import { formatDate, formatPercent } from "@/lib/format";
import type { ComparisonLine } from "@/services/relative-performance";
import { CHART_RANGES, type ChartRange, rangeStart } from "./price-chart";
import { useI18n } from "@/i18n/provider";
import { classificationLabel, marketDetailLabel } from "@/i18n/classification";
import { segmentGroupClass, segmentItemClass } from "@/components/ui/styles";

type Method = "cap" | "equal";

/** Entidad principal amarilla · industria azul · sector cian · benchmark blanco hueso. */
const LINE_TOKENS = ["--mr-series-1", "--mr-series-2", "--mr-series-3", "--mr-series-4"] as const;
const DOT_CLASSES = ["bg-brand-yellow", "bg-brand-blue", "bg-brand-cyan", "bg-paper"];

/** Lee un token CSS en el contexto del contenedor (así respeta la superficie `.mr-data`). */
function token(name: string, fallback: string, el?: Element | null): string {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(el ?? document.documentElement).getPropertyValue(name).trim() || fallback;
}

function pointsFor(line: ComparisonLine, method: Method) {
  return line.single ?? (method === "cap" ? (line.cap ?? line.equal) : (line.equal ?? line.cap)) ?? [];
}

function usedMethod(line: ComparisonLine, method: Method, locale: "es" | "en"): string | null {
  if (line.single) return null;
  if (method === "cap") return line.cap ? (locale === "es" ? "ponderado por capitalización" : "cap-weighted") : (locale === "es" ? "ponderación igual (sin serie por capitalización)" : "equal-weighted (no cap-weighted series)");
  return line.equal ? (locale === "es" ? "ponderación igual" : "equal-weighted") : (locale === "es" ? "ponderado por capitalización" : "cap-weighted");
}

function lineLabel(value: string, locale: "es" | "en"): string {
  if (locale === "en") return value;
  const priceReturn = value.match(/^([A-Z.]+) price return$/);
  if (priceReturn) return `${priceReturn[1]} · rendimiento del precio`;
  return classificationLabel(locale, value);
}

function lineDetail(value: string, locale: "es" | "en"): string {
  if (locale === "en") return value;
  const known: Record<string, string> = {
    "price return": "rendimiento del precio",
    "Industry · cap-weighted synthetic index": "Industria · índice sintético ponderado por capitalización",
    "Sector · cap-weighted synthetic index": "Sector · índice sintético ponderado por capitalización",
    "Constituents · cap-weighted synthetic index (not the official index level)": "Componentes · índice sintético ponderado por capitalización (no es el nivel oficial del índice)",
    "S&P 500 constituents synthetic, not the official S&P 500": "Componentes del S&P 500 sintéticos; no representan el índice oficial",
    "synthetic, not the official S&P 500": "sintético; no es el S&P 500 oficial",
    "synthetic, not the official index level": "sintético; no representa el nivel oficial del índice",
  };
  return known[value] ?? marketDetailLabel(locale, value);
}

/**
 * Rendimiento relativo rebased (base 100 al inicio del periodo). Las líneas de grupo son índices
 * SINTÉTICOS de MarketRadar (no oficiales). El usuario elige periodo y metodología (cap / equal weight).
 */
export function RelativePerformanceChart({ lines, defaultRange = "1Y", ariaLabel, compact = false }: { lines: ComparisonLine[]; defaultRange?: ChartRange; ariaLabel: string; compact?: boolean }) {
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [range, setRange] = useState<ChartRange>(defaultRange);
  const [method, setMethod] = useState<Method>("cap");
  const [scale, setScale] = useState<"linear" | "log" | "auto">("auto");
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const hasCap = lines.some((l) => l.cap);
  const hasEqual = lines.some((l) => l.equal);

  const lastDate = useMemo(() => lines.flatMap((l) => pointsFor(l, method).slice(-1).map((p) => p.time)).sort()[0] ?? null, [lines, method]);
  const rebased = useMemo(() => {
    if (!lastDate) return lines.map(() => []);
    const from = rangeStart(lastDate, range);
    return lines.map((l) => rebase(pointsFor(l, method).filter((p) => p.time <= lastDate), from));
  }, [lines, method, range, lastDate]);
  const visibleValues = rebased.flatMap((points, i) => hidden.has(lines[i]?.id ?? "") ? [] : points.map((p) => p.value)).filter((v) => v > 0);
  const minValue = visibleValues.reduce((a, b) => Math.min(a, b), Infinity);
  const maxValue = visibleValues.reduce((a, b) => Math.max(a, b), 0);
  const logarithmic = scale === "log" || (scale === "auto" && maxValue / minValue >= 4);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = createChart(container, {
      autoSize: true,
      localization: { locale: locale === "es" ? "es-ES" : "en-US" },
      layout: { background: { type: ColorType.Solid, color: token("--mr-chart-bg", "#071421", container) }, textColor: token("--mr-chart-text", "#8a9bb0", container), fontSize: 10, fontFamily: getComputedStyle(container).fontFamily },
      grid: { vertLines: { color: token("--mr-chart-grid", "#152838", container) }, horzLines: { color: token("--mr-chart-grid", "#152838", container) } },
      rightPriceScale: { borderColor: token("--mr-chart-axis", "#2b4560", container), mode: logarithmic ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal },
      timeScale: { borderColor: token("--mr-chart-axis", "#2b4560", container) },
      crosshair: { mode: 0 },
    });
    chartRef.current = chart;
    rebased.forEach((points, i) => {
      if (hidden.has(lines[i]?.id ?? "")) return;
      const series = chart.addSeries(LineSeries, {
        color: token(LINE_TOKENS[i % LINE_TOKENS.length] as string, "#ffc620", container),
        lineWidth: i === 0 ? 3 : 2,
        priceLineVisible: false,
        lastValueVisible: true,
        title: !compact && lines[i] ? lineLabel(lines[i].label, locale) : "",
      });
      series.setData(points.map((p) => ({ time: p.time as Time, value: Math.round(p.value * 100) / 100 })));
    });
    chart.timeScale().fitContent();
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [rebased, lines, locale, hidden, logarithmic, compact]);

  const button = (active: boolean) =>
    segmentItemClass(active);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!compact && <div role="group" aria-label={locale === "es" ? "Escala de comparación" : "Comparison scale"} className={segmentGroupClass}>
          {(["auto", "linear", "log"] as const).map((value) => <button key={value} type="button" aria-pressed={scale === value} onClick={() => setScale(value)} className={button(scale === value)}>{value === "auto" ? "Auto" : value === "log" ? "Log" : (locale === "es" ? "Lineal" : "Linear")}</button>)}
        </div>}
        <div role="group" aria-label={locale === "es" ? "Periodo de comparación" : "Comparison period"} className={cn(segmentGroupClass, "flex-wrap")}>
          {CHART_RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)} className={button(r === range)}>
              {r}
            </button>
          ))}
        </div>
        {hasCap && hasEqual && (
          <div role="group" aria-label={locale === "es" ? "Ponderación" : "Weighting"} className={segmentGroupClass}>
            <button type="button" aria-pressed={method === "cap"} onClick={() => setMethod("cap")} className={button(method === "cap")}>
              {locale === "es" ? "Capitalización" : "Cap weight"}
            </button>
            <button type="button" aria-pressed={method === "equal"} onClick={() => setMethod("equal")} className={button(method === "equal")}>
              {locale === "es" ? "Igual" : "Equal weight"}
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-fg-muted">
        <p>{logarithmic ? (locale === "es" ? "Escala logarítmica" : "Log scale") : (locale === "es" ? "Escala lineal" : "Linear scale")} {lastDate && `· ${locale === "es" ? "Hasta" : "Through"} ${formatDate(lastDate, locale)}`}</p>
        {compact && <select aria-label={locale === "es" ? "Escala de comparación" : "Comparison scale"} value={scale} onChange={(event) => setScale(event.currentTarget.value as typeof scale)} className="rounded-ctl border border-border-strong bg-surface px-1.5 py-0.5 text-xs">
          <option value="auto">{locale === "es" ? "Escala automática" : "Auto scale"}</option>
          <option value="linear">{locale === "es" ? "Escala lineal" : "Linear scale"}</option>
          <option value="log">{locale === "es" ? "Escala logarítmica" : "Log scale"}</option>
        </select>}
      </div>
      <div ref={containerRef} role="img" aria-label={`${ariaLabel} · ${locale === "es" ? "rebasado a 100 al inicio de" : "rebased to 100 at the start of"} ${range}`} className="mr-data h-64 w-full overflow-hidden rounded-ctl border-2 border-border-brand bg-chart-bg" />
      <table className="w-full text-2xs">
        <tbody>
          {lines.map((l, i) => {
            const pts = rebased[i] ?? [];
            const ret = pts.length > 1 ? (pts.at(-1)?.value as number) / 100 - 1 : null;
            const cov = l.single ? null : method === "cap" && l.cap ? l.coverage.cap : (l.coverage.equal ?? l.coverage.cap);
            const m = usedMethod(l, method, locale);
            return (
              <tr key={l.id} className="border-t border-border/60">
                <td className="py-0.5 pr-2">
                  <span aria-hidden className={cn("mr-1.5 inline-block h-2 w-2 rounded-full ring-1 ring-border-brand", DOT_CLASSES[i % DOT_CLASSES.length])} />
                  <button type="button" aria-pressed={!hidden.has(l.id)} aria-label={`${locale === "es" ? "Mostrar serie" : "Show series"}: ${lineLabel(l.label, locale)}`} className={cn("text-left text-fg hover:underline", hidden.has(l.id) && "line-through opacity-50")} onClick={() => setHidden((current) => { const next = new Set(current); if (next.has(l.id)) next.delete(l.id); else if (next.size < lines.length - 1) next.add(l.id); return next; })}>{lineLabel(l.label, locale)}</button>
                  <span className="ml-1.5 text-fg-muted">
                    <span className={method === "cap" && !l.single && !l.cap ? undefined : compact ? "sr-only" : "hidden sm:inline"}>
                      {lineDetail(l.detail, locale)}{m && ` · ${m}`}{cov && " · "}
                    </span>
                    {cov && `${cov[0]}/${cov[1]} ${locale === "es" ? "miembros" : "members"}`}
                  </span>
                </td>
                <td className={cn("num py-0.5 text-right font-mono", ret === null ? "text-fg-muted" : ret >= 0 ? "text-positive" : "text-negative")}>
                  {ret === null ? "—" : formatPercent(ret, {}, locale)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
