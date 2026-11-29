# Checkpoint — Sprint 004 listo para revisión

- Repositorio verificado: `SalvadorAndrade/qr-studio`; remoto `origin` apunta al repositorio autorizado.
- Base autorizada: `main` / `fe5b4b50d947fbd443f5e6a644c4395d027ecc12`.
- Rama autorizada activa: `sprint/004-export-studio`.
- Alcance: exportación local de SVG/PNG y gate runtime diferido de jsQR conforme a DC-022–DC-028. Sin backend, persistencia, telemetría ni dependencias adicionales distintas de promover `jsqr@1.4.0`.
- PR #4 abierto hacia `main`: https://github.com/SalvadorAndrade/qr-studio/pull/4; no se ha fusionado, desplegado ni ejecutado CI remoto.
- HEAD remoto verificado antes de esta actualización: `4f16dbcbf234b55c2e69fde3279f313aa4cad080`, coincidente con el PR y la rama publicada. Este checkpoint se actualiza en el commit siguiente de la misma rama.
- Resultado local: `npm ci`, lint, typecheck, 104 unit tests, build, 27 E2E y auditoría offline sin vulnerabilidades; detalles y métricas en [Sprint 004 results](../evidence/sprint-004-results.md).
- Presupuestos: JS inicial 150.07 kB gzip <=154.85 kB; Worker+jsQR 48.58 kB gzip <=75 kB.
- Limitación abierta: el buffer RGBA medido en PNG 4096 es 64 MiB. No se midió el pico total del navegador/Worker/canvas/GPU; revisar ADR-0006 propuesto y validar en móvil físico. No se hizo downsampling del artefacto.
- Verificado por Playwright: formatos/tamaños reales, decodificación de los seis payloads, gradiente, logo, transparencia, carrera de snapshot, error recuperable, teclado/foco, Axe y responsive a 360/768/1440 px. Capturas reales en `docs/evidence/sprint-004-*.png`.
- Evidencia ejecutada localmente: resultados E2E, archivos descargados, decodificación jsQR, bundle, tiempos y buffer RGBA.
- Evidencia verificada localmente: no hubo requests externos en los flujos instrumentados ni claves en localStorage/sessionStorage; decoder no se solicita durante edición inicial.
- Pendiente de revisión humana: aceptar ADR-0006 y decidir si las mediciones del buffer son suficientes o si se requiere medición del pico total antes de aceptación. No se promueve ADR-0006 a aceptado.
- Siguiente responsable: el arquitecto revisa [el PR #4](https://github.com/SalvadorAndrade/qr-studio/pull/4), las [evidencias](../evidence/sprint-004-results.md) y ADR-0006 propuesto. Mantenerlo sin merge, sin despliegue y sin iniciar Sprint 005.

# Checkpoint — Sprint 003 cerrado / Sprint 004 autorizado

- Repositorio: SalvadorAndrade/qr-studio.
- Rama canónica: main; PR #3 fusionado por squash.
- HEAD revisado: 746d6fd70e70a060fc8783a09c5398bed3409f18.
- Commit de contexto anterior a esta actualización: 09c2adf29ca304f773ed7ecb9035eb400cdd5267.
- Sprints 000–003 cerrados. Sprint 004 diseño y DC-022 a DC-028 aprobados, implementación autorizada el 2026-11-28, incluida promoción de jsQR a runtime diferido. Rama autorizada sprint/004-export-studio, todavía no creada; PR no asignado.
- PO confirma revisión personal y aprobación visual del Creative Editor, acepta ADR-0005 y limitaciones, cierre y merge PR #3, planificación S004. PO autorizó posteriormente implementación S004, pruebas locales, publicación de rama y PR. No merge, CI remoto, despliegue ni S005.

## Evidencia
- Arquitecto verificó HEAD/base/PR, código de las seis remediaciones y pruebas versionadas, inspeccionó cuatro capturas finales (desktop, móvil, presets, acceso a preview) y resultado de merge. No reprodujo pruebas ni interactuó con app.
- Codex reportó 89 unit, 19 E2E, 18 Axe sin infracciones, lint/typecheck/build, diff check y audit offline sin vulnerabilidades; JS 144.85 kB gzip (+9.67 vs S002). [Resultados](../evidence/sprint-003-results.md), [revisión](../evidence/sprint-003-review.md).
- ADR-0004 y ADR-0005 aceptados; CA-003-10 visual aprobado por PO, CA-003-08 con limitaciones de interoperabilidad.
- Gates S005: ECI, interpretación semántica, lectores físicos iOS/Android, rendimiento móvil y límites preventivos. Portfolio Showcase S006 planificado, no autorizado para implementar.

## Handoff
Arquitecto -> implementador: recuperar main y [Sprint 004](../planning/sprints/sprint-004-export-studio.md), verificar autorización y estado local, crear sprint/004-export-studio, ejecutar T1–T7 y CA-004-01 a CA-004-12. Promoción de jsqr@1.4.0 a runtime diferido autorizada únicamente para validar exportaciones. Publicar ADR-0006 propuesto, evidencias, capturas, checkpoint y PR hacia main. No merge, CI remoto, deploy ni S005. QR Studio independiente.
