# Materias primas — implementación y operación

Rutas: `/commodities` y `/commodity/[slug]`. Slugs: gold, silver, wti, brent, natural-gas, copper, uranium, lithium. Interfaz ES/EN integrada con selector existente; Financial Brutalism con Panel, Badge, MetricCard, Table, Sparkline y PriceChart existentes.

## Qué se mide

Commodity no equivale a instrumento. WTI Cushing, Brent Europe y Henry Hub son evaluaciones spot físicas publicadas por EIA, con ubicación/unidad definida y retraso. Oro, plata y cobre son referencias de media mensual Pink Sheet del Banco Mundial: **no** XAU/USD/XAG/USD diarios, ni futuro continuo ni ETF. Los meses se representan por su último día de calendario, como etiqueta del periodo; no como sesión diaria negociada.

Sin fuente aprobada de uranio/litio: fichas MISSING, sin precio, gráfico, métricas o proxy fabricado; sí conservan relaciones y noticias reales del grafo. Véase [auditoría](data/commodities-provider-audit.md).

## Arquitectura y procedencia

- Dominio: `src/domain/commodities.ts`; catálogo extensible: `src/commodities/catalog.ts`.
- Puertos: `CommodityPriceSource`, `CommodityMetadataSource`, `CommodityQuoteSource`, `CommodityProviderAdapter`; repositorio y sync store separados.
- Adaptadores: descargas estructuradas oficiales, validación de hoja/símbolo/unidad; SheetJS 0.20.3 fijado desde CDN oficial únicamente en ingestión, sin enviarlo al navegador.
- Persistencia: tablas `commodities`, `commodity_instruments`, `commodity_price_series`; datos compactos `[date, close, open, high, low, volume]`. Unidad bruta preservada, ninguna conversión ni duplicación de precio normalizado.
- Procedencia por serie: source, sourceLabel, dataset, asOf, ingestedAt/retrievedAt, isDelayed, isDemo; proveedor, frequency, instrumentType, currency, priceUnit, licenseClass y URL en instrumento. No existe fallback DEMO.
- RLS: lectura pública anon/authenticated; escritura solo service_role del CLI. No secreto expuesto al cliente.
- Migración `20260930204228_commodities.sql`: aplicada y verificada en Supabase **local**. No se ha desplegado a un proyecto remoto.

## Sincronización

```powershell
npm run sync -- commodities
npm run sync -- commodities --slug gold
npm run sync -- commodities --status
npm run sync -- commodities-report
npm run sync -- commodities-report --write
```

Primera carga: seis años; incluye más de cinco para el denominador del retorno 5Y. Siguientes: reconciliar 90 días desde última observación, merge por fecha, recortar histórico. Sin cambios: cero escrituras de observaciones. Los archivos oficiales se descargan completos: incrementalidad de persistencia, no de transferencia. Cuatro descargas/run (tres EIA y una compartida Banco Mundial).

Logs y `sync_runs` existentes conservan estado, registros y errores por activo; uranio/litio producen warnings MISSING, no FAIL. La ejecución continúa cuando falla un activo y el siguiente run reanuda leyendo las series existentes. `--slug` permite repetir solo el activo pendiente. No hay nueva CLI ni automatización/scheduler creada.

Revisiones anteriores a 90 días: ejecutar recarga explícita eliminando solo la serie de instrumento afectada tras revisión o ampliar el procedimiento en la próxima iteración; `--since` limita retención, no obliga a una recarga completa. No se incorpora una escritura destructiva automática.

## Indicadores y métricas

Retornos simples calendario 1D/1W/1M/3M/6M/YTD/1Y/3Y/5Y con observación anterior al límite y tolerancia máxima de 7 días (diario) / 35 días (mensual). YTD: última observación anterior al inicio del año. 1D es la última evaluación publicada frente a la anterior; nunca un precio en vivo.

SMA20/50/200, EMA20/50/200, RSI14 Wilder y MACD12/26/9 reutilizan `lib/calculations/indicators.ts`. Se requieren suficientes observaciones; para las series mensuales, los indicadores diarios son null. Volatilidad: desviación muestral de 20 rendimientos logarítmicos diarios, anualizada por √252; no calculable con precios cero/negativos o menos de 20 retornos válidos.

ATR14 solo con high/low/open reales; no se construyen velas con close repetido. Las fuentes seleccionadas no ofrecen OHLC, por lo que ATR queda null. Rango 52W diario requiere un año de cobertura y >=200 observaciones: máximo/mínimo de evaluaciones diarias, claramente distinto de extremos intradía. Volumen solo cuando existe.

No hay scores opacos ni recomendación de compra/venta. Futuros individuales y continuos están tipados pero no seleccionados. Cualquier futuro continuo necesita metodología de rollover explícita y validada; el salto de renovación no es un rendimiento económico ni total return. No se realiza stitching propio.

## Dashboard y ficha

Dashboard: cuatro familias, ocho tarjetas con instrumento/unidad/variaciones/sparkline/procedencia, matriz de nueve periodos, mapa de igual tamaño, siete rankings diarios, mecanismos globales y eventos. Sin tamaño por capitalización ficticia ni gradientes.

Ficha: hero, procedencia y nueve retornos, chart navy con siete periodos; línea para close-only, velas únicamente con OHLC real; EMA disponibles cuando hay historial suficiente. Métricas, mecanismos con signo potencial/horizonte/confianza/evidencia/fecha de revisión, industrias y empresas relacionadas, eventos de siete días y trazabilidad. Fuentes sin precios mantienen estado vacío explícito.

Noticias: reutiliza `getGroupNews`, EventCard, confidence, traducción y taxonomy; filtros Todas/Macro/Geopolítica/Oferta/Demanda/Empresas/Regulación sobre tipos y mecanismos existentes. La oferta/demanda usa evidencia de mecanismo, no solo coincidencia textual. Los nodos de News/Ask enlazan a las fichas; crudo genérico enlaza al bloque energético. No se han reinventado las noticias almacenadas; las próximas ingestas reconocerán nodos específicos WTI/Brent.

Grafo: usa relaciones ya curadas. Las cadenas de dos o tres aristas se recorren sin ciclos y conservan cada evidencia (por ejemplo IA → centros de datos → cobre). El mecanismo económico se muestra y traduce; la confianza es confianza en la relación, no probabilidad de un precio futuro. Las compañías pertenecientes a una industria se etiquetan RELACIÓN SECTORIAL, incluso FCX/ALB si no hay arista documental directa. Ficha de empresa incorpora enlaces de vuelta a commodities relacionadas.

Ask: recupera instrumento, observación real y retornos de los repositorios, relaciones del grafo y eventos del News Engine. Genera evidencias MARKET_DATA, INFERENCE y UNKNOWN con IDs; FACT/SOURCE_CLAIM se mantienen según las fuentes existentes. No admite la premisa de una subida diaria de oro cuando la fuente es mensual; declara la causa desconocida. Ejemplos desde fichas; pregunta libre admite oro/cobre/petróleo/uranio/litio y relaciones sectoriales.

## Almacenamiento observado

Consulta local antes: `pg_database_size` = 329.649.299 bytes = **314,38 MiB**. Tras ingestión/migración: **314,62 MiB**. Las tres tablas nuevas suman **204.800 bytes = 200 KiB = 0,195 MiB**, incluyendo índices/TOAST. La diferencia del tamaño de base no mide exclusivamente commodities: la aplicación sigue operando.

4.729 observaciones: WTI 1.498, Brent 1.517, Henry Hub 1.498, metales 72 cada uno. Estimación conservadora bruta: (3 × 252 días × 80 bytes) + (3 × 12 meses × 80 bytes) ≈ **0,061 MiB/año** de nuevo payload; compresión y overhead de PostgreSQL varían. La retención rodante de seis años acota el tamaño de las series. `sync_runs` crece con cada ejecución: mantener el pruning existente. No crear métricas redundantes ni provenance por cada fila.

Estas medidas corresponden a la base local `marketradar`, no demuestran ocupación del proyecto cloud. Su tamaño remoto queda **no medido**. Antes de desplegar, revisar la ocupación remota y aplicar esta misma consulta; esta fase no modifica cloud.

## Validación y siguientes pasos

Matriz real y JSON: [coverage](data/commodities-coverage.md). Decisión de dominio: [ADR-0011](decisions/ADR-0011-commodities-instruments-published-series.md). Navegador/QA: [commodities QA](design/COMMODITIES_QA.md).

Deuda: URL versionada de Pink Sheet; sin validación de revisiones antiguas de modo automático; sin medición cloud; sin feed OHLC ni indicadores diarios para metales; sin benchmarks aprobados para uranio/litio. El puerto QuoteSource está definido como extensión; esta fase usa última observación almacenada, sin feed live. Sin protección de lease específica ante dos operadores lanzando el mismo job en paralelo: operar un job a la vez como CLI personal.

Próxima iteración: adaptador EIA API con clave gratuita cuando esté disponible, fetch condicionado/cache para transferencias, revisión automatizada del catálogo editorial Banco Mundial, evidencias SEC/Business Intelligence directas por empresa y contratos de benchmark de uranio/litio que mantengan coste cero. No habilitar un proxy sin tiparlo y documentar qué representa.
