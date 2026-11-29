# Checkpoint — Sprint 004, remediación publicada para revisión

- Repositorio: `SalvadorAndrade/qr-studio`; remoto `origin` verificado.
- Rama autorizada: `sprint/004-export-studio`; PR #4 abierto hacia `main`: https://github.com/SalvadorAndrade/qr-studio/pull/4.
- Base `main` verificada: `fe5b4b50d947fbd443f5e6a644c4395d027ecc12`.
- HEAD remoto autorizado al recuperar contexto: `078d611ac31b97b9181f76c08b241887569b38a0`; era el único commit remoto no sincronizado y el checkout local no tenía cambios. Se sincronizó por fast-forward.
- Commit de implementación antes de esta actualización documental: `064380f65664a50fb3e59e10915c07f7f9d317c8`.
- Alcance: QR-004-01 a QR-004-05 exclusivamente. Sprint 004 sigue pendiente de revisión/aceptación; no se cerró.
- Restricciones cumplidas: sin dependencias nuevas, encoder/decoder alterno, backend, persistencia, telemetría, SpecForge, Aceternity UI, CI remoto, despliegue, merge ni inicio de Sprint 005.

## Evidencia ejecutada

- Node.js 24.22.3 y npm 11.19.1; `npm ci`, lint, typecheck, 115 pruebas unitarias, build, 27 pruebas E2E y audit offline sin vulnerabilidades reportadas.
- Los E2E capturaron SVG/PNG descargados, verificaron SVG byte idéntico, escala vectorial de verificación, PNG hasta 4096 px, dimensiones, alpha y decode exacto con jsQR en el proceso de prueba. Se validaron cambios en vuelo de payload, formato, resolución y diseño, doble clic y recuperación.
- Los unit tests de comparación ejercitan bytes/texto mismatched, `null`, exactitud y excepción. Las pruebas de concurrencia usan promesas controladas para cancelación, timeout y reintentos; maximizan una preparación gráfica en vuelo y comprueban cierre de bitmaps obsoletos.
- Build final: JS inicial 150.43 kB gzip Vite frente a límite 154.85 kB; Worker + jsQR 48,574 bytes gzip zlib nivel 9 frente a objetivo 75 kB. PNG 4096: buffer RGBA medido 67,108,864 bytes; pico total no medido.
- Captura actualizada: [estado verificado de 4096 px con aviso de memoria](../evidence/sprint-004-transparent-4096-verified.png). Las capturas no afectadas se conservaron.
- Evidencia completa y matriz CA-004-01–12: [Sprint 004 results](../evidence/sprint-004-results.md); detalles por hallazgo en [Sprint 004 review](../evidence/sprint-004-review.md).

## Evidencia reportada, verificada y pendiente

- **Ejecutada por Codex localmente:** comandos/pruebas, build, métricas de gzip, buffer RGBA y capturas Playwright documentados en resultados.
- **Verificada en el código:** identidad monotónica, descarte de callbacks obsoletos, single-flight gráfico, cierre de bitmaps, rasterización SVG a tamaño exacto, comparación binaria/textual y aviso accesible.
- **Verificada por E2E:** artefactos descargados reales y decode independiente con fixtures sintéticos; no se transmitieron datos durante los flujos instrumentados.
- **No ejecutada / pendiente:** medición de pico total de memoria y estabilidad en hardware físico; gate obligatorio trasladado por PO a Sprint 005. No representa un resultado medido ni autorización para iniciar S005.
- **Pendiente de revisión:** arquitecto y PO deben revisar la entrega visual/técnica y ADR-0006, que continúa propuesto. La validación de software no confirma interoperabilidad física ni resuelve ECI.

## Decisión de memoria y siguientes pasos

PO mantiene resolución PNG predeterminada de 1024 px y máximo de 4096 px, aprueba advertencia accesible de consumo alto y exige validar el PNG final sin downsampling. En Sprint 004 se midieron tiempos y buffers; pico total y estabilidad con dispositivos físicos quedan como gate obligatorio de release en Sprint 005, sin iniciar ese sprint aquí. Revisar PR #4 y resultados; aceptar/rechazar ADR-0006; mantener PR abierto y sin merge. No desplegar ni ejecutar CI remoto.
