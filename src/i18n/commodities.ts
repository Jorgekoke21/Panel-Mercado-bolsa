import type { Locale } from "./messages";
import type { CommodityFamily, InstrumentType } from "@/domain/commodities";
import { formatDate } from "@/lib/format";

const en = {
  spotGroup: "Published spot prices", monthlyGroup: "Monthly averages", uncoveredGroup: "No price series", delayed: "Published with a delay",
  previousObservation: "vs. previous observation", previousMonth: "vs. previous month", coverageSummary: "with a price series", reviewDate: "Stored data downloaded", openSource: "Open original source",
  notLoaded: "Price series not yet loaded", possibleDelay: "May be out of date", noGainers: "No gains", noLosers: "No losses", compared: "series compared",
  summary: "Overview", priceTab: "Price", driversTab: "What moves it", exposureTab: "Sectors and companies", newsTab: "News", sourcesTab: "Data and sources", sections: "Commodity sections",
  monthlyLatest: "Latest monthly benchmark", dailyLatest: "Latest published spot assessment", seeAll: "View all", seeMore: "Show more", additional: "additional mechanisms", moreRelations: "More relationships", fullMatrix: "Full performance matrix", performance: "Performance", volatilityTab: "Volatility", weeks52: "52 weeks", newsAnalysis: "Analyze event", loadMore: "Load 10 more events", shown: "events shown", chains: "Mechanism chains", method: "Methodology and limitations",
  dailyUnavailable: "Daily technical indicators unavailable: this source publishes a monthly average, not daily OHLC.", missingIndicators: "Technical indicators unavailable: no approved price series.", noAtr: "ATR and volume unavailable: the source supplies daily assessments without OHLC or traded volume.", noDocumented: "No documented company exposure in the existing graph.", noSeparateInference: "No separate inferred company exposure is defined; industry membership remains a sector relationship.",
  title: "Commodities", subtitle: "Metals, energy and strategic materials connecting the global economy to sectors and companies.",
  updated: "Latest published observation", instruments: "Instrument", price: "Latest value", unit: "Price unit", source: "Source", calculated: "CALCULATED", inferred: "INFERRED", missing: "DATA NOT AVAILABLE",
  monthly: "Monthly average · not a daily spot quote", daily: "Daily spot assessment · delayed", noDaily: "Monthly series: daily returns and daily indicators are unavailable.",
  noSource: "No suitable free source with verified storage permissions is configured. No proxy or invented price is shown.",
  matrix: "Performance matrix", map: "Market map", equal: "Equal tile sizes · no market-cap weighting", ranking: "Rankings · daily data only", emptyRanking: "Insufficient comparable data",
  drivers: "Structural factors", moves: "Structural factors", potential: "POTENTIAL RELATIONSHIP", caveat: "The signs show the estimated direction of the relationship if the factor increases.",
  sectors: "Related sectors and industries", companies: "Related companies", sectoral: "SECTOR RELATIONSHIP", documented: "DOCUMENTED EXPOSURE", direct: "DIRECT", sourceBased: "SOURCE-BASED",
  relationship: "Relationship", mechanism: "Mechanism", horizon: "Horizon", confidence: "Confidence", evidence: "Evidence", reviewed: "Reviewed", noRelations: "No supported relationship is defined in the existing graph.",
  news: "Related news and events · last 7 days", all: "All", macro: "Macro", geopolitics: "Geopolitics", supply: "Supply", demand: "Demand", corporate: "Companies", regulation: "Regulation", noNews: "No related events in the selected window.",
  chart: "Published price series", chartMissing: "No price series available", technical: "Technical metrics · MarketRadar", closeRange: "52W range of daily assessments (not intraday extremes)",
  volatility: "Annualized volatility (20 daily log returns)", distance: "Distance to", ask: "Ask MarketRadar", askQuestion: "What is happening with", unknownCause: "The available evidence does not establish the cause of the price move.",
  metadata: "Instrument and dataset traceability", frequency: "Frequency", region: "Region", retrieved: "Retrieved", license: "License / storage", noOhlc: "Close only · OHLC and volume unavailable", observations: "Observations", status: "Coverage", back: "All commodities",
  gainers: "Largest gains", losers: "Largest losses", volatile: "Highest volatility", rsiHigh: "Highest RSI14", rsiLow: "Lowest RSI14", nearHigh: "Nearest 52W high", nearLow: "Nearest 52W low",
  atrHelp: "Wilder average true range, 14 daily sessions. Requires actual high and low prices.", rsiHelp: "Wilder momentum oscillator, 14 daily sessions. Descriptive, not a recommendation.", rangeHelp: "Requires one full year of observations. Close-only sources measure daily assessments, not intraday extremes.", unitHelp: "Provider currency and physical unit. No silent conversions.", relationHelp: "Curated economic mechanism or classification; not proof of a company's direct exposure.",
  benchmarkHelp: "A defined published reference. Monthly averages are not live tradable prices.", spotHelp: "An assessment of the physical cash market at the named location. Not a futures contract.", futureHelp: "One delivery contract with an expiry; it is not the physical commodity.", continuousHelp: "A provider-defined rolling futures series. Roll gaps can distort apparent price returns.", proxyHelp: "A different asset used for context; never the physical commodity's spot price.",
  error: "Commodity data could not be loaded. Check the database and migration; this is not missing provider coverage.",
  retry: "Try again", stale: "STALE", monthlyAverage: "Monthly averages", priceAssessment: "Published daily assessments",
  names: { gold: "Gold", silver: "Silver", wti: "WTI crude oil", brent: "Brent crude oil", "natural-gas": "Natural gas", copper: "Copper", uranium: "Uranium", lithium: "Lithium" },
  families: { precious: "Precious metals", energy: "Energy", industrial: "Industrial metals", strategic: "Strategic materials" },
  units: { troy_ounce: "troy ounce", barrel: "barrel", MMBtu: "MMBtu", metric_tonne: "metric tonne", lb_U3O8: "lb U₃O₈" },
  types: { SPOT: "SPOT", FUTURE: "FUTURE", CONTINUOUS_FUTURE: "CONTINUOUS FUTURE", BENCHMARK: "BENCHMARK", INDEX: "INDEX", PROXY: "PROXY" },
};
type Copy = { [K in keyof typeof en]: typeof en[K] };
const es: Copy = {
  ...en,
  spotGroup: "Precios spot publicados", monthlyGroup: "Medias mensuales", uncoveredGroup: "Sin serie de precios", delayed: "Publicación con desfase",
  previousObservation: "frente a la observación anterior", previousMonth: "frente al mes anterior", coverageSummary: "con serie de precios", reviewDate: "Descarga de los datos guardados", openSource: "Abrir fuente original",
  notLoaded: "Serie de precios pendiente de carga", possibleDelay: "Posible retraso de actualización", noGainers: "Sin subidas", noLosers: "Sin caídas", compared: "series comparadas",
  summary: "Resumen", priceTab: "Precio", driversTab: "Factores", exposureTab: "Sectores y empresas", newsTab: "Noticias", sourcesTab: "Datos y fuentes", sections: "Secciones de la materia prima",
  monthlyLatest: "Último benchmark mensual", dailyLatest: "Última evaluación spot publicada", seeAll: "Ver todos", seeMore: "Ver más", additional: "mecanismos adicionales", moreRelations: "Más relaciones", fullMatrix: "Matriz de rendimiento completa", performance: "Rendimiento", volatilityTab: "Volatilidad", weeks52: "52 semanas", newsAnalysis: "Analizar evento", loadMore: "Cargar 10 eventos más", shown: "eventos mostrados", chains: "Cadenas de mecanismos", method: "Metodología y limitaciones",
  dailyUnavailable: "Indicadores técnicos diarios no disponibles: esta fuente publica una media mensual y no OHLC diario.", missingIndicators: "Indicadores técnicos no disponibles: no hay una serie de precios aprobada.", noAtr: "ATR y volumen no disponibles: la fuente publica evaluaciones diarias sin OHLC ni volumen negociado.", noDocumented: "No hay exposición empresarial documentada en el grafo existente.", noSeparateInference: "No hay otra exposición empresarial inferida definida; la pertenencia a una industria se mantiene como relación sectorial.",
  title: "Materias primas", subtitle: "Metales, energía y materiales estratégicos que conectan la economía mundial con sectores y empresas.",
  updated: "Última observación publicada", instruments: "Instrumento", price: "Último valor", unit: "Unidad de precio", source: "Fuente", calculated: "CALCULADO", inferred: "INFERIDO", missing: "DATOS NO DISPONIBLES",
  monthly: "Media mensual · no es una cotización spot diaria", daily: "Evaluación spot diaria · con retraso", noDaily: "Serie mensual: no hay variaciones diarias ni indicadores técnicos diarios.",
  noSource: "No hay una fuente gratuita adecuada configurada con permisos de almacenamiento verificados. No se muestra ningún proxy ni precio inventado.",
  matrix: "Matriz de rendimiento", map: "Mapa de mercado", equal: "Bloques de igual tamaño · sin ponderar por capitalización", ranking: "Rankings · solo datos diarios", emptyRanking: "Datos comparables insuficientes",
  drivers: "Factores estructurales", moves: "Factores estructurales", potential: "RELACIÓN POTENCIAL", caveat: "Los signos indican la dirección estimada de la relación si aumenta el factor.",
  sectors: "Sectores e industrias relacionados", companies: "Empresas relacionadas", sectoral: "RELACIÓN SECTORIAL", documented: "EXPOSICIÓN DOCUMENTADA", direct: "DIRECTO", sourceBased: "SEGÚN FUENTES",
  relationship: "Relación", mechanism: "Mecanismo", horizon: "Horizonte", confidence: "Confianza", evidence: "Evidencia", reviewed: "Revisado", noRelations: "No hay una relación justificada definida en el grafo existente.",
  news: "Noticias y eventos relacionados · últimos 7 días", all: "Todas", macro: "Macro", geopolitics: "Geopolítica", supply: "Oferta", demand: "Demanda", corporate: "Empresas", regulation: "Regulación", noNews: "No hay eventos relacionados en el periodo seleccionado.",
  chart: "Serie de precios publicada", chartMissing: "No hay serie de precios disponible", technical: "Métricas técnicas · MarketRadar", closeRange: "Rango 52W de evaluaciones diarias (no extremos intradía)",
  volatility: "Volatilidad anualizada (20 rendimientos logarítmicos diarios)", distance: "Distancia a", ask: "Ask MarketRadar", askQuestion: "Qué está pasando con", unknownCause: "La evidencia disponible no permite establecer la causa del movimiento de precio.",
  metadata: "Trazabilidad del instrumento y dataset", frequency: "Frecuencia", region: "Región", retrieved: "Descargado", license: "Licencia / almacenamiento", noOhlc: "Solo precio diario · OHLC y volumen no disponibles", observations: "Observaciones", status: "Cobertura", back: "Todas las materias primas",
  gainers: "Mayores subidas", losers: "Mayores caídas", volatile: "Mayor volatilidad", rsiHigh: "RSI14 más alto", rsiLow: "RSI14 más bajo", nearHigh: "Cerca del máximo 52W", nearLow: "Cerca del mínimo 52W",
  atrHelp: "Rango verdadero medio de Wilder, 14 sesiones diarias. Requiere máximos y mínimos reales.", rsiHelp: "Oscilador de impulso de Wilder, 14 sesiones diarias. Descriptivo, no una recomendación.", rangeHelp: "Requiere un año completo de observaciones. Las fuentes con solo cierre miden evaluaciones diarias, no extremos intradía.", unitHelp: "Divisa y unidad física del proveedor. Sin conversiones silenciosas.", relationHelp: "Mecanismo económico curado o clasificación; no demuestra exposición directa de una empresa.",
  benchmarkHelp: "Referencia publicada y definida. Una media mensual no es un precio negociable en vivo.", spotHelp: "Evaluación del mercado físico al contado en la ubicación indicada. No es un contrato de futuros.", futureHelp: "Contrato de entrega concreto con vencimiento; no equivale a la materia prima física.", continuousHelp: "Serie de futuros renovada según la metodología del proveedor. Los saltos de rollover pueden distorsionar los rendimientos.", proxyHelp: "Otro activo utilizado como contexto; nunca equivale al precio spot de la materia prima.",
  error: "No se pudieron cargar los datos. Revisa la base y la migración; esto no es ausencia de cobertura del proveedor.",
  retry: "Reintentar", stale: "DESACTUALIZADO", monthlyAverage: "Medias mensuales", priceAssessment: "Evaluaciones diarias publicadas",
  names: { gold: "Oro", silver: "Plata", wti: "Petróleo WTI", brent: "Petróleo Brent", "natural-gas": "Gas natural", copper: "Cobre", uranium: "Uranio", lithium: "Litio" },
  families: { precious: "Metales preciosos", energy: "Energía", industrial: "Metales industriales", strategic: "Materiales estratégicos" },
  units: { troy_ounce: "onza troy", barrel: "barril", MMBtu: "MMBtu", metric_tonne: "tonelada métrica", lb_U3O8: "lb U₃O₈" },
  types: { SPOT: "SPOT", FUTURE: "FUTURO", CONTINUOUS_FUTURE: "FUTURO CONTINUO", BENCHMARK: "BENCHMARK", INDEX: "ÍNDICE", PROXY: "PROXY" },
};
export const commodityCopy = (locale: Locale) => locale === "es" ? es : en;
export const commodityName = (locale: Locale, slug: string) => commodityCopy(locale).names[slug as keyof typeof en.names] ?? slug;
export const familyName = (locale: Locale, family: CommodityFamily) => commodityCopy(locale).families[family];
export function commodityObservationLabel(date: string, monthly: boolean, locale: Locale): string {
  if (!monthly) return formatDate(date, locale);
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
  return locale === "es" ? `Media de ${month}` : `${month} average`;
}
export function instrumentHelp(locale: Locale, type: InstrumentType) {
  const c = commodityCopy(locale);
  return ({ SPOT: c.spotHelp, FUTURE: c.futureHelp, CONTINUOUS_FUTURE: c.continuousHelp, BENCHMARK: c.benchmarkHelp, INDEX: c.benchmarkHelp, PROXY: c.proxyHelp })[type];
}
