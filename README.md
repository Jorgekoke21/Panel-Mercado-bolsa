# MarketRadar

Terminal personal de análisis de mercados con precios de cierre, fundamentales SEC, noticias y herramientas de investigación.

El panel, los rankings y el filtro se basan en los componentes del S&P 500 con precios sincronizados. MarketRadar calcula indicadores y series sintéticas a partir de cierres ajustados por desdoblamientos. Las fichas muestran la fecha y la cobertura de sus datos. Los cierres oficiales de los índices, VIX y DXY requieren una fuente configurada con derechos de publicación.

Pulso global enlaza los titulares a sus fuentes. Los documentos oficiales se agrupan por separado y Mundo resume las menciones directas de la selección. Materias primas muestra observaciones de la EIA y el Banco Mundial cuando hay series disponibles. Negocio usa informes SEC y tiene cobertura parcial. Seguimiento guarda estados y notas en el navegador.

## Requisitos

- Node.js ≥ 20.9 (probado con 22)
- Docker Desktop (para Supabase local)

## Puesta en marcha

```bash
npm install
npm run db:start          # arranca Supabase local (la primera vez descarga imágenes Docker)
npm run db:reset          # aplica migraciones + seed del S&P 500
cp .env.example .env.local
npx supabase status       # copia API URL y anon key en .env.local
npm run dev               # http://localhost:3000
```

Los titulares dinámicos se traducen con LibreTranslate y Argos, sin API de pago. El artículo original permanece en `news_articles`; `news_headline_translations` guarda los títulos de presentación de eventos y fuentes en cada idioma. Si falta una traducción, se muestra el original con una marca de idioma sin impedir que se cargue Pulso global.

```bash
docker compose -f compose.translation.yaml up -d
npx supabase migration up --local  # en una base ya existente; no borra los datos
npx tsx --env-file=.env.local --conditions=react-server scripts/sync/translate-headlines.ts
```

LibreTranslate escucha en `127.0.0.1:5000`. En Vercel, configura `HEADLINE_TRANSLATION_MODE=cache-only`, `HEADLINE_TRANSLATION_PROVIDER=libretranslate` y `HEADLINE_TRANSLATION_VERSION=libretranslate-1.9.6-argos-finance-2`. La web lee la caché con la clave pública de Supabase. El trabajo «Translate MarketRadar headlines» escribe traducciones con la clave de servicio de GitHub Actions, después de la ingesta y cada hora. Vercel y Actions deben usar la misma base, proveedor y versión. La base local es independiente: traducir en local no actualiza producción. Ollama sigue disponible como alternativa explícita mediante las variables de `.env.example`.

Cada ejecución habitual procesa hasta 1.000 títulos pendientes por idioma. Para completar una instalación con un histórico sin traducir, ejecuta manualmente ese trabajo con `limit=10000`. Las traducciones se guardan por lotes, por lo que un corte conserva el progreso y la siguiente ejecución continúa con las pendientes.

Datos reales (requiere `SUPABASE_SERVICE_ROLE_KEY` en `.env.local`):

```bash
npm run sync -- sec --index sp500      # fundamentales SEC del S&P 500 (gratis, ~9 min la primera vez)
npm run sync -- alpaca --index sp500   # precios EE. UU. (gratis; claves de Alpaca Basic). ~5 min la 1.ª vez, ~2,5 min diario
npm run sync -- sec-report             # cobertura → docs/data/sec-coverage.md
npm run sync -- alpaca-report          # calidad de precios PASS/WARNING/MISSING/FAIL → docs/data/price-coverage.md
npm run sync -- alpaca-validate        # concilia ajustes con Alpaca → docs/data/alpaca-validation.md
npm run sync -- sec-classes            # acciones por clase (portadas XBRL; requiere SEC_USER_AGENT)
npm run sync -- status                 # frescura de los datos
```

La tarea local de Windows ejecuta `npm run sync -- auto` cada hora. El comando usa el calendario bursátil para decidir cuándo hay un cierre definitivo. En GitHub Actions, precios, SEC, noticias, traducciones, materias primas y perfiles tienen horarios propios. `npm run sync -- status` y `npm run sync -- news-report` muestran frescura y errores por fuente. GitHub puede desactivar la programación de repositorios públicos tras 60 días sin actividad.

```bash
powershell -ExecutionPolicy Bypass -File scripts/scheduler/register-windows-task.ps1
```

## Actualizar una instalación existente

Aplica las migraciones a la base del entorno correspondiente antes de publicar la aplicación. `supabase migration up --local` actualiza la base local conservando los datos. La composición de referencia queda fijada en la revisión del **8 de noviembre de 2026**. En bases existentes, la migración conserva los identificadores y registra las fechas de baja.

```bash
npx supabase migration up --local
npm run sync -- news-recluster --days 7 --dry-run
npm run sync -- news-recluster --days 7
npm run sync -- alpaca --index sp500
npm run sync -- commodities
npm run sync -- business-report
```

La reparación de noticias mantiene los artículos almacenados y conserva el enlace del evento anterior para el grupo que contiene su titular representativo. Cada evento se reemplaza en una transacción. Los artículos descartados por versiones antiguas solo pueden recuperarse si la fuente aún los publica.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run test` | Vitest (funciones puras, seed, servicios, componentes) |
| `npm run seed:fetch` | Descarga una nueva instantánea de las fuentes del seed (`-- --pinned` para las revisiones fijadas) |
| `npm run seed:build` | Valida y genera `supabase/seed.sql` |
| `npm run db:start` / `db:stop` / `db:reset` | Supabase local |
| `npm run db:types` | Regenera `src/data/supabase/database.types.ts` |
| `npm run sync -- pilot` (· `validate` · `idempotency` · `usage`) | Sincronización con EODHD (solo servidor/local) — ver [market data](docs/market-data.md) |

## Documentación

- [Arquitectura](docs/architecture.md)
- [Modelo de datos](docs/data-model.md) (incluye las tablas previstas para las Fases 2–6)
- [Seed del S&P 500](docs/seed.md)
- [Market data (proveedores, sync, ajustes)](docs/market-data.md)
- [Fundamentales SEC EDGAR / XBRL](docs/sec-fundamentals.md)
- [Perfiles de negocio](docs/business-intelligence.md)
- [Cobertura de materias primas](docs/commodities.md)
- [Design system](docs/design-system.md)
- [Decisiones (ADR)](docs/decisions/)

## Roadmap

1. Foundation + S&P 500 universe
2. **Market data** (proveedor, OHLCV, fundamentales, indicadores) ← actual: 2B.1 piloto
3. Market terminal (heatmap real, rankings, screener, gráficos, comparador)
4. News engine
5. AI intelligence (World Pulse, Impact Map, Ask MarketRadar)
6. Personal intelligence (watchlists, notas, alertas)
7. Global expansion (~1.000 empresas)
