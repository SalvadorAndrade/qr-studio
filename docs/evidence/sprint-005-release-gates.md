# Sprint 005 — Release gate matrix

Fecha de evidencia automatizada: 2026-11-30. Rama `sprint/005-quality-engineering`. No hay excepciones ni waivers aprobados. La matriz no autoriza un release.

## Corrida vigente — autorización final PO, 2026-11-30

Run ID `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5`; commit `813610c87f53dc0219ada813de503c7260e5f7d0`; 15:41:22–16:04:46 UTC (23 min 24 s); Docker Compose exit 1. Resultado generado: **0 PASS / 6 FAIL / 6 BLOCKED / 0 WAIVER APPROVED**. E2E 97 passed, 2 skips autorizados, 0 failed. Estrés Chromium y Firefox PASS; WebKit FAIL por `dense-fixture-resolution-guard` (fixture 1,600 B, comprobación 2048 px `Error`) y timeout total de prueba de 180 s. Audit online PASS (295 paquetes, 0 vulnerabilidades); presupuestos PASS (150.75 kB Vite inicial, 48,574 B diferido gzip nivel 9). Gates físicos/manuales permanecen BLOCKED. Véase [reporte de la corrida y hashes](sprint-005-feature-freeze-results-2026-11-30.md#validación-final-autorizada--2026-11-30).

| Criterio | Estado vigente | Nota |
|---|---|---|
| CA-005-01 | FAIL | Contrato Docker global falla por estrés WebKit. |
| CA-005-02 | BLOCKED | Evidencia de navegadores físicos pendiente. |
| CA-005-03 | BLOCKED | Escaneo físico de payloads pendiente. |
| CA-005-04 | BLOCKED | Unicode/ECI requiere evaluación física y decisión PO. |
| CA-005-05 | FAIL | El gate global registra evidencia de automatización fallida/incompleta. |
| CA-005-06 | BLOCKED | Medición de memoria física pendiente. |
| CA-005-07 | BLOCKED | Estrés físico pendiente. |
| CA-005-08 | FAIL | Estrés de WebKit no completa el fixture denso de 2048 px. |
| CA-005-09 | FAIL | Audit pasa, pero el criterio automatizado hereda el fallo global del runner. |
| CA-005-10 | BLOCKED | Zoom real/lector de pantalla manual pendientes. |
| CA-005-11 | FAIL | La corrida completa terminó exit 1. |
| CA-005-12 | FAIL | Reporte/matriz generados con fallos; revisión/aceptación PO pendiente. |

Los estados físicos permanecen `BLOCKED`; no hay waivers. No se repitió la ejecución ni se alteraron las evidencias.

## Última corrida automatizada — Feature Freeze

Run ID `qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9`, commit `dcf56ff954ee2c3d03a29e7b601fce52fadb472d`, Docker arm64, 2026-11-30 UTC. La auditoría online dentro de ventana, E2E 97/2/0, estrés, bundles y evidencia individual pasaron; el contrato global FAIL por `EEXIST` al reabrir con `wx` las rutas de log de inspección de imágenes. Las correcciones de rutas y del timeout WebKit fueron validadas luego con pruebas dirigidas, pero no con segunda corrida completa. Estados de aceptación de esta corrida:

| Criterio | Estado última corrida | Nota |
|---|---|---|
| CA-005-01 | FAIL | Corrida global FAIL por inspección de imagen; E2E actual 97 passed/2 skips/0 failed. |
| CA-005-02 | BLOCKED | Inventario de dispositivos y navegadores físicos pendiente del Product Owner. |
| CA-005-03 | BLOCKED | Escaneo físico de los seis payloads pendiente. |
| CA-005-04 | BLOCKED | Unicode/ECI requiere validación física y decisión del Product Owner. |
| CA-005-05 | FAIL | La evidencia de la corrida global quedó marcada incompleta pese a que la prueba E2E de guardas pasó. |
| CA-005-06 | BLOCKED | Medición de memoria física iOS/Android pendiente. |
| CA-005-07 | BLOCKED | Estrés en dispositivos físicos pendiente. |
| CA-005-08 | FAIL | El estrés pasó en los tres motores; identidad Docker post QA no pudo verificarse por colisión de ruta de log. |
| CA-005-09 | FAIL | Audit online fresco y 0 hallazgos, pero el contrato de imágenes hizo fallar la aceptación automatizada global. |
| CA-005-10 | BLOCKED | Zoom real y lector de pantalla manual pendientes. |
| CA-005-11 | FAIL | La corrida Docker no finalizó con contrato completo; hashes del dist y archivos de evidencia sí coincidieron. |
| CA-005-12 | FAIL | La matriz derivada de la corrida quedó incompleta y propagó exit 1 correctamente. |

Resumen generado: 0 PASS, 6 FAIL, 6 BLOCKED, 0 waivers. Este snapshot refleja el reporte real antes de la corrección de rutas; la corrección se documenta en [resultados Feature Freeze](sprint-005-feature-freeze-results-2026-11-30.md) y requiere corrida completa futura para reevaluar. Los seis gates físicos se mantienen BLOCKED.

## Snapshot anterior de gates — commit e90c86f

| Criterio | Estado | Responsable | Entorno / fecha | Evidencia / commit | Límites observados | Pendiente |
|---|---|---|---|---|---|---|
| CA-005-01 — Seis payloads, editor, SVG/PNG, gate fail closed y privacidad en producción | PASS | Implementador | Docker Compose Linux arm64; Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2; 2026-11-29 | [E2E y matriz Docker](sprint-005-containerized-results.md#pruebas-automatizadas-y-presupuesto), `e90c86f` | Automatización y jsQR no son lectura de cámara física. | Ninguno automatizable. |
| CA-005-02 — Motores automatizados y navegadores físicos declarados | BLOCKED | Implementador / Product Owner | Docker Linux; 2026-11-29 | [Versiones y APIs](sprint-005-containerized-results.md#entorno-y-ejecución-docker), `e90c86f` | No hay inventario de Safari iOS ni Chrome Android físicos. WebKit automatizado no equivale a Safari iOS. | PO registra dispositivos, SO, lectores, versiones, APIs y descargas. |
| CA-005-03 — Matriz física iOS/Android de seis payloads | BLOCKED | Product Owner | No ejecutado; 2026-11-29 | [Protocolo físico](../testing/sprint-005-physical-protocol.md), fixtures versionados, `e90c86f` | No inferir escaneo físico desde jsQR. | PO registra detección, texto observable y semántica por lector/dispositivo. |
| CA-005-04 — Unicode/ECI evaluado físicamente y decisión explícita | BLOCKED | Product Owner | UTF-8 exacto en automatización; sin cámara física; 2026-11-29 | [Limitación ECI y protocolo](../testing/sprint-005-physical-protocol.md#3-fixtures-y-reglas-de-lectura), [resultados](sprint-005-containerized-results.md), `e90c86f` | `qrcode@1.5.4` no emite ECI. Decodificación software no demuestra interpretación de lectores. | PO prueba ASCII, acentos, CJK y emoji; documenta mojibake/truncado y decide. |
| CA-005-05 — Guardas de entrada/capacidad y recuperación sin truncamiento o ECC silencioso | PASS | Implementador | Unit tests y tres motores Playwright en build de producción; 2026-11-29 | [Resultados de pruebas](sprint-005-containerized-results.md#pruebas-automatizadas-y-presupuesto), `e90c86f` | Fixtures sintéticos; límite real depende de modo/ECC de qrcode. | Ninguno automatizable. |
| CA-005-06 — Pico total de memoria física medido o excepción PO explícita | BLOCKED | Product Owner | Solo cgroup Linux observado; 2026-11-29 | [Métricas y método](sprint-005-containerized-results.md#estrés-y-memoria-linux), [protocolo](../testing/sprint-005-physical-protocol.md#7-memoria-metodología-y-límites), `e90c86f` | El límite/pico del cgroup QA no incluye app, VM total, GPU ni memoria física. `memory.peak` no reiniciable; el muestreo puede perder picos breves. | PO mide lo observable en iPhone/Android y decide explícitamente si el pico total no puede medirse. |
| CA-005-07 — Repeticiones físicas, cancelación/reintento y estabilidad | BLOCKED | Product Owner | Estrés automatizado Linux; no repetición en hardware; 2026-11-29 | [Estrés automatizado](sprint-005-containerized-results.md#estrés-y-memoria-linux), [protocolo](../testing/sprint-005-physical-protocol.md#6-repetición-cancelación-y-cambios-en-vuelo), `e90c86f` | Linux automatizado no valida cierres, termales, memoria o estabilidad de un teléfono. | PO ejecuta 10 exportaciones 4096, 5 cancel/retry y 5 cambios en vuelo por dispositivo. |
| CA-005-08 — Timeout/preparación, concurrencia, métricas y presupuestos | PASS | Implementador | Unit/E2E/stress en Docker Linux arm64; 2026-11-29 | [Stress, bundle y recursos](sprint-005-containerized-results.md), `e90c86f` | Tiempos descriptivos, no SLA; memoria total física permanece en CA-005-06. | Ninguno automatizable. |
| CA-005-09 — Seguridad, privacidad, dependencias/licencias y headers locales | PASS | Implementador | Auditoría npm online autorizada, fixtures sintéticos y red Docker interna; 2026-11-29 | [Auditoría y privacidad](sprint-005-containerized-results.md#seguridad-privacidad-y-límite-de-evidencia), `e90c86f` | Licencias desde metadata declarada; no es dictamen legal. El audit consulta metadata npm, no contenido. | Ninguno automatizable; headers de hosting no configurados. |
| CA-005-10 — Accesibilidad, responsive, zoom, teclado y errores | BLOCKED | Implementador / Product Owner | Axe, teclado, reduced-motion y 360/768/1440 px automatizados en los tres motores; 2026-11-29 | [E2E Docker y nota del arreglo de contraste](sprint-005-containerized-results.md#qr-005-01-a-qr-005-10), [protocolo manual](../testing/sprint-005-physical-protocol.md#5-revisión-física-manual-de-accesibilidad-ca-005-10), `e90c86f` | 720 CSS px automatizados no son zoom real; sin lector de pantalla ni accesibilidad física. WebKit Tab depende de configuración de teclado del SO. | PO completa zoom real 200%, VoiceOver/TalkBack, foco, `aria-live`, contraste y reduced-motion. |
| CA-005-11 — Batería local, diff check y evidencia reproducible | PASS | Implementador | npm ci, lint, typecheck, unit/E2E/build y estrés en Docker; E2E host; diff check final tras versionar evidencia; 2026-11-29 | [Comandos Docker](sprint-005-containerized-results.md#pruebas-automatizadas-y-presupuesto), [E2E host](sprint-005-results.md#regresión-host-posterior-a-la-remediación-visual), `e90c86f` | CI remoto intencionalmente no ejecutado. | Ninguno local; CI remoto no está autorizado. |
| CA-005-12 — Matriz, bloqueos/waivers, checklist, checkpoint y decisión PO | PASS | Implementador / Product Owner | Evidencia versionada en rama del PR; 2026-11-29 | Esta matriz, [checklist](../operations/release-candidate-checklist-s005.md), [checkpoint](../operations/checkpoint.md), [PR #5](https://github.com/SalvadorAndrade/qr-studio/pull/5), `e90c86f` | PASS refiere preparación documental, no aceptación del Sprint o release. | PO revisa PR y la evidencia; gates físicos requieren pruebas o decisión aprobada por separado. |

## Interpretación del snapshot anterior

La interpretación siguiente pertenece al snapshot histórico e90c86f, no a la última corrida.

- `PASS` corresponde solo a la actividad local/automatizada descrita para ese criterio.
- CA-005-02/03/04/06/07/10 siguen `BLOCKED` hasta la evidencia manual/física solicitada; Playwright, Linux y jsQR no los satisfacen.
- `FAIL`: ninguno en la corrida final posterior a la remediación de contraste. El hallazgo previo de 1.04:1 está documentado en [resultados containerizados](sprint-005-containerized-results.md#qr-005-01-a-qr-005-10) y su corrección en `e90c86f`.
- `WAIVER APPROVED`: ninguno.
- No hay release aprobado. Aceptar el PR no aprobará automáticamente un release.

## Verificación final

`git diff --check origin/main...HEAD` pasó limpio tras versionar la evidencia (commit `5164f1d`). Se repetirá después de cerrar los tiempos/documentos finales y antes de publicar el último HEAD; la matriz no usa una inspección sin commit como sustituto.
