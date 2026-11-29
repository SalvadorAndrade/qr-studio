# Sprint 004 — Export Studio

**Estado:** CERRADO — aceptado por PO y fusionado mediante squash PR #4 el 2026-11-29.
**Base funcional:** Sprint 003 cerrado, squash PR #3 64d85908d30fbe8ce4485e1bf659f3127e127a12.
**Rama autorizada:** sprint/004-export-studio; Codex puede crearla desde main tras verificar autorización.

## GoalSpec
Completar el flujo creación -> personalización -> validación -> descarga local de SVG/PNG. El archivo descargado debe corresponder exactamente al diseño y contenido actual, superar guardas críticas y una decodificación independiente del artefacto concreto; ninguna descarga silenciosa de resultados inválidos. Preservar seis tipos, identidad premium, privacidad y arquitectura aprobada. No desplegar.

## Decisiones aprobadas
- DC-022: export service y hook independientes de UI/encoder; capturar snapshot inmutable de payload, SVG canónico, diseño, formato y resolución. No re-encode para exportar. SVG Blob UTF-8 image/svg+xml derivado del mismo SVG de preview, autocontenido, logo PNG embebido, sin referencias externas. No añadir payload en texto, metadatos, nombre o título. Mantener quiet zone y transparencias. PNG a partir del SVG canónico, no screenshot de DOM.
- DC-023: PNG resoluciones cuadradas exactas 512, 1024 (default), 2048, 4096 px, más entrada personalizada entera 256–4096 si cabe en presupuesto y pasa guardas. Informar dimensiones y recomendación por densidad (mínimo 4 px/módulo incluido margen para export PNG; si no cumple, bloquear resolución y sugerir siguiente válida). SVG vectorial con dimensiones intrínsecas actuales, sin prometer legibilidad a cualquier escala. No DPI de impresión, JPEG, PDF, EPS ni ZIP. Preservar alpha. No redondear silenciosamente la resolución.
- DC-024: promover, con autorización expresa del PO, jsqr@1.4.0 (ya instalado en dev, Apache-2.0) a dependencia runtime con versión fija y carga diferida exclusivamente al validar/exportar; no otro decoder ni encoder. Revisar licencia, audit y bundle; si importación falla, bloquear descarga y permitir reintento. ADR-0006 propuesto sobre gate runtime. No enviar datos ni usar BarcodeDetector como único verificador. No garantizar interoperabilidad física. El PO autorizó expresamente este cambio de categoría de dependencia el 2026-11-28; no autoriza otros cambios de dependencias.
- DC-025: gate fail closed: payload válido, SVG/matriz/diseño actuales y guardas aprobadas, validar artefacto exacto. PNG: decodificar píxeles obtenidos del Blob final (no canvas previo ni preview); SVG: rasterizar bytes del Blob exacto a resolución de verificación 1024/2048 según densidad, documentar escala y método. Comparar bytes binarios con TextEncoder(payload) cuando jsQR devuelve binaryData, además de texto exacto si disponible; no normalizar diferencias. Transparencia: componer solo buffer de verificación sobre blanco, no alterar archivo final; advertir superficie blanca. Null, discrepancia, excepción, timeout o cancelación bloquean descarga. No bypass ni fallback silencioso a otro diseño/resolución. Las pruebas cubren artefactos realmente descargados, no solo helpers.
- DC-026: ciclo de vida asíncrono con id/revisión monotónica del snapshot; editar payload/diseño/formato/resolución o cancelar invalida resultado pendiente, no descargar snapshot obsoleto. Single-flight, deshabilitar duplicados, permitir cancelar resultado (no afirmar interrupción de trabajo síncrono). Revocar URLs, liberar ImageBitmap/canvas/buffers y no conservar blobs sensibles más de lo necesario; implementar límites de tamaño antes de asignación. Preferir decodificación en Web Worker local Vite para evitar bloquear UI; si no viable, medir y solicitar excepción antes de aceptar alternativa. Transferir buffers, no copiar 4096² RGBA innecesariamente; evaluar memoria peak y tiempos con fixture denso. No persistencia ni telemetría.
- DC-027: panel de exportación integrado al preview, selector SVG/PNG, resolución y estado de validación; acción clara Download SVG/PNG. Estados idle/checking/error/ready/download initiated, aria-live, foco, reduced-motion, teclado y móvil. Validar al solicitar descarga, no en cada cambio. Mostrar validación local del archivo, no "guaranteed scannable"; explicar errores y sugerir ajustes. Nombre neutro qr-studio.svg/png (o nombre opcional saneado solo si PO aprueba ampliar); nunca derivar de payload/SSID/contacto. Informar que QR descargado contiene datos codificados y debe compartirse con cuidado. Usar Blob URL + anchor download, probar comportamiento navegador; no afirmar archivo guardado si solo se inició descarga.
- DC-028: presupuesto aprobado: chunk inicial JS gzip <= S003 144.85 + 10 = 154.85 kB; decoder/worker lazy reportados por separado con objetivo <= 75 kB gzip combinado (medir, no inventar; solicitar excepción si excede). Verificar que decoder no se descarga ni ejecuta durante edición inicial; carga local del mismo origen permitida, no tráfico a terceros ni payload en URL. Medir tiempos y memoria estimada/observada para 512/1024/2048/4096 y denso; móvil físico en S005. Evitar decodificar 4096² más de una vez por solicitud, no downsamplear el PNG final para el gate sin aprobación. Si coste impide 4096 usable, documentar y solicitar decisión.

## Bloques de trabajo
T1. ADR-0006, spike de carga diferida jsQR/worker, contratos snapshot/export/verification, riesgos y presupuestos. DC-024 autorizado.
T2. Servicio Blob SVG y PNG exacto, guardas de resolución, nombres neutros, alpha y cleanup; reutilizar renderer aprobado.
T3. Gate del artefacto exacto, comparación bytes, manejo de fallos, carreras y cancelación; worker local, estado de carga y error.
T4. Export panel premium integrado al preview, selector formato/resolución, feedback accesible, descarga real y recuperación. No controles ficticios.
T5. Unit/integration/E2E: seis payloads, presets, ECC, gradientes, módulos, logo, transparencia, denso; leer archivos reales descargados y decodificarlos con prueba independiente de UI (mismo decoder pero ejecución separada), verificar SVG/PNG MIME, nombre, dimensiones, alpha, logo embebido y equivalencia al preview. Negativos: diseño inválido, resolución insuficiente, fallo import/worker/raster/decoder, bytes distintos, click duplicado, cambio en vuelo y cancelación. Nunca descargar obsoleto ni inválido. Mantener S003 y privacidad; fixtures sintéticos.
T6. UX y rendimiento: capturas reales desktop/tablet/móvil del flujo export, error y éxito/inicio de descarga; Axe, teclado/foco, 360/768/1440, reduced-motion, bundle inicial/lazy, tiempos y memoria con metodología y navegador. Sin imágenes duplicadas ni marketing S006.
T7. Ejecutar npm ci, lint, typecheck, unit, build, E2E, audit (indicar online/offline) y git diff --check origin/main...HEAD tras evidencias; publicar ADR propuesto, resultados, checkpoint y PR. No merge ni CI remoto.

## Criterios de aceptación aprobados
| ID | Criterio |
|---|---|
| CA-004-01 | Seis tipos y personalización S003 sin regresiones; un encoder y SVG canónico como fuente de exportación. |
| CA-004-02 | SVG Blob autocontenido fiel al preview, logo y margen preservados, sin recursos externos ni texto sensible adicional. |
| CA-004-03 | PNG dimensiones exactas aprobadas, alpha, logo, margen y diseño fieles; guardas de resolución y capacidad. |
| CA-004-04 | Decoder runtime autorizado, diferido y local, versiones/licencias y chunk verificados; ningún decoder en edición inicial. |
| CA-004-05 | Gate lee artefacto exacto, compara bytes/texto según contrato, bloquea null/mismatch/error y nunca descarga inválido. SVG validado a escala explícita; transparencia sobre blanco advertida. |
| CA-004-06 | Cambios de snapshot/cancelación invalidan trabajo pendiente, single-flight, cleanup y recuperación de fallos; pruebas de carreras. |
| CA-004-07 | Descarga real de ambos formatos, nombre neutro y MIME correcto; no afirmar guardado confirmado sin evidencia. |
| CA-004-08 | E2E captura archivos descargados y valida decodificación independiente y propiedades; matriz representativa de seis tipos y diseños, tamaños y casos límite. |
| CA-004-09 | Export panel consistente, accesible y responsive; estados de progreso/error, teclado, foco, Axe, reduced-motion y capturas reales. |
| CA-004-10 | Privacidad local sin persistencia ni transmisión de datos, incluyendo worker y carga lazy; no logs sensibles, recursos liberados. |
| CA-004-11 | Presupuesto inicial/lazy, mediciones de tiempos y memoria, metodología y limitaciones documentados; no UI bloqueada de forma evitable. |
| CA-004-12 | Batería local completa, diff check final, ADR-0006 propuesto, resultados y checkpoint en PR. |

## Remediación autorizada — 2026-11-28

PO autoriza exclusivamente QR-004-01 a QR-004-05 descritos en [revisión arquitectónica](../../evidence/sprint-004-review.md). Mantener DC-022 a DC-028 y CA-004-01 a CA-004-12. CA-004-11: medición del pico total de memoria y estabilidad en dispositivos físicos trasladada expresamente a S005 como gate obligatorio de release; el buffer RGBA medido no sustituye el pico. El resto del criterio sigue exigible en S004. Mantener 1024 px default y 4096 px máximo, con aviso de consumo elevado. No iniciar S005 ni aceptar ADR-0006 por esta autorización. Publicar en PR #4 existente.

## Fuera de alcance
PDF, JPG, EPS, ZIP, impresión profesional/DPI, lotes, clipboard, QR dinámico, backend, cuentas, persistencia, telemetría, nuevos payloads, nuevos estilos, despliegue, CI remoto, S005 y Portfolio Showcase S006. No dependencia nueva distinta de la promoción explícitamente autorizada de jsQR; cualquier excepción requiere PO.

## Riesgos y gates
Decoder de software no representa cámara física, semántica del lector ni todas las escalas de SVG. PNG 4096 tiene 16.78 millones de píxeles (~64 MiB por buffer RGBA), riesgo de múltiples buffers y bloqueo; validar presupuesto en dispositivos reales S005. El gate puede rechazar QR que otros lectores acepten; preferir seguridad y ofrecer ajustes sin bypass. S005 conserva ECI, lectores físicos, rendimiento móvil y límites preventivos. S006 demo y presentación. No extender la autorización fuera de S004.

## Entrega
Codex recupera main/checkpoint, verifica autorización y crea rama autorizada, ejecuta T1–T7 y CA-004-01 a 12, publica PR y docs/evidence/sprint-004-results.md, ADR-0006 y capturas. Responder estado/PR/HEAD/bloqueos. No merge, despliegue ni S005.

## Autorización PO — 2026-11-28

El propietario aprueba el diseño, DC-022 a DC-028 y CA-004-01 a CA-004-12, autoriza T1–T7, incluida promoción de jsqr@1.4.0 de devDependency a dependencia runtime diferida para exportación exclusivamente. Mantener versiones, privacidad, gate fail closed, presupuestos inicial y lazy, y scope. No otra dependencia, bypass, cambio de escala silencioso, CI remoto, merge, deploy ni Sprint 005. ADR-0006 queda propuesto hasta revisión y aceptación. Reportar bloqueos si los artefactos no superan el gate o no se cumplen los presupuestos.

## Cierre — 2026-11-29

PO acepta Sprint 004, ADR-0006 y limitaciones, autoriza corrección documental, squash merge y planificación S005, no implementación. HEAD técnico revisado 04bdb1b23ebd9852990f76791e3e385da09e404e; corrección documental f2ad695c073f04564fcaa9139a54ea0dc0f0ce8f; squash 7fd8444abae65e95c13717d34e2d3e9a5d98aaba. QR-004-01 a 04 favorables por inspección estática; QR-004-05 margen corregido a 4.42 kB. Codex reportó 115 unit, 27 E2E, audit offline sin vulnerabilidades, JS inicial 150.43 kB gzip Vite y worker 48,574 bytes gzip zlib nivel 9. No reproducción independiente de pruebas, interacción ni inspección visual final del arquitecto. CA-004-11 aceptado con excepción previamente autorizada: pico total y estabilidad física son gates obligatorios S005, no medidos. No CI remoto ni despliegue. No iniciar S005 sin autorización.
