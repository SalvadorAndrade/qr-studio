# Sprint 004 — Revisión arquitectónica y remediación autorizada

Fecha: 2026-11-28. PR #4, rama sprint/004-export-studio, HEAD revisado 4d5304a8f5c71c70a83e939882b6892b16abb35e, base fe5b4b50d947fbd443f5e6a644c4395d027ecc12. Resultado: NEEDS MINOR REMEDIATION. PO autoriza exclusivamente QR-004-01 a QR-004-05. No merge ni S005.

## Hallazgos y regresiones

### QR-004-01 — Identidad de operación asíncrona (media)
src/hooks/useExportStudio.ts comprueba identidad del snapshot, pero dos solicitudes sucesivas pueden compartirlo. Incorporar generación monotónica por operación y comprobarla junto al snapshot en progreso, éxito, error, cancelación y limpieza de refs; invalidar antes de cancelar/reintentar/cambiar entrada o desmontar. Evitar que callbacks viejos alteren estado, limpien nueva operación o habiliten descarga. Pruebas deterministas de cancelación/reintento mismo snapshot, progreso/error/éxito tardíos, doble click y desmontaje. CA-004-06.

### QR-004-02 — Single-flight de preparación gráfica (media)
src/qr/export/exportService.ts termina Worker al cancelar, pero Image.decode/createImageBitmap pueden continuar. Limitar a una preparación gráfica pesada en vuelo por servicio, incluso tras cancelar/timeout; no iniciar otra hasta liberar la anterior o confirmar su aborto real. Puede encolarse solo la solicitud vigente o informar espera recuperable; no acumular cola ni Worker/bitmap. Cerrar bitmap tardío, revocar URL, no transferir recurso obsoleto. Probar con promesas controladas y cancelaciones/reintentos rápidos, incluyendo resolución 4096, timeout y desmontaje; máximo de preparaciones concurrentes comprobado, no prometer cancelación de API no abortable. Mantener UX responsive y añadir aviso accesible de consumo elevado a 4096 px (incluye custom equivalente). CA-004-06/09/10/11.

### QR-004-03 — Escala real de verificación SVG (media)
createSourceBitmap rasteriza SVG exacto con dimensiones intrínsecas y Worker amplía bitmap a escala 1024/2048. Garantizar rasterización vectorial efectiva a escala aprobada, no upsampling de bitmap pequeño. Mantener Blob SVG descargable byte idéntico al canónico; si navegador exige copia de rasterización, solo ajustar width/height intrínsecos del root, conservar viewBox, geometría, gradientes, alpha, logo y contenido, derivar de bytes del Blob final y documentar adaptación; no modificar archivo exportado ni afirmar que copia de rasterización es byte idéntica. Comprobar dimensiones del bitmap fuente y escala exacta esperada en Worker/servicio. Pruebas de SVG descargado exacto, bitmap a escala, decode, gradiente/logo/transparencia y fixture denso. Si la adaptación no satisface DC-025, pedir decisión PO. CA-004-02/05/08.

### QR-004-04 — Negativos del gate y carreras (media)
Añadir pruebas directas de la lógica real de comparación del decoder (no solo simular mensaje failure del Worker): bytes diferentes aunque texto coincida, texto diferente aunque bytes coincidan, null, éxito exacto, excepción. Puede aislarse función pura usada por Worker; mantener jsQR como único decoder runtime, sin bypass. Verificar ausencia de descarga/ready ante fallos y recuperación con resultado válido. E2E o integración determinista para cancelación/reintento mismo snapshot, cambio de formato/resolución/diseño/payload en vuelo y click duplicado; demostrar que archivo obsoleto no se descarga. Mantener pruebas de archivos efectivamente descargados. CA-004-05/06/08.

### QR-004-05 — Reconciliación documental (baja)
Actualizar sprint-004-results.md: sustituir estado futuro de diff check por resultado real del comando final (no afirmar ejecución antes de hacerla), reconciliar margen 4.78 vs 4.80 kB usando métricas finales y distinguir baseline/entrega inicial/final y metodologías gzip. Mantener un único checkpoint vigente con referencias históricas inequívocas; registrar CA-004-11 con excepción de memoria aprobada, sin marcar pico como medido. CA-004-11/12.

## Decisión de memoria ratificada
PO acepta trasladar medición del pico total de memoria y estabilidad en hardware físico a S005 como gate obligatorio de release; no se autoriza ejecutar S005. Mantener 1024 px predeterminado, 4096 máximo y aviso de consumo elevado. S004 conserva medición de buffers RGBA, tiempos, presupuestos (154.85 kB inicial y 75 kB lazy gzip), límites, cleanup y concurrencia. S005 debe comprobar pico total observable, metodología, alcance y limitaciones de medición, exportaciones repetidas/cancelaciones/reintentos, ausencia de cierres o degradación inaceptable en hardware físico; si no puede medirse el total, solicitar decisión explícita antes de release. No downsampling PNG ni reducir alcance sin aprobación.

## Entrega
Ejecutar npm ci, lint, typecheck, unit, build, E2E, audit (indicar online/offline) y git diff --check origin/main...HEAD después de documentación final. Registrar resultados reales, matriz de regresiones, métricas, capturas afectadas sin duplicados y limitaciones en sprint-004-results.md. Actualizar ADR-0006 propuesto, checkpoint y PR #4. Mantener único encoder, dependencias autorizadas, privacidad, identidad visual, gate fail closed, sin CI remoto, despliegue, merge, S005 ni Portfolio Showcase.

## Límites de revisión
Arquitecto verificó HEAD/base/PR, fuentes y pruebas versionadas; no ejecutó pruebas ni inspeccionó capturas. Codex reportó 104 unit, 27 E2E, audit offline sin vulnerabilidades, tiempos, bundle y buffer RGBA. CA-004-11 parcial en entrega inicial; excepción de pico/estabilidad aprobada para S005, no aceptación final de S004 ni ADR-0006.
