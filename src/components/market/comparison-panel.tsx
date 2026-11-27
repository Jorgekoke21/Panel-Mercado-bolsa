"use client";

import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import type { ComparisonData } from "@/services/relative-performance";
import { RelativePerformanceChart } from "./relative-performance-chart";
import { useI18n } from "@/i18n/provider";
import { DetailDisclosure } from "@/components/entity/detail-disclosure";

export const SYNTHETIC_INDEX_NOTE =
  "Synthetic MarketRadar indices, not official index levels: current constituents backfilled (survivorship bias), price return from split-adjusted closes. Equal weight rebalances daily; cap weight uses each member's previous-close market cap and only members with a verified market cap.";

/** Comparación rebased (base 100 al inicio del periodo): compañía / grupo vs grupos superiores. */
export function ComparisonPanel({ title, subtitle, data, compact = false }: { title: string; subtitle?: string; data: ComparisonData | null; compact?: boolean }) {
  const { locale } = useI18n();
  const note = locale === "es"
    ? "Índices sintéticos de MarketRadar, no niveles oficiales: componentes actuales reconstruidos hacia atrás (sesgo de supervivencia), rendimiento del precio con cierres ajustados por splits. La ponderación igual se rebalancea a diario; la ponderación por capitalización usa el cierre anterior y solo incluye miembros con capitalización verificada."
    : SYNTHETIC_INDEX_NOTE;
  return (
    <Panel
      title={title}
      subtitle={subtitle ?? "Base 100"}
      actions={
        <Badge variant="synthetic" title={note}>{locale === "es" ? "Referencias sintéticas" : "Synthetic benchmarks"}</Badge>
      }
    >
      {data && data.lines.length > 0 ? (
        <>
          <div className="p-2.5"><RelativePerformanceChart lines={data.lines} ariaLabel={title} compact={compact} /></div>
          <DetailDisclosure label={locale === "es" ? "Metodología y cobertura" : "Method and coverage"}>{note}</DetailDisclosure>
        </>
      ) : (
        <EmptyState compact title={locale === "es" ? "Sin historial para comparar" : "No history to compare"} />
      )}
    </Panel>
  );
}
