# Cobertura real de commodities

Snapshot local: 2026-09-30T20:56:13Z. Fuente: commodities-report, leído desde Supabase tras la sincronización real.

Ocho activos configurados: 3 REAL diarios, 3 PARTIAL mensuales, 2 MISSING. No FAIL. WARNING significa limitación de la fuente (sin OHLC), no dato ficticio.

## Instrumentos, unidades y licencia

| Commodity | Instrumento | Tipo | Proveedor | Símbolo | Divisa | Unidad | Frecuencia | Licencia | Estado | QA |
|---|---|---|---|---|---|---|---|---|---|---|
| gold | World Bank Pink Sheet · Gold · monthly average | BENCHMARK | world-bank | Gold | USD | troy_ounce | monthly | CC_BY_4_WORLD_BANK | PARTIAL | WARNING |
| silver | World Bank Pink Sheet · Silver · monthly average | BENCHMARK | world-bank | Silver | USD | troy_ounce | monthly | CC_BY_4_WORLD_BANK | PARTIAL | WARNING |
| wti | WTI Cushing spot | SPOT | eia | RWTC | USD | barrel | daily | PUBLIC_DOMAIN_EIA | REAL | WARNING |
| brent | Brent Europe spot | SPOT | eia | RBRTE | USD | barrel | daily | PUBLIC_DOMAIN_EIA | REAL | WARNING |
| natural-gas | Henry Hub spot | SPOT | eia | RNGWHHD | USD | MMBtu | daily | PUBLIC_DOMAIN_EIA | REAL | WARNING |
| copper | World Bank Pink Sheet · Copper · monthly average | BENCHMARK | world-bank | Copper | USD | metric_tonne | monthly | CC_BY_4_WORLD_BANK | PARTIAL | WARNING |
| uranium | — | — | — | — | — | — | — | — | MISSING | MISSING |
| lithium | — | — | — | — | — | — | — | — | MISSING | MISSING |

## Histórico, retornos e indicadores

Retornos en porcentaje; RSI sin unidad; ATR y extremos en la unidad del instrumento. — = null, no cero. Los extremos 52W son máximos/mínimos de evaluaciones diarias, no extremos intradía.

| Commodity | Desde | Última sesión | Observaciones | OHLC | Volumen | 1D | 1M | 1Y | RSI14 | ATR14 | Máximo 52W | Mínimo 52W |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| gold | 2020-09-30 | 2026-08-31 | 72 | False | False | — | 8,30% | 30,97% | — | — | — | — |
| silver | 2020-09-30 | 2026-08-31 | 72 | False | False | — | 11,22% | 71,20% | — | — | — | — |
| wti | 2020-09-30 | 2026-09-29 | 1498 | False | False | -3,23% | 13,70% | 49,62% | 51,98 | — | 114,58 | 55,44 |
| brent | 2020-09-30 | 2026-09-29 | 1517 | False | False | -5,01% | 26,97% | 65,16% | 53,22 | — | 138,21 | 59,93 |
| natural-gas | 2020-09-30 | 2026-09-29 | 1498 | False | False | 1,60% | 12,77% | 8,53% | 61,34 | — | 30,72 | 2,54 |
| copper | 2020-09-30 | 2026-08-31 | 72 | False | False | — | 5,78% | 48,15% | — | — | — | — |
| uranium | — | — | — | False | False | — | — | — | — | — | — | — |
| lithium | — | — | — | False | False | — | — | — | — | — | — | — |

4.729 observaciones reales, retención de seis años. Los metales son medias mensuales de Pink Sheet; se etiquetan con el último día del mes y nunca se interpolan a días.

RSI/SMA/EMA/MACD/volatilidad se calculan solo con suficiente historial diario; ATR necesita OHLC real y queda null para todas las fuentes elegidas. 1D/1W y métricas diarias son null para metales.

Segundo sync: 199 observaciones leídas, 0 observaciones escritas, 6 instrumentos correctos, 2 MISSING, 0 fallos. No usa DEMO ni ETF proxy.

[JSON reproducible](commodities-coverage.json) · [Auditoría](commodities-provider-audit.md) · [Métodos y limitaciones](../commodities.md)

Regenerar: `npm run sync -- commodities-report --write`. La cobertura cambia con los datos; este documento es el snapshot de la fase.
