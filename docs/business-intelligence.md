# Business Intelligence · perfil por emisor

La ficha incorpora un resumen «ADN de la empresa» y `/company/[ticker]/business`, entre Resumen y Finanzas. Ambos idiomas usan el mismo perfil del emisor; GOOG y GOOGL no duplican documentos ni síntesis. La cotización, SEC XBRL, noticias, Intelligence Engine y sus cálculos mantienen sus fuentes existentes.

## Arquitectura

`SecClient` → `CachedSecSource` (submissions) → `CachedNarrativeSource` (documento original) → extractor HTML → selección de evidencia → extractos / síntesis local → validación de trazabilidad → `SupabaseBusinessStore` → `BusinessRepository` → componentes de servidor.

- `src/domain/business.ts`: esquema versionado con actividad, productos, ingresos, clientes, segmentos, geografía, motores, fortalezas, dependencias, competencia, riesgos e historia.
- `src/providers/sec/narrative.ts`: parse5 interpreta HTML e inline XBRL; excluye scripts, estilos y bloques ocultos. Detecta encabezados en texto y tablas, evita entradas breves del índice y corta al siguiente Item, incluidos 1B y 7A. Cada párrafo normalizado tiene una referencia estable, **no una página inventada**.
- `src/business/extract.ts`: selección determinista sobre todos los párrafos de los Items recuperados; penaliza boilerplate. No usa conocimiento externo para completar huecos. Preserva frases originales y las clasifica como declaraciones del emisor.
- `src/business/local-model.ts`: Ollama local con esquema JSON de Zod. La recuperación recorre todo el contenido; el modelo recibe evidencia seleccionada, no una truncación de las primeras páginas. Cada síntesis debe citar literalmente un párrafo de origen y no introducir números ausentes. No se admiten métricas financieras generadas por IA.
- `src/sync/business-job.ts`: agrupa securities por `companyId`, descubre el 10-K más reciente y sigue las páginas históricas de submissions si es necesario. Al cambiar accession o versión de procesamiento se actualiza el perfil. Si la actualización falla se conserva el último perfil válido.
- `company_business_profiles`: una fila JSONB compacta por emisor, con estado de ingesta, fecha de comprobación y error operativo. Lectura pública con RLS; escritura solo desde CLI con service_role.

## Uso

```powershell
# Muestra de ocho actividades distintas: MU AAPL JPM WMT CAT CVX JNJ ACN
npm run sync -- business --translate

# Síntesis editorial en el equipo, sin API de pago
ollama pull qwen3:4b
npm run sync -- business --tickers MU,AAPL,JPM,WMT,CAT,CVX,JNJ,ACN --model qwen3:4b --translate

# Universo completo; los perfiles pueden completarse incrementalmente
npm run sync -- business --index sp500 --translate

# Reprocesar documentos ya recuperados sin contactar SEC
npm run sync -- business --index sp500 --offline --model qwen3:4b --translate

# Cobertura y payload guardado
npm run sync -- business-report
```

`--offline` evita llamadas a SEC; la síntesis y las traducciones siguen usando servicios locales cuando se solicitan. `--force` reprocesa sin volver a descargar un filing inmutable. Las traducciones se guardan por texto de origen y las respuestas estructuradas por hash del documento, modelo, evidencia y versión de pipeline. Las consultas a submissions usan la caché SEC existente con edad máxima de 20 horas. No se descarga un documento dos veces para sus distintas clases de acciones.

El pipeline es un comando incremental independiente: no añade inferencia pesada a las peticiones web ni cambia el planificador actual. Puede ejecutarse periódicamente con el scheduler existente. No inicia nuevas llamadas de OpenAI ni altera su presupuesto. Los únicos endpoints de modelos/traducción admitidos por este comando son HTTP en localhost. El coste monetario de servicios permanece en 0; el procesamiento y el almacenamiento en disco utilizan el equipo del usuario.

## Evidencia y honestidad

Cada afirmación guarda EN, ES (o null), tipo, accession, Item, párrafo y cita literal. Cada documento guarda CIK, formulario, fecha de presentación, cierre del periodo, URL pública, recuperación y SHA-256. La UI muestra fecha del informe y de actualización, cobertura parcial, traducción ausente, última actualización fallida e informe de más de 400 días. «Cobertura completa» significa que existen campos documentados para todas las preguntas, **no revisión humana ni verificación independiente**.

La validación mecánica acredita la existencia de la cita y rechaza números nuevos; **no demuestra por sí sola que una paráfrasis o traducción sea semánticamente perfecta**. La UI identifica las síntesis locales sin revisión humana y facilita el original para auditarlas. Las declaraciones sobre ventajas competitivas son del emisor; las inferencias del grafo son relaciones potenciales, sin causalidad automática sobre el precio.

También se rechazan siglas que no aparezcan en la cita y errores detectables de traducción de venta. Las traducciones rechazadas se dejan en inglés con aviso explícito. La relevancia editorial de los extractos sigue siendo mejorable: por ejemplo, el contexto histórico puede contener biografías de directivos.

El grafo existente aporta proveedores, exposiciones y motores sectoriales; cada relación conserva su mecanismo, origen, revisión y evidencia. Las relaciones sectoriales se diferencian de exposiciones individuales. Los pares de subindustria GICS permanecen en Comparables y no se convierten automáticamente en competidores documentados. El News Engine aporta eventos e impactos recientes en la pestaña Negocio.

## Segmentos cuantitativos

La primera extracción admite una forma conservadora de narrativa: ingresos explícitos en USD de un acrónimo previamente identificado como unidad de negocio/reportable segment, con escala (`million`/`billion`) y ejercicio iguales al cierre del 10-K. No se confunden ingresos de productos con segmentos, ni se estiman cuotas a partir de un desglose incompleto. El inicio fiscal se conserva como null cuando no figura en esta evidencia; no se supone un calendario de 365 días para ejercicios de 52/53 semanas. La validación recomputa importes y periodos desde el documento para impedir modificaciones de IA.

Las barras muestran ingresos absolutos y el ejercicio, con la cita del importe. La cobertura de tablas complejas e iXBRL dimensional es incremental; los casos no soportados muestran «no disponible» en vez de porcentajes supuestos.

## Persistencia y plan gratuito

Migración: `supabase/migrations/20260930154118_business_profiles.sql`. Solo un perfil actual por emisor; no se acumulan copias completas del informe ni versiones históricas en Postgres. Los originales y extractos viven en `data/cache/sec/narratives`, fuera de Git. Las versiones de caché se pueden limpiar en disco tras conservar la evidencia requerida; no hay crecimiento de informes completos en Supabase.

- Límite SQL: 96 KiB de JSONB textual por emisor. El escritor impone 90.000 bytes UTF-8 de payload antes de enviar.
- 500 emisores: techo de payload textual de 46,875 MiB, más índices/TOAST y margen operativo. No es una garantía sobre el tamaño total de la base.
- Validación local inicial del 30/09/2026: 9 perfiles, 172.570 bytes de payload y 237.568 bytes de tabla; base completa 329.043.091 bytes. Los tamaños cambian durante la ingesta.
- Se verificaron RLS, lectura anon, rechazo de escritura anon, identidad del emisor, perfil requerido para estado disponible y límite de tamaño. El asesor de seguridad local no encontró incidencias.

La cuota del plan Free depende del tamaño total de la base, no del disco dedicado de planes de pago: [Supabase Database Size](https://supabase.com/docs/guides/platform/database-size), [Disk Size](https://supabase.com/docs/guides/platform/manage-your-usage/disk-size). Antes de ampliar cobertura en cloud hay que medir también su base, WAL/bloat y egress; las cifras anteriores son **locales**.

## Límites y siguientes ampliaciones

La fase posterior de presentación tiene su registro de componentes, decisiones editoriales, evidencia, capturas y validación (325 pruebas) en [BUSINESS_REDESIGN_QA.md](design/BUSINESS_REDESIGN_QA.md).

Validación final local del 30/09/2026: 314 pruebas en 48 archivos, lint y build correctos. Piloto actualizado de ocho actividades sin fallos; repetición sin cambios: ocho perfiles reutilizados y cero peticiones SEC. Cobertura total guardada: nueve perfiles de 500 emisores, 232.269 bytes de payload; cuatro con todos los campos y cinco parciales. Revisión en navegador a 1366, 1440, 1920 y 390 píxeles: ES/EN, apertura de evidencia, selección de escala y visibilidad de series. Se corrigió el desbordamiento del encabezado móvil; no se observaron errores ni avisos de consola en la sesión comprobada.

- La ingesta actual utiliza originales 10-K de SEC, no Companyfacts para narrativa. 20-F/40-F y documentos IR/PDF externos aún no se ingieren automáticamente.
- Algunos emisores incorporan MD&A por referencia (JPM y CVX en la muestra). Se identifica como sección ausente; no se confunde el stub con su contenido. Una ampliación futura podrá resolver anexos y referencias.
- XOM tiene un CIK registrado sin 10-K compatible en submissions; queda explícitamente sin perfil. No se sustituye el identificador por otro sin verificar la continuidad del emisor.
- El extractor es conservador: formatos inusuales y tablas complejas pueden requerir nuevos casos de prueba. No se escribe un perfil si ninguna sección se pudo localizar.
- Traducciones que fallen o introduzcan números incompatibles conservan el inglés y se etiquetan como no disponibles. El modelo local puede fallar; la extracción determinista permite seguir funcionando.
- La arquitectura cubre todo el universo mediante `--index sp500`; la muestra poblada es incremental, no 500 perfiles completos.

Fuentes técnicas: [SEC Submissions y XBRL APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces), [SEC acceso justo](https://www.sec.gov/about/developer-resources), [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs), [parse5](https://parse5.js.org/).
