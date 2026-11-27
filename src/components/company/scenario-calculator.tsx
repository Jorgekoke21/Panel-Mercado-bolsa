"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/ui/styles";
import { formatCompact, formatPrice } from "@/lib/format";
import type { Locale } from "@/i18n/messages";

export function ScenarioCalculator({ locale, currency, mode, base, baselineLabel }: { locale: Locale; currency: string; mode: "margin" | "multiple"; base: { first: number; second: number }; baselineLabel: string }) {
  const es = locale === "es";
  const margin = mode === "margin";
  const normalizedBase = margin ? { first: base.first / 1_000_000, second: base.second * 100 } : base;
  const [first, setFirst] = useState(String(Number(normalizedBase.first.toFixed(2))));
  const [second, setSecond] = useState(String(Number(normalizedBase.second.toFixed(2))));
  const id = useId();
  const a = Number(first), b = Number(second);
  const valid = first.trim() !== "" && second.trim() !== "" && Number.isFinite(a) && Number.isFinite(b) && a >= 0 && a <= 1e9 && (margin ? b >= -1000 && b <= 1000 : b > 0 && b <= 1000);
  const result = margin ? a * 1_000_000 * b / 100 : a * b;
  const baseline = base.first * base.second;
  const fmt = (value: number) => margin ? formatCompact(value, currency, locale) : formatPrice(value, currency, locale);
  return <details className="min-w-0 rounded-card border border-border-strong bg-surface">
    <summary className="cursor-pointer px-3 py-2.5 text-sm font-bold text-link focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-link">{margin ? (es ? "¿Qué pasa si cambian las ventas o el margen?" : "What if sales or margin change?") : (es ? "¿Qué pasa si cambian el BPA o el PER?" : "What if EPS or the P/E changes?")}</summary>
    <div className="grid gap-3 border-t border-border p-3 text-sm">
      <p className="text-xs text-fg-muted" id={id}>{baselineLabel} · {es ? "Simulación educativa" : "Illustrative scenario"}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-semibold">{margin ? (es ? `Ventas (millones de ${currency})` : `Sales (${currency} millions)`) : (es ? `BPA (${currency})` : `EPS (${currency})`)}<input className={inputClass} aria-describedby={id} type="number" min="0" max="1000000000" step="any" value={first} onChange={(event) => setFirst(event.target.value)} /></label>
        <label className="grid gap-1 text-xs font-semibold">{margin ? (es ? "Margen operativo (%)" : "Operating margin (%)") : "PER / P/E (×)"}<input className={inputClass} aria-describedby={id} type="number" min={margin ? -1000 : 0.0001} max="1000" step="any" value={second} onChange={(event) => setSecond(event.target.value)} /></label>
      </div>
      <p aria-live="polite" className="text-xs text-fg-secondary">{valid ? <><strong className="text-sm text-fg">{margin ? (es ? "Beneficio operativo" : "Operating profit") : (es ? "Precio implícito" : "Implied price")} {fmt(result)}</strong> · {es ? "Base" : "Baseline"} {fmt(baseline)} · {es ? "Cambio" : "Change"} {fmt(result - baseline)}</> : (es ? "Introduce dos cifras dentro del rango indicado." : "Enter both values within their allowed range.")}</p>
      <p className="text-xs text-fg-muted">{margin ? (es ? "Cálculo: ventas × margen operativo. Los demás efectos quedan fuera de esta simulación." : "Calculation: sales × operating margin. Other effects are held outside the scenario.") : (es ? "Cálculo: BPA × PER. Ambos valores son supuestos elegidos por el usuario." : "Calculation: EPS × P/E. Both inputs are user-selected assumptions.")}</p>
    </div>
  </details>;
}
