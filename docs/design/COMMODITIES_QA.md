# QA de Materias primas

30 de septiembre de 2026. Aplicación local Next.js 16.3.6 y Supabase local. Se conservó el servidor de desarrollo existente. El Browser plugin no estaba disponible; se utilizó Playwright del runtime incluido.

## Comprobaciones finales

- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run test`: 51 archivos, 350 tests PASS; 25 tests nuevos de commodities.
- `npm run build`: PASS; rutas dinámicas `/commodities` y `/commodity/[slug]`.
- `git diff --check`: PASS después de retirar espacios de una línea generada por Supabase.
- `supabase db advisors --local --type security --level warn`: sin incidencias.

El conjunto nuevo cubre unidades e identidad del proveedor, OHLC inexistente, ceros/precios negativos reales, parsing de XLS/XLSX, límites de calendario e indicadores, validación de rollover, sincronización idempotente, aislamiento de fallos y reanudación, alias del News Engine, cadenas del grafo sin aristas inventadas, navegación inversa, exposición sectorial frente a documental, grounding de Ask, vocabulario ES/EN y filtros de noticias.

## Navegador

50 combinaciones: cinco rutas × ES/EN × cinco anchos (1920, 1440, 1366, 1024 y 390 px). Todas devuelven HTTP 200, contenido significativo, sin errores de consola/pageerror, sin overlay de error ni desbordamiento horizontal de la página. Las tablas pueden desplazarse dentro de su contenedor en móvil.

Rutas: `/commodities`, `/commodity/gold`, `/commodity/copper`, `/commodity/wti`, `/commodity/uranium`.

Interacciones PASS: periodo 1M del gráfico, EMA20, filtro Macro, cambio ES→EN mediante el selector existente y navegación de vuelta al dashboard. Los controles conservan `aria-pressed` correcto. El chart mantiene líneas cuando no hay OHLC y no inventa histogramas de volumen.

La primera ejecución encontró una diferencia de hidratación en el tiempo relativo de un evento al cruzar una hora. Se corrigió pasando una referencia temporal desde la página server a CommodityNews/EventList. Las dos ejecuciones posteriores de las 50 combinaciones terminaron con cero fallos; la última incluye los paneles de cadenas de mecanismos.

## Evidencia visual

La ejecución final conserva `results.json` y veinte capturas de primer viewport en `data/cache/commodities/qa/`: cada ruta en ES y EN a 1440 y 390 px. Son artefactos locales ignorados por Git.

Se inspeccionaron visualmente el dashboard ES desktop/EN mobile, oro ES mobile/EN desktop, cobre ES desktop/EN mobile, WTI ES mobile/EN desktop y uranio ES desktop/EN mobile. Se comprobó jerarquía, legibilidad, navy del gráfico, idioma, unidades, distinción diario/mensual y estado vacío. Además se inspeccionaron `matrix-es-1440.png` y `copper-chains-es-1440.png`.

Las cadenas muestran IA → centros de datos → demanda eléctrica → cobre, con evidencia, mecanismo, confianza y fecha de cada arista. No se presenta una probabilidad agregada ni una predicción. El estado uranio permanece MISSING y conserva noticias/relaciones sin simular una cotización.

Ask se verificó con preguntas sobre oro y uranio: identifica el benchmark mensual y la falta de rendimiento diario/causa demostrada, recupera evidencias MARKET_DATA/INFERENCE/UNKNOWN y marca la tabla de relaciones como INFERIDO. El recorrido cobre ↔ compañía se verifica también en los tests.

## Datos y límites

Sync real: seis instrumentos, 4.729 observaciones persistidas y dos MISSING, cero fallos. Segunda ejecución: 199 observaciones leídas y cero escritas. Ambas registradas en `sync_runs`. Reporte real: [cobertura](../data/commodities-coverage.md).

No se valida un despliegue cloud: migración y mediciones corresponden a Supabase local. El tamaño remoto queda no medido. No se realizó commit ni push.
