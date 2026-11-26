# ADR-0011 — Commodity, instrumento y serie publicada

Estado: implementado localmente, 30/09/2026.

MarketRadar ya dispone de ontología commodity, grafo macro/sectorial, News Engine, repositorios y cálculos puros. Se reutilizan: no se crea un segundo News Engine, motor técnico o shell visual.

La materia prima tiene slug, símbolo canónico, familia y nodos conceptuales. El instrumento define proveedor, símbolo de fuente, tipo, divisa, unidad, ubicación, frecuencia, exchange/contract unit y metodología de rollover. La serie contiene observaciones nullable y procedencia por dataset. Un ETF siempre sería PROXY, nunca SPOT. Uranio/litio pueden existir como conceptos sin instrumento.

Se crean tres tablas, con series compactas en tuples JSONB, siguiendo la estrategia de `price_series` existente. No se reutiliza `price_series` directamente: su clave y semántica de security, splits y dividendos no corresponden a una evaluación física de commodity. Tampoco se crea una tabla de métricas diaria: los ocho activos se calculan en servidor con funciones existentes, evitando duplicación y crecimiento.

EIA entrega spot físico diario sin OHLC. Pink Sheet entrega medias mensuales de metales. La frecuencia es parte del contrato: retornos 1D/1W y técnicos diarios quedan null en mensual, sin forward-fill ni interpolación. El gráfico existente se amplía para una serie de líneas, manteniendo sus velas para datos OHLC reales.

Los adaptadores implementan puertos independientes del repositorio. El repositorio no conoce HTTP ni SheetJS. El CLI existente registra `sync_runs`; la clave natural por instrumento y los merges por fecha hacen el job idempotente/reanudable. Un activo fallido no bloquea los siguientes.

El universo inicial limita la UI a ocho commodities. La ontología anterior puede contener otros conceptos para noticias; no se amplía el universo de precios ni se incorpora agricultura en esta fase. WTI/Brent tienen nodos específicos, y comparten el contexto de crudo: una relación general con petróleo no prueba una exposición específica a un benchmark.

Las relaciones sectoriales mantienen la etiqueta INFERIDO/RELACIÓN SECTORIAL; solo aristas directas respaldadas por filing/lista oficial pueden presentarse como exposición documentada de empresa. No se utilizan correlaciones de precios para construir exposiciones.
