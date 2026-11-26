# Auditoría de proveedores de materias primas

Verificada el 30 de septiembre de 2026. Restricción: 0 €/mes; proyecto personal. Selección cerrada antes de implementar el adaptador. Ninguna cuenta, suscripción o servicio de pago contratado.

## Decisión

EIA para WTI Cushing, Brent Europe y gas Henry Hub: evaluación spot física diaria, solo precio. Banco Mundial para oro, plata y cobre: benchmark de **media mensual**, nunca cotización spot diaria. Uranio y litio: **MISSING**, sin instrumento inventado ni ETF sustituto.

Las descargas XLS/XLSX oficiales son interfaces estructuradas publicadas por los propietarios, no scraping HTML. La API EIA requiere registrar una clave gratuita que este proyecto no tiene. Los archivos permiten operar inmediatamente sin registro, mientras se conserva un puerto para un futuro adaptador API. No se utiliza la API de demostración de un proveedor como fuente real.

## Matriz de candidatos

| Proveedor | Cobertura inicial | Instrumento | Frecuencia / profundidad publicada | OHLC / volumen | Límites y coste | Almacenamiento / redistribución / atribución | Decisión y limitaciones |
|---|---|---|---|---|---|---|---|
| EIA | WTI, Brent, Henry Hub | SPOT físico por ubicación | Diario; archivos desde 1986, 1987 y 1997 respectivamente | No / no | API gratuita con registro; descarga sin clave. No cuota de archivos publicada en las páginas examinadas. Uso previsto: 3 solicitudes secuenciales/run; timeout 45 s | Política de dominio público EIA permite usar/distribuir datasets, atribuyendo fuente y fecha; materiales de terceros pueden tener excepciones | USADO. Evaluación publicada con retraso, sin velas, ATR, volumen ni open interest; no futuros |
| Banco Mundial Pink Sheet | Oro, plata, cobre y energía | BENCHMARK: media mensual definida | Mensual; workbook desde 1960, hasta agosto 2026 en esta auditoría | No / no | 0 €, sin clave. Cuota de descarga no publicada; un XLSX compartido por los tres metales/run | Dataset identificado en catálogo bajo CC BY 4.0: almacenar/copiar/adaptar/distribuir con atribución y señalando cambios; no se extraen ni redistribuyen los feeds diarios subyacentes | USADO. No ofrece metal spot diario. Sin RSI14 diario ni rango intradía. No importar forecasts ni otras commodities del archivo |
| FRED | Series EIA energéticas; otras referencias por serie | SPOT EIA / BENCHMARK según metadata | API incremental y bulk; frecuencia y fechas dependen de serie | Series seleccionadas: no / no | API gratuita con clave. Límite preciso no verificado aquí; no inventar una cifra | Licencia de cada fuente original prevalece; no tratar todos los datasets de FRED como dominio público | Alternativa API; se prefiere EIA directamente y no duplicar la misma energía |
| Alpha Vantage | Documenta oro, plata, WTI, Brent, gas y cobre | Spot metales / referencias energéticas y mensuales | GOLD_SILVER_HISTORY diario/semanal/mensual; cobre mensual; profundidad dependiente de endpoint | Endpoints commodities: precio, no OHLC/volumen completos | Clave; soporte anuncia 25 solicitudes/día para la mayoría de datasets gratuitos. Elegibilidad concreta de metales y condiciones de persistencia no validadas con una clave propia | Servicio propietario; autorización de almacenamiento/redistribución de metales no establecida en esta auditoría. Requiere revisar términos específicos | NO usado. Disponibilidad de endpoint no implica licencia para persistir ni cobertura gratuita garantizada |
| LBMA / IBA | Oro, plata | BENCHMARK de subasta, no XAUUSD de broker | Oro AM/PM; plata diaria; histórico en portal | No / no | Licencia IBA; no se ha verificado un acceso automático a 0 € compatible con este caso | LBMA exige licencia para obtener, usar o redistribuir datos históricos de benchmark | NO usado para ingestión diaria; no eludir el portal |
| DBnomics | Agregador, cobertura depende del dataset original | Conserva tipo de fuente | API / histórico variable | Depende de fuente | Acceso público; límites numéricos no auditados | No elimina derechos del proveedor original | NO usado. Su sitio anuncia retirada de datasets LBMA el 25/03/2026; no asumir que antiguos endpoints siguen disponibles |
| Cameco / UxC / TradeTech | Uranio | Indicadores spot y largo plazo negociados privadamente | Cameco presenta medias de indicadores a fin de mes; no feed spot diario líquido | No / no | Página pública; condiciones de API, cuota y almacenamiento gratis no demostradas | Los indicadores originales proceden de UxC/TradeTech; exposición pública no es permiso de republicación | MISSING. Alternativa: acuerdo explícito para un benchmark mensual; una acción/trust sería PROXY y necesitaría metodología |
| CME / Fastmarkets | Hidróxido de litio CIF China/Japón/Corea | FUTURE específico sobre evaluación regional | Contratos con vencimiento; referencia media de evaluaciones semanales | Datos negociados potenciales según licencia, no adquiridos | No se ha identificado un feed gratuito de histórico con licencia de persistencia suficiente | Evaluación Fastmarkets propietaria; especificación de contrato no concede licencia del dataset | MISSING. No equivale a carbonato de litio ni a precio mundial único |
| Alpaca | API documentada de equities/opciones/cripto | Un ETF cotizado sería PROXY | No se ha encontrado cobertura nativa de estos commodities en documentación revisada | No aplicable al físico | Plan Basic de acciones ya usado en el proyecto; no se amplía | Licencia de acciones no convierte un ETF en materia prima | NO usado para precios commodities ni broker/trading |

## Fuentes primarias

- [EIA WTI](https://www.eia.gov/dnav/pet/hist/RWTCD.htm), [Brent](https://www.eia.gov/dnav/pet/hist/RBRTED.htm), [Henry Hub](https://www.eia.gov/dnav/ng/hist/rngwhhdD.htm).
- [EIA copyright/reuse](https://www.eia.gov/about/copyrights_reuse.php), [documentación API](https://www.eia.gov/opendata/documentation.php).
- [Página de publicación Pink Sheet y XLS mensual](https://www.worldbank.org/en/research/commodity-markets), [catálogo del dataset y licencia específica](https://datacatalog.worldbank.org/search/dataset/0038238/commodity-prices-history-and-projections), [licencias Banco Mundial](https://datacatalog.worldbank.org/public-licenses).
- [FRED API](https://fred.stlouisfed.org/docs/api/fred/), [términos](https://fred.stlouisfed.org/legal/).
- [Alpha Vantage endpoints](https://www.alphavantage.co/documentation/), [cuota gratuita publicada](https://www.alphavantage.co/support/).
- [LBMA precios y requisitos de licencia](https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices), [DBnomics anuncio de retirada](https://db.nomics.world/).
- [Cameco método de indicadores](https://www.cameco.com/invest/markets/uranium-price), [UxC benchmark y futuros](https://www.uxc.com/p/data/about-uranium-prices).
- [CME especificación del futuro de hidróxido de litio](https://www.cmegroup.com/markets/metals/battery-metals/lithium-hydroxide-cif-cjk-fastmarkets.contractSpecs.html).
- [Alpaca alcance de Market Data](https://docs.alpaca.markets/us/docs/about-market-data-api).

## Límites operativos y jurídicos

No se infiere permiso por el mero hecho de que una URL responda. La licencia seleccionada para los metales corresponde al dataset agregado del Banco Mundial, no a los precios diarios LBMA/LME que contribuyen a él. Si cambian las condiciones o desaparece la descarga, el job falla explícitamente y conserva la última serie trazada.

Los archivos completos se descargan por run, pero solo se reconcilian 90 días recientes tras la primera carga; almacenamiento acotado a seis años. Revisiones antiguas requieren recarga explícita. El URL del XLSX contiene una versión editorial: revisar cuando cambie; el parser valida hoja, símbolo y unidad y no busca automáticamente un sustituto.

Stripe Directory se intentó primero según la guía instalada de selección de proveedores: CLI sin plugin Directory y autenticación del perfil caducada. No se solicitó iniciar sesión ni se contrató nada; la selección se fundamentó en las fuentes primarias anteriores.
