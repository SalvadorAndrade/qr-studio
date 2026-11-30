# Sprint 005 — Quality Engineering Results

**Estado:** NEEDS REVIEW. Este documento conserva la corrida host macOS previa. La evidencia autoritativa de Containerized Quality Engineering y su estado final está en [resultados Docker](sprint-005-containerized-results.md). Los gates físicos/manuales permanecen separados y no hay aceptación de release.

La corrida posterior QR-005-11–15 está en [QA Harness Hardening](sprint-005-qa-harness-hardening.md). No sustituye estos resultados host: registró un fallo E2E WebKit y la evidencia de audit npm quedó stale al terminar la construcción fría de la imagen Docker. El reporte generado conserva ambos estados sin reutilizar resultados históricos.

## Regresión host posterior a la remediación visual

En el commit `e90c86f40b1013a0d09bfeeb3a9347bfb50fe6e5`, la batería host `npm run test:e2e` se volvió a ejecutar sobre el build de producción en macOS arm64: **100 passed, 2 skipped intencionalmente, 0 failed; 102 casos enumerados**. Los skips son capturas de revisión redundantes en Firefox y WebKit. La regresión dirigida de contraste también pasó. Esta ejecución host complementa, pero no sustituye, la corrida containerizada documentada arriba ni las pruebas físicas pendientes.

## Validación host macOS histórica (anterior al runner Docker)

- Repositorio: `SalvadorAndrade/qr-studio`.
- Rama: `sprint/005-quality-engineering`.
- Base autorizada y verificada: `main` / `5a927ae3e96654a3cce8e3090681a1fcf400909f`.
- Commit de implementación de esa corrida: `ec9fa9f265379c7ac255ecf60791be9618869824` (histórico; no representa la ampliación containerizada).
- Fecha de las verificaciones locales: 2026-11-29.
- Entorno host: macOS 15.7.9, arm64; Node.js 24.22.3; npm 11.19.1.
- Presupuesto adicional: USD 0. No se agregaron dependencias ni cambió `package-lock.json`.
- No se inició servidor LAN ni se usaron datos reales, dispositivos físicos, CI remoto, despliegue, merge o release.

Se completó automatización con el build de producción. Las capturas de [escritorio](sprint-005-production-desktop.png) y [móvil a 360 px](sprint-005-production-mobile.png) provienen de la aplicación servida por `vite preview`; contienen la URL sintética predeterminada.

## Implementación de calidad

- `buildPayload` limita trabajo previo al encoder a 7,089 unidades UTF-16 y bytes UTF-8; vuelve a limitar la salida serializada antes de QR. Rechaza con error asociado a un campo, no trunca ni cambia ECC. `qrcode` sigue siendo quien decide la capacidad efectiva por modo/ECC.
- La suite mide en `qrcode@1.5.4` las fronteras de versión 40 para modos numérico, alfanumérico y byte en L/M/Q/H, y comprueba el rechazo en capacidad + 1.
- Playwright usa `vite preview`, no el servidor de desarrollo, y ejecuta Chromium, Firefox y WebKit de forma serial para evitar picos artificiales de concurrencia en el runner.
- Los headers CSP y de seguridad se agregan solo al preview local de Vite. No se configuró infraestructura de producción. `style-src 'unsafe-inline'` se mantiene por los estilos inline generados por React; no se permite `unsafe-eval`.
- Se añadió un fixture WebP local de 48 × 40 px, producido con píxeles sintéticos, y recetas reproducibles de payloads. No contiene datos personales ni arte de terceros.

## Entornos de navegador

Pruebas ejecutadas el 2026-11-29 en el host macOS arm64. Los números son versiones del runtime de navegador suministrado por Playwright, no versiones de navegadores instalados en dispositivos físicos. Los proyectos Chromium y Firefox usan los perfiles Playwright Desktop Chrome/Firefox y anuncian user-agent Windows; el binario se ejecutó en macOS. WebKit 27.2 anunció user-agent Safari macOS. WebKit automatizado no es Safari iOS.

| Proyecto Playwright | Runtime | Worker | OffscreenCanvas | ImageBitmap | Descarga | Limitación |
|---|---:|---:|---:|---:|---:|---|
| Chromium | 159.0.8154.6 | PASS | PASS | PASS | PASS | UA emulado de Windows en host macOS. |
| Firefox | 159.0 | PASS | PASS | PASS | PASS | UA emulado de Windows en host macOS. |
| WebKit | 27.2 | PASS | PASS | PASS | PASS | Runtime WebKit de Playwright, no Safari iOS; la secuencia Tab de macOS depende de Full Keyboard Access. |

Las tres ejecuciones completaron en el build de producción los seis payloads del MVP, el flujo real de exportación SVG y PNG, la verificación independiente jsQR y las descargas reales capturadas por Playwright. E2E: **94 passed, 2 skipped intencionalmente, 0 failed, 96 enumerados; 3.7 min**. Las dos omisiones son la misma captura visual en Firefox y WebKit; la captura nueva se guarda una sola vez en Chromium.

## Comandos locales y resultados

| Comando | Resultado observado |
|---|---|
| `npm ci` (Node 24.22.3 / npm 11.19.1) | PASS; 253 paquetes instalados, 0 vulnerabilidades reportadas. npm mostró una advertencia de script opcional no aprobado para `fsevents@2.3.3`; no se autorizó ni ejecutó ese script. |
| `npm run lint` | PASS. |
| `npm run typecheck` | PASS. |
| `npm test` | PASS; 129 pruebas en 10 archivos. |
| `npm run build` | PASS; Vite 8.4.0. |
| `npm run test:e2e` | PASS; reconstruye el build y corre los tres motores en `vite preview`, 94/96 passed, 2 skipped deliberadamente. |
| `npm audit --offline` | PASS; 0 vulnerabilidades en los datos locales disponibles. No es una consulta actualizada al registro. |
| git diff --check origin/main...HEAD | PASS; salida limpia tras versionar la evidencia en a440ea8d39446b9e972a6a2f8d731c608bffe329. Se repetirá después de versionar esta actualización y antes de publicar el HEAD final. |

### Presupuesto del bundle

Build real en macOS arm64 con Node 24.22.3, Vite 8.4.0:

| Artefacto | Tamaño raw | gzip | Gate |
|---|---:|---:|---|
| JS inicial | 469.72 kB | 150.75 kB | PASS; límite 154.85 kB, margen 4.10 kB. |
| Worker/decoder diferidos (`export.worker`) | 135,633 B | 48,636 B | PASS; gzip nivel 9, debajo del objetivo combinado 75 kB. |
| CSS | 53.71 kB | 11.09 kB | Informativo. |

El gzip del worker se midió directamente sobre el artefacto generado con `gzip.compress(level=9, mtime=0)`. El presupuesto inicial usa el tamaño gzip que reporta Vite.

### Capacidades de `qrcode@1.5.4`

Fronteras observadas por encoder para versión 40. Las cifras son unidades del modo (numérico/alfa) o bytes de entrada en modo byte; no son equivalentes a una capacidad Unicode universal.

| ECC | Numérico | Alfanumérico | Byte |
|---|---:|---:|---:|
| L | 7,089 | 4,296 | 2,953 |
| M | 5,596 | 3,391 | 2,331 |
| Q | 3,993 | 2,420 | 1,663 |
| H | 3,057 | 1,852 | 1,273 |

Los tests verifican que cada frontera produce versión 40 y capacidad + 1 falla. La guarda de entrada de 7,089 es un techo preventivo máximo, no una garantía de que un payload arbitrario quepa con el ECC escogido. Texto en byte mode se acota también por bytes UTF-8. Los fixtures registran: 3,200 dígitos L = versión 26 y 3,200 bytes UTF-8; patrón denso de 1,620 bytes Q = versión 40.

### Exportaciones y tiempos observados

E2E guardó los archivos efectivamente descargados, comprobó dimensiones/píxeles/transparencia, geometría de quiet zone y contenido decodificado con jsQR. Cada motor descargó PNG de 512, 1024, 2048 y 4096 px, el SVG canónico y el caso con logo; también se probaron seis formas de payload, un gradiente, errores recuperables y edición/cancelación durante una validación. No se aplicó downsampling.

| Browser | px | Wall ms | Preparación ms | Worker ms | Render ms | Verify ms | Buffer RGBA | PNG descargado |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chromium | 512 | 129 | 15.3 | 22.3 | 2.7 | 19.5 | 1 MiB | 11,810 B |
| Chromium | 1024 | 315 | 15.8 | 50 | 6.8 | 43 | 4 MiB | 30,192 B |
| Chromium | 2048 | 437 | 17.1 | 151.2 | 22.6 | 128.5 | 16 MiB | 94,420 B |
| Chromium | 4096 | 815 | 23.9 | 578 | 81.4 | 496.3 | 64 MiB | 339,517 B |
| Firefox | 512 | 144 | 4 | 19 | 2 | 17 | 1 MiB | 11,761 B |
| Firefox | 1024 | 348 | 6 | 46 | 4 | 42 | 4 MiB | 25,740 B |
| Firefox | 2048 | 447 | 8 | 162 | 15 | 146 | 16 MiB | 63,052 B |
| Firefox | 4096 | 909 | 13 | 608 | 60 | 548 | 64 MiB | 196,675 B |
| WebKit | 512 | 139 | 3 | 36 | 5 | 31 | 1 MiB | 11,850 B |
| WebKit | 1024 | 325 | 3 | 67 | 13 | 54 | 4 MiB | 27,296 B |
| WebKit | 2048 | 542 | 4 | 207 | 44 | 163 | 16 MiB | 85,754 B |
| WebKit | 4096 | 860 | 3 | 760 | 198 | 562 | 64 MiB | 312,564 B |

Las duraciones son observaciones de una corrida local automatizada, no SLA ni mediciones de hardware representativo. **64 MiB es el buffer de píxeles RGBA, no el pico combinado de navegador/renderer/worker/GPU/RSS**. No se midió memoria física.

En una muestra UI de 51 bytes UTF-8, el update de payload p50/p95 fue Chromium 15.2/29.8 ms, Firefox 23/28 ms, WebKit 27/58 ms. Para el fixture denso de 798 bytes el update fue 33.4/48/50 ms respectivamente; apariencia p50 59.7/91/76 ms. Son muestras de una ejecución con Playwright, no objetivos de rendimiento.

## Seguridad, privacidad y dependencias

- No se observó ninguna solicitud a un origen externo en los flujos E2E, y `localStorage`/`sessionStorage` permanecieron vacíos. Esta verificación cubre las páginas y acciones ejercitadas; no sustituye una revisión de red en hardware.
- Los tests existentes y la suite nueva cubren validación de URL/payload, caracteres reservados y Unicode, archivos raster PNG/JPEG/WebP, archivo grande/rechazado, normalización local, escapes, logo, Blob URLs, condiciones de exportación obsoleta, gate fail-closed y errores de worker. No se enviaron archivos ni payloads a servicios externos.
- Los headers probados en `vite preview`: CSP `default-src 'self'`, workers `self/blob`, imágenes `self/data/blob`, `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `nosniff`, `X-Frame-Options: DENY`, referrer y permissions policies. No se cambió hosting ni configuración de producción.
- `npm audit --offline`: cero vulnerabilidades en el cache local. La licencia se revisó desde metadatos locales del árbol instalado: 259 entradas conocidas, MIT 199, Apache-2.0 21, ISC 15, BSD-2-Clause 8, BSD-3-Clause 3, MPL-2.0 4, BlueOak-1.0.0 4, MIT-0 2, 0BSD 2, CC0-1.0 1; cero sin identificar. Es inventario de metadatos, no dictamen legal.
- Dependencias runtime directas sin cambio: `qrcode@1.5.4` (MIT), `jsqr@1.4.0` (Apache-2.0), `react@19.3.1` y `react-dom@19.3.1` (MIT), `motion@14.14.0` (MIT), `lucide-react@1.83.0` (ISC). `package-lock.json` no cambió.

### Limitaciones y observaciones

- `qrcode@1.5.4` escribe texto UTF-8 pero no emite ECI. jsQR decodificó exactamente las muestras automatizadas; eso no demuestra interpretación UTF-8 en lectores/cámaras físicos.
- La primera corrida registró una no decodificación del preview WebP rasterizado. La posterior auditoría QR-005-01 esperó el estado de imagen decodificada y comparó la captura visible, rasterizaciones SVG controladas y PNG descargado; la observación inicial no se reprodujo. Véase el detalle por motor en [resultados containerizados](sprint-005-containerized-results.md#qr-005-01-a-qr-005-10). Esto es decodificación automatizada, no evidencia de cámaras físicas.
- WebKit/macOS no incluye consistentemente todos los enlaces en el anillo de Tab si Full Keyboard Access está desactivado. Las pruebas verifican foco y activación de controles; Safari físico y preferencias de accesibilidad permanecen pendientes.
- El test de “zoom 200%” automatizado usa un viewport de 720 CSS px como proxy para una ventana de 1440 px. No mide el zoom real del navegador ni la lectura con VoiceOver/NVDA/TalkBack.
- El número de iteraciones físicas (10 exportaciones 4096, 5 cancelaciones/reintentos y 5 cambios en vuelo) no se ejecutó en dispositivos; no hay medición de memoria total ni estabilidad física.
- La evidencia de build y runtime se observó localmente en el commit de implementación indicado; no se inició CI remoto.

## Siguientes acciones del Product Owner

1. Aportar o coordinar un iPhone y un Android físico modesto, con modelo, SO, navegador, lector y versiones completas; confirmar una red privada para una sesión LAN coordinada.
2. Seguir [el protocolo físico](../testing/sprint-005-physical-protocol.md) con los fixtures versionados y devolver la plantilla completada, incluyendo detección, texto exacto observable, semántica, ECI, tamaños, tiempos y fallos.
3. Medir baseline/pico/recuperación con las herramientas disponibles. Si el pico total combinado no es observable, documentar exactamente el alcance medido y emitir una decisión explícita antes del release.
4. Registrar las 10 exportaciones de 4096 px, 5 cancelaciones/reintentos y 5 cambios en vuelo por dispositivo; añadir la revisión manual de zoom y lector de pantalla en los entornos objetivo.
5. Revisar la matriz de gates y decidir aceptación del PR. No hay waivers ni aceptación de release en esta entrega.

## Evidencia versionada

- [Matriz de gates](sprint-005-release-gates.md)
- [Protocolo físico](../testing/sprint-005-physical-protocol.md)
- [Plantilla de resultados físicos](../testing/sprint-005-physical-results-template.md)
- [Checklist del release candidate](../operations/release-candidate-checklist-s005.md)
- [Fixtures físicos sintéticos](../../tests/fixtures/sprint-005-physical-fixtures.json)
