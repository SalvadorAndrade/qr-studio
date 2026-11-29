# Checkpoint — Sprint 004, remediación autorizada

- Repositorio: SalvadorAndrade/qr-studio.
- Rama autorizada: sprint/004-export-studio; PR #4 abierto hacia main.
- Base main verificada: fe5b4b50d947fbd443f5e6a644c4395d027ecc12.
- Commit de contexto anterior a esta actualización: 4d5304a8f5c71c70a83e939882b6892b16abb35e.
- Estado: implementación publicada, revisión estática realizada; PO autoriza QR-004-01 a QR-004-05 el 2026-11-28. Sprint 004 no cerrado.
- PO autoriza trasladar medición del pico total de memoria y estabilidad en hardware físico a S005 como gate obligatorio de release. No equivale a aprobación del sprint ni de ADR-0006.
- No merge, CI remoto, despliegue ni inicio S005 autorizados.

## Evidencia
- Verificada por arquitecto: PR/HEAD/base, código de servicio, Worker, hook, descarga, resolución y panel, pruebas versionadas, manifest y ADR-0006 propuesto. No se reprodujeron pruebas ni inspeccionaron capturas.
- Reportada por Codex: 104 unit, 27 E2E, lint/typecheck/build, audit offline sin vulnerabilidades y diff check; JS inicial 150.07 kB gzip (Vite), Worker+jsQR 48.58 kB gzip (Node zlib nivel 9), RGBA 64 MiB a 4096 px; ver [resultados](../evidence/sprint-004-results.md). Pico total no medido.
- [Hallazgos y regresiones](../evidence/sprint-004-review.md). ADR-0004/0005 aceptados, ADR-0006 propuesto.
- Gates S005: ECI, lectores físicos iOS/Android, interpretación semántica, límites preventivos, rendimiento móvil, pico total de memoria y estabilidad de exportaciones repetidas en hardware físico. Portfolio Showcase S006 planificado únicamente.

## Handoff
Arquitecto -> implementador: sincronizar rama sin descartar trabajo local, leer especificación S004 y revisión, ejecutar exclusivamente QR-004-01 a QR-004-05, repetir batería local y pruebas de archivos reales, actualizar evidencias/ADR-0006 (propuesto)/checkpoint/PR #4. Mantener gate fail closed, presupuesto, privacidad, encoder y dependencias autorizadas. Añadir aviso de consumo elevado en 4096 px conforme a la revisión y decisión de memoria. No medir ficticiamente el pico total ni iniciar S005. Publicar y verificar HEAD remoto; próxima acción revisión arquitectónica final y aceptación PO. No merge.
