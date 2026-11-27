# MarketRadar en producción

- Web: Vercel Hobby, proyecto `marketradar`, conectado a `main`.
- Datos: Supabase Free, proyecto `dbdgqzhfcvfoukyngsso`, región Irlanda.
- La base local mantiene su conexión en `.env.local`. La publicación usa una copia independiente.

## Variables de Vercel

`SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable), `HEADLINE_TRANSLATION_MODE=cache-only`, `HEADLINE_TRANSLATION_PROVIDER=libretranslate` y `HEADLINE_TRANSLATION_VERSION=libretranslate-1.9.6-argos-finance-2`.
La web lee mediante RLS. No necesita claves de escritura, Alpaca ni Ollama.

## Actualizaciones

`.github/workflows/sync-market.yml` ejecuta el sincronizador cada hora, al minuto 23 UTC, y permite ejecución manual desde GitHub Actions.
Usa Alpaca Basic, SEC y las fuentes gratuitas de noticias. No recibe EODHD ni OpenAI y no activa servicios de pago.
Las credenciales están en los secretos `MARKETRADAR_*` del repositorio, nunca en código ni en Vercel.
GitHub puede retrasar las ejecuciones programadas y desactivarlas tras 60 días sin actividad del repositorio.

El workflow `sync-translations.yml` se ejecuta después de una ingesta de noticias satisfactoria en `main`, cada hora como recuperación y manualmente. Arranca LibreTranslate mediante `compose.translation.yaml` y procesa hasta 1000 títulos pendientes por idioma. Incluye los titulares de eventos y de sus fuentes, pagina todos los eventos almacenados y prioriza los actualizados recientemente. Cada lote completado queda guardado, y los fallos al escribir provocan una ejecución fallida. El resumen de Actions muestra los guardados y los pendientes.

La web y el workflow deben compartir proveedor y versión, ya que forman parte de la clave de caché. El cambio del titular, idioma o fuente genera una traducción nueva. Hasta que esté disponible, la web muestra el original identificado. En modo `cache-only`, una caída del traductor conserva las traducciones ya guardadas. En local, las traducciones pendientes se generan al abrir la página con LibreTranslate en `127.0.0.1:5000`.

## Límites

La copia inicial ocupa aproximadamente 294 MB de los 500 MB de Supabase Free. El histórico de mercado crecerá: al alcanzar el límite, Supabase puede impedir nuevas escrituras.
Vercel Hobby está destinado a proyectos personales no comerciales. Los runners estándar de GitHub son gratuitos para este repositorio público.
No se han añadido planes de pago ni un dominio de pago. La ingestión sigue sujeta a disponibilidad y límites de cada fuente.
