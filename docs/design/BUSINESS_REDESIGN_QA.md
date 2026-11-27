# Business Intelligence: rediseño de presentación

Validación local del 30/09/2026. Esta fase continúa el estado existente: no modifica el dominio, la ingesta, el esquema Supabase, el extractor SEC ni los motores de traducción o noticias. No se ha hecho commit ni push.

## Implementación y archivos

- `src/app/company/[ticker]/business/page.tsx`: composición servidor, rejilla de doce columnas, secciones condicionales, contexto de noticias con Suspense y hasta treinta hipótesis consultadas.
- `src/components/business/business-profile.tsx`: hero, tres tarjetas, resumen compacto en overview, procedencia y fuentes.
- `src/components/business/segment-revenue.tsx`: superficie navy, cantidades reportadas, agrupación por unidad y periodo fiscal, evidencia por importe.
- `src/components/business/business-sections.tsx`: clientes/mercados, geografía, riesgos, hitos y actividades documentadas.
- `src/components/business/business-context.tsx`: conexiones económicas y cuatro eventos únicos iniciales; el resto de la respuesta y relaciones adicionales se conservan en desplegables.
- `src/components/business/evidence-drawer.tsx`: isla cliente para evidencia y referencias SEC.
- `src/components/business/business-navigation.tsx`: navegación horizontal sticky con sección activa y detección de secciones que llegan por streaming.
- `src/components/business/presentation.ts`: selección editorial pura sobre declaraciones almacenadas, deduplicación, extractos acotados, términos y ubicaciones respaldadas.
- `src/i18n/business.ts`, `messages.ts`, `classification.ts`: mensajes ES/EN y traducciones de etiquetas GICS del piloto.
- `src/app/globals.css`, `src/app/layout.tsx`, `src/components/layout/app-shell.tsx`: estilos con tokens existentes, reduced motion, integración del scroll de Next 16 y ajuste del indicador a 1024 px.
- `business-profile.test.tsx`, `business-context.test.tsx`: pruebas de evidencia, estados y selección editorial.

## Decisiones UX y editoriales

El hero usa una declaración existente con referencia. Las tres tarjetas priorizan actividad operativa, oferta y monetización; pueden reutilizar una declaración operativa almacenada en productos, sin modificar el perfil. Se ocultan frases de RR. HH., biografías ejecutivas y encabezados de catálogo sin contenido. Los extractos largos terminan en elipsis y el panel de evidencia mantiene el texto completo. Las síntesis existentes siguen identificadas como síntesis local; no se genera nueva narrativa.

El overview muestra únicamente las tres tarjetas compactas, procedencia y CTA. La vista Negocio mantiene clientes, drivers, fortalezas declaradas, dependencias, riesgos, competencia y contexto con jerarquía propia. Las secciones opcionales vacías desaparecen. Los campos nucleares ausentes conservan un estado breve. «Todos los campos documentados» describe cobertura de campos, no revisión humana ni validación semántica.

Las barras comparan importes con unidad y periodo iguales respecto al máximo de su grupo. No representan porcentajes de ingresos. No hay total supuesto, cuotas calculadas ni mezcla de ejercicios. Un perfil sin desglose cuantitativo muestra una ausencia discreta. Las ubicaciones deben aparecer tanto en la declaración como en su cita original; los chips abren esa evidencia y no atribuyen fábricas ni exposición de ventas. Los clientes se presentan como tipos o mercados documentados, sin inventar empresas compradoras.

Los riesgos se agrupan por palabras temáticas, sin severidad. La cronología excluye biografías; solo asigna año cuando hay un único año inequívoco en la declaración. Varias fechas no se interpretan. Las actividades de cadena de valor aparecen cuando hay evidencia de insumos, fabricación, productos y clientes; no se dibujan enlaces proveedor-cliente no verificados.

Las conexiones distinguen relaciones sectoriales y del emisor y mantienen mecanismo, procedencia y aviso de ausencia de causalidad/predicción. El contexto inicial tiene cuatro eventos únicos; cada evento conserva dirección, horizonte, confianza, fecha, relación y enlace de análisis. Los desplegables no descartan relaciones repetidas del mismo evento.

## Evidencia, idiomas y accesibilidad

Las referencias compactas abren un diálogo modal nativo. Incluye afirmación completa (o importe formateado que aparece en la tarjeta), cita literal, traducción ES almacenada, original EN, tipo de contenido, fuente, formulario, Item, accession, fecha y referencia estable de párrafo. El enlace lleva al informe oficial; no se inventan páginas PDF.

Comprobado en navegador: Escape, cierre, bloqueo del scroll de fondo, devolución explícita del foco al botón de origen y anchura completa a 390 px. El diálogo nativo conserva el foco modal; controles con nombres accesibles, foco visible y enlaces navegables por teclado. Las anclas respetan la barra sticky y reduced motion. No se realizó una auditoría WCAG exhaustiva ni una certificación con lector de pantalla.

ES/EN usa el sistema i18n existente. Cuando falta ES se muestra el texto inglés junto con «Original EN · traducción no disponible». No se retraduce ni reingiere para rellenar huecos. El cambio de idioma y el panel de evidencia se comprobaron en ambos idiomas.

## Revisión visual y de casos

Se inspeccionaron `/dev/ui`, el overview, otras vistas de empresa y los ocho perfiles actuales. Capturas completas: `business-v2-{TICKER}-1440.png`.

| Empresa | Caso revisado |
| --- | --- |
| MU | Memorias; importes por unidades de negocio, fallback EN y evidencia por importe |
| AAPL | Actividad operativa y productos; prioridad frente a contenido de RR. HH. |
| JPM | Banco; perfil parcial y ausencia de fortalezas opcionales |
| WMT | Retail; perfil parcial y etiquetas de clasificación ES |
| CAT | Industria; descripción operativa y overview compacto |
| CVX | Energía; Items existentes sin completar MD&A por referencia |
| JNJ | Salud; segmentos de negocio documentados |
| ACN | Servicios; ausencia de cuantitativos y varias secciones opcionales |

| Viewport | clientWidth / scrollWidth | Resultado |
| --- | --- | --- |
| 1920 | 1905 / 1905 | Sin overflow de página |
| 1440 | 1425 / 1425 | Ocho empresas sin overflow de página |
| 1366 | 1351 / 1351 | Tarjetas y fuentes legibles |
| 1024 | 1009 / 1009 | Corregido desbordamiento del indicador global |
| 390 | 375 / 375 | Una columna, barras legibles y drawer de anchura completa |

La diferencia de quince píxeles es la barra de scroll vertical. La navegación horizontal tiene scroll propio. El capturador del navegador limita el ancho físico de alguna captura a 1920; la medición del documento confirma que no es overflow de la aplicación.

Las pruebas automatizadas cubren perfil con todos los campos, parcial, fallido, traducción ausente, ausencia de cantidades, desglose sin completitud, periodos incompatibles, GOOG/GOOGL con identidad compartida, evidencia, overview, selección no mutante, geografía respaldada y eventos únicos con relaciones adicionales.

## Comparación de concepto y resultado

Concepto de composición generado con ImageGen, solo como referencia visual: `C:/Users/Jorge/.codex/generated_images/01a0f2f8-0ac6-7770-bc95-484e1899ce91/exec-d78b72f8-df7e-48cb-a863-a700b8c7dcf5.png`. Las capturas reales se guardan en `C:/Users/Jorge/.codex/visualizations/2026/09/30/01a0f2f8-0ac6-7770-bc95-484e1899ce91/`.

1. Paleta: fondo crema, tinta oscura, amarillo de marca y navy del sistema actual.
2. Tipografía: jerarquía y cantidades con fuentes instaladas; se conserva el sistema tipográfico del producto.
3. Bordes: paneles delineados y controles compactos coherentes con `/dev/ui`.
4. Rejilla: tres tarjetas núcleo y fila 8/4 para ingresos/drivers; una columna móvil.
5. Ingresos: contraste navy/amarillo, valores absolutos y fuente por barra.
6. Navegación: sticky compacta, sección activa y anclas accesibles.
7. Evidencia: referencias discretas en las tarjetas; detalle completo en drawer.
8. Densidad: lecturas iniciales acotadas y desplegables conservando acceso al material adicional.

Desviaciones intencionadas del concepto: shell, encabezado y precio reales del producto; ningún precio o texto ilustrativo del concepto se traslada al código. La longitud y el idioma del contenido dependen de las declaraciones guardadas, no de un mockup. El bloque de ingresos usa la superficie navy completa. La implementación y el drawer finales se revisaron mediante `view_image` sobre sus capturas actuales.

## Verificación y deuda pendiente

`npm run lint`, `npm run typecheck`, `npm run test` (49 archivos, 325 pruebas) y `npm run build` pasan. Consola inspeccionada: sin errores; se observaron avisos históricos de Fast Refresh y un aviso de scroll de Next, corregido con el atributo documentado `data-scroll-behavior="smooth"`.

La deuda es principalmente de datos y clasificación editorial: cobertura poblada incremental, traducciones incompletas, declaraciones todavía sin revisión humana, clasificación temática por vocabulario limitado, diccionario geográfico sin tipología de instalaciones, y ausencia de metadatos de completitud para calcular cuotas. No hay entidades de cliente verificadas ni enlaces de cadena de valor auditados. El excerptor existente puede cortar una comparación después del importe válido en una cita con decimales (observado en MU); se conserva literalmente y se ofrece el original. No se alteró ese extractor en esta fase de presentación. Ingesta de informes externos/20-F y MD&A por referencia sigue fuera de esta fase.
