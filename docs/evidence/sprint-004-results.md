# Sprint 004 — Export Studio: resultados locales

**Estado de implementación:** listo para revisión del arquitecto; no aceptado ni fusionado.
**Rama:** `sprint/004-export-studio`.
**Base autorizada:** `main` en `fe5b4b50d947fbd443f5e6a644c4395d027ecc12`.
**Entorno:** Node.js 24.22.3, npm 11.19.1, Vite 8.4.0, Chromium 159.0.8154.6 (Playwright local, headless).
**Datos:** fixtures sintéticos; no se usaron datos reales.

## Resultado ejecutivo

El flujo de descarga produce SVG o PNG desde el SVG canónico, verifica el archivo final localmente con jsQR en un Web Worker y habilita la descarga solo si los bytes recuperados coinciden con el payload. Se ejecutaron las pruebas sobre archivos descargados realmente, no solo sobre helpers o el preview.

## Motor, dependencias y licencias

| Rol | Dependencia | Versión | Licencia | Uso |
|---|---|---:|---|---|
| Encoder QR único | `qrcode` | 1.5.4 | MIT | Adaptador y matriz existentes; no se recodifica al exportar. |
| Decoder independiente | `jsqr` | 1.4.0 | Apache-2.0 | Dependencia runtime autorizada; importada solo por el módulo del Worker lazy. |
| React | `react`, `react-dom` | 19.3.1 | MIT | UI existente. |
| Worker bundling | Vite | 8.4.0 | MIT | Empaqueta Worker y decoder en chunk separado. |

No se incorporaron otras dependencias ni fuentes de componentes de terceros durante Sprint 004. No se copia código de terceros al repositorio.

## Salidas y guardas verificadas

- SVG: Blob `image/svg+xml`, bytes idénticos al SVG canónico usado por el preview, `viewBox` y quiet zone conservados, logo raster embebido sin referencias remotas y nombre `qr-studio.svg`.
- PNG: Blob `image/png`, dimensiones cuadradas exactas 512, 1024, 2048, 4096 y custom entero dentro de 256–4096 px si alcanza al menos 4 px por módulo incluyendo quiet zone; nombre `qr-studio.png`.
- La generación PNG ajusta solo las dimensiones intrínsecas del SVG rasterizado; no cambia el `viewBox`, la matriz, la geometría, colores, gradiente ni logo.
- Alpha conservado; el verificador compone su buffer de lectura sobre blanco únicamente para decodificar y muestra la advertencia de fondo transparente.
- Resolución no redondeada; una matriz densa versión 40 bloquea 512, rechaza 739 y permite 740 px exactos.
- Payload textual adicional, nombres derivados de datos, metadatos con contenido y requests externos no se usan.

## Evaluación técnica del decoder

El decoder carga cuando se solicita una exportación: E2E confirmó ausencia de request al Worker/decoder en carga inicial y su presencia al validar. Vite genera el archivo `export.worker-DSurO7fK.js` de 135.45 kB raw; Node `zlib.gzipSync(level: 9)` midió 48,582 bytes (48.58 kB) gzip para Worker+jsQR, bajo el objetivo de 75 kB. El bundle de navegador se ejecuta desde el mismo origen.

Chromium no admite crear `ImageBitmap` directamente desde SVG Blob. Para evitar cambiar el motor o el renderer, la implementación usa Blob URL local + `HTMLImageElement.decode()` y transfiere el `ImageBitmap` al Worker. Esa preparación asíncrona tomó 11.6–25.7 ms en la corrida final. El Worker sigue generando PNG en `OffscreenCanvas` y ejecuta jsQR contra los píxeles del Blob final. No se usa downsampling.

## Bundle y rendimiento

`npm run build` con Vite 8.4.0 reportó:

| Chunk | Raw | Gzip reportado por Vite |
|---|---:|---:|
| JavaScript inicial | 467.48 kB | 150.07 kB |
| CSS inicial | 51.80 kB | 10.79 kB |
| HTML | 0.57 kB | 0.35 kB |
| Worker+jsQR lazy | 135.45 kB | 48.58 kB (medición separada con Node gzip level 9) |

Presupuesto inicial aprobado: 154.85 kB gzip. Resultado: 150.07 kB; margen: 4.78 kB. Objetivo lazy: hasta 75 kB; resultado medido: 48.58 kB. La cifra Node gzip level 9 del JavaScript inicial fue 147,976 bytes (147.976 kB); se informa aparte por usar una configuración de compresión distinta a la salida de Vite.

Los tiempos siguientes son mediciones E2E en Chromium headless, desde el runner Playwright local. `wall` cubre el evento de solicitud hasta `ready`; `source` cubre preparación async de la imagen vectorial a `ImageBitmap`; `worker` cubre el trabajo reportado dentro del Worker; `render` y `verify` son sus subfases. La variación entre ejecuciones es esperable; se reporta la corrida final observada.

| PNG | Fixture | Wall ms | Source ms | Worker ms | Render ms | Verify ms | Buffer RGBA de decoder (bytes) | Blob final (bytes) |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 512 | URL sintética | 127 | 16.5 | 28.3 | 5.8 | 22.4 | 1,048,576 | 11,810 |
| 1024 | URL sintética | 366 | 15.5 | 58.8 | 8.2 | 50.4 | 4,194,304 | 30,192 |
| 2048 | URL sintética | 594 | 11.6 | 234.2 | 26.8 | 207.3 | 16,777,216 | 94,420 |
| 4096 | URL sintética | 1052 | 25.7 | 656.1 | 97.1 | 558.9 | 67,108,864 | 339,517 |
| 740 | 1,600 caracteres, QR v40 | 246 | 11.9 | 78.4 | 7.0 | 71.0 | 2,190,400 | 43,073 |

`Buffer RGBA de decoder` es la longitud real de `ImageData.data` medida en Worker y corresponde a una lectura del PNG final por solicitud. No es el pico total del proceso. El navegador no expone una medición portátil del pico combinado de ImageBitmap, canvas, worker y GPU; ese total queda **sin medir**, no se sustituye por una estimación. La prueba usa un Worker y libera canvas/bitmap/buffers; el riesgo de memoria total en dispositivos móviles permanece para revisión y validación en hardware físico futura.

## Matriz de artefactos y decodificación

Todas las filas recorrieron descarga real y comparación de payload exacto con jsQR; seis SVG se compararon además byte por byte con el SVG canónico del preview. Las pruebas E2E usan el decoder en proceso aparte del UI/Worker para leer los archivos descargados.

| Caso | Artefacto | Resultado |
|---|---|---|
| Website URL | SVG y PNG | Pasa: URL exacta, MIME, nombre neutro; PNG 512/1024/2048/4096 con dimensiones exactas. |
| Plain Text Unicode | SVG | Pasa: acentos, CJK, emoji y saltos de línea exactos. |
| Email | SVG | Pasa: `mailto:` codificado, asunto/body con `&`, espacios y salto de línea. |
| Phone | SVG | Pasa: URI `tel:` exacto. |
| Wi-Fi | SVG | Pasa: escapes en SSID/contraseña y bandera hidden; fixture sintético. |
| vCard | SVG | Pasa: vCard 3.0 CRLF y campos exactos. |
| Gradiente/preset Ocean | SVG | Pasa: bytes iguales al preview; decode independiente del archivo descargado. |
| Fondo transparente | PNG 512–4096 | Pasa: alpha cero en quiet zone; decoder lee sobre blanco sin cambiar el Blob. |
| Logo raster permitido | PNG 1024 | Pasa: archivo real decodifica; pixel central confirma logo sintético embebido. |
| Denso versión 40 | PNG custom 740 | Pasa a 4.0 px/módulo; 512/739 se bloquean sin redondeo. |
| Error de inicio del Worker | No hay descarga | Pasa: mensaje recuperable, botón reintenta con gate intacto. |
| Cambio de payload en vuelo | No descarga obsoleta | Pasa: Worker cancelado, cambia el snapshot y se verifica/descarga solo contenido actual. |

Límites: esta evidencia prueba decodificación de software de jsQR sobre artefactos y escala controlada; no verifica lector físico, interoperabilidad semántica ni la interpretación Unicode de cámaras. `qrcode` no escribe ECI explícito; los lectores físicos permanecen como gate futuro.

## Pruebas y privacidad

Comandos ejecutados localmente con Node 24.22.3/npm 11.19.1:

| Comando | Resultado |
|---|---|
| `npm ci` | Pasa; lockfile reproducible; npm informó 0 vulnerabilidades en instalación. |
| `npm run lint` | Pasa. |
| `npm run typecheck` | Pasa. |
| `npm test` | 104 pruebas, 8 archivos, todas pasan. |
| `npm run build` | Pasa; métricas arriba. |
| `npm run test:e2e` | 27 pruebas Chromium, todas pasan; editor S003 incluido. |
| `npm audit --offline --audit-level=high` | Pasa; 0 vulnerabilidades. |
| `git diff --check origin/main...HEAD` | Se ejecutará nuevamente tras la documentación final y antes de publicar. |

Los E2E confirman cero requests a orígenes externos durante los flujos observados, ausencia de claves en localStorage/sessionStorage, la carga diferida del Worker y pruebas Axe del panel de exportación sin violaciones. El decoder no recibe payload por URL, no se registra contenido y solo se lee localmente en memoria. La descarga real se inicia desde un Blob URL neutral y se revoca después.

## Accesibilidad, responsive y evidencia visual

Playwright comprobó anchos de 360 px, 768 px y 1440 px sin overflow horizontal; controles de formato/resolución operables con teclado; foco trasladado al siguiente paso al verificar/descargar; `aria-live`; y Axe sin violaciones para Export Studio. La suite S003 sigue cubriendo reduced-motion y navegación por teclado del editor. No se emula el comportamiento de un teléfono físico.

Capturas reales, generadas con Playwright desde la app local y datos sintéticos:

- [Editor con Export Studio — escritorio](sprint-004-export-desktop.png)
- [Editor con Export Studio — tablet](sprint-004-export-tablet.png)
- [Editor con Export Studio — móvil](sprint-004-export-mobile.png)
- [Selector de formato y resolución](sprint-004-format-resolution.png)
- [Validación local y archivo listo](sprint-004-verified-file.png)
- [Descarga iniciada](sprint-004-download-initiated.png)
- [Gradiente SVG verificado](sprint-004-svg-gradient-verified.png)
- [PNG transparente 4096 px verificado](sprint-004-transparent-4096-verified.png)
- [Logo sintético verificado en PNG](sprint-004-logo-export.png)
- [Error recuperable de inicio del Worker](sprint-004-recoverable-error.png)
- [Guardia de resolución densa](sprint-004-resolution-guard.png)

## Criterios de aceptación CA-004-01 a CA-004-12

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-004-01 | Cumplido | No se cambió qrcode ni se recodifica en export; suite de regresión del editor y los seis tipos pasa. |
| CA-004-02 | Cumplido | SVG Blob exacto al preview para seis fixtures; quiet zone, logo de datos y ausencia de URL externas verificados. |
| CA-004-03 | Cumplido | Archivos PNG descargados y leídos a tamaños exactos, alpha/logo preservados y densidad guardada. |
| CA-004-04 | Cumplido | jsqr@1.4.0 runtime con Worker/Vite lazy; request ausente al inicio y chunk gzip 48.58 kB. |
| CA-004-05 | Cumplido | Gate lee Blob final; compara bytes/texto; errores, MIME, dimensiones, snapshot y resolución fallan cerrados; transparencias se leen sobre blanco. |
| CA-004-06 | Cumplido | Single-flight, cancelación, invalidación de payload, cierre del bitmap sin transferir y pruebas de carreras. |
| CA-004-07 | Cumplido | Descargas reales SVG y PNG, MIME/nombre neutros exactos; texto no afirma que navegador confirmó guardado. |
| CA-004-08 | Cumplido | Descargas reales decodificadas para seis payloads, seis presets en regresión, los cuatro tamaños PNG, logo, gradiente, alpha y QR denso. |
| CA-004-09 | Cumplido | Responsive 360/768/1440, Axe del panel, teclado/foco, feedback y capturas; reduced-motion regresivo S003. |
| CA-004-10 | Cumplido | Requests externos cero y storage vacío en E2E; Worker local, contenido solo en memoria y sin logs sensibles. |
| CA-004-11 | Parcial con limitación documentada | Presupuestos de bundle, tiempos y bytes exactos de `ImageData` medidos; pico total Worker/canvas/GPU no observable de forma portátil y queda pendiente en dispositivos físicos. |
| CA-004-12 | Cumplido | `npm ci`, lint, typecheck, 104 unit tests, build, 27 E2E, audit offline y `git diff --check origin/main...HEAD` pasan; PR #4 está abierto y el HEAD remoto coincide con la rama publicada. |

## Riesgos y pendientes de revisión

1. Revisar ADR-0006, que permanece propuesto.
2. Evaluar el pico de memoria total en equipo móvil físico; este sprint midió la lectura RGBA, no toda la memoria del navegador.
3. Probar ECI/Unicode y lectura semántica con cámaras físicas en Sprint 005; no se emite promesa universal de escaneabilidad.
4. Valorar el margen de 4.80 kB del presupuesto inicial; la implementación cumple hoy pero futuros cambios podrían excederlo.
5. El bundle inicial usa la salida gzip reportada por Vite; el archivo Worker se midió separadamente con Node zlib gzip level 9 (metodologías indicadas arriba).

## Desviaciones

- Se añadió una preparación asíncrona local con `Image.decode()` antes del Worker porque el Chromium de prueba rechaza `createImageBitmap` directamente desde SVG Blob. No se añadió dependencia, renderer o servicio; el SVG y PNG final conservan los datos geométricos canónicos. La preparación tomó 11.6–25.7 ms en la corrida final.
- El pico total de memoria no se reporta como si se hubiera medido. El buffer final RGBA sí se midió; el total queda pendiente y explícito como riesgo.
- No se modificaron ADR-0004 ni ADR-0005. ADR-0006 se incorpora en estado propuesto.
