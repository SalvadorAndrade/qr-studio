# Checkpoint — Sprint 005 Quality Engineering

## Estado actual

- Repositorio: SalvadorAndrade/qr-studio.
- Rama: sprint/005-quality-engineering, creada desde main.
- Base autorizada y verificada: 5a927ae3e96654a3cce8e3090681a1fcf400909f.
- Commit de implementación automatizado: ec9fa9f265379c7ac255ecf60791be9618869824.
- Pull Request: [#5 — Sprint 005 — Quality Engineering](https://github.com/SalvadorAndrade/qr-studio/pull/5), abierto hacia main. La rama ya está publicada; HEAD remoto se verificará tras esta actualización documental.
- Sprint 005 está en NEEDS REVIEW. Pruebas automatizadas locales completadas; S005 no está aceptado, los gates físicos permanecen BLOCKED y no hay release aprobado.
- Autorización PO: DC-029–DC-036, CA-005-01–CA-005-12, T1–T7; presupuesto adicional USD 0. Pruebas locales automatizadas y preparación de protocolo físico autorizadas. No merge, CI remoto, despliegue, release ni S006.

## Evidencia ejecutada

- Entorno local: macOS 15.7.9 arm64, Node.js 24.22.3, npm 11.19.1, Vite 8.4.0.
- lint, typecheck, 129 unit tests, build, npm ci y audit offline: PASS.
- Playwright en build de producción/preview: Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2; 94 passed, 2 capturas redundantes skip, 0 failed.
- Los tres proyectos ejercitaron Worker, OffscreenCanvas, ImageBitmap, descargas reales y exportaciones PNG 512/1024/2048/4096 más SVG. El gate falló cerrado en errores probados; las descargas se decodificaron localmente con jsQR.
- JS inicial 150.75 kB gzip (máximo 154.85 kB); worker diferido 48,636 B gzip nivel 9 (objetivo 75 kB).
- Audit offline: cero vulnerabilidades en la base local disponible. No se agregaron dependencias; package-lock sin cambios.
- Capturas locales de escritorio y móvil están en docs/evidence/sprint-005-production-*.png.
- El detalle de comandos, capacidades, exportaciones, rendimiento observado, seguridad, licencias y limitaciones está en [resultados](../evidence/sprint-005-results.md).

## Gates físicos y revisiones humanas pendientes

- CA-005-02: inventario y verificación en Safari iOS y Chrome Android físicos.
- CA-005-03: escaneo con lectores físicos de los seis payloads, exactitud observable y semántica.
- CA-005-04: Unicode/ECI en lectores físicos y decisión explícita, dado que qrcode no agrega ECI.
- CA-005-06: pico total de memoria física y recuperación. El buffer RGBA de 64 MiB a 4096 px no representa el pico total.
- CA-005-07: por dispositivo, 10 exportaciones 4096 px, 5 cancelaciones/reintentos y 5 cambios en vuelo.
- CA-005-10: zoom real y revisión manual de lector de pantalla en entornos objetivo. 720 CSS px automatizados es una aproximación de viewport, no zoom de navegador.
- Ningún dispositivo físico fue asumido o probado; no se inició un servidor LAN ni se afirma escaneabilidad universal.

## Artefactos operativos

- [Matriz de gates de release](../evidence/sprint-005-release-gates.md)
- [Resultados automatizados](../evidence/sprint-005-results.md)
- [Protocolo reproducible físico](../testing/sprint-005-physical-protocol.md)
- [Plantilla de resultados físicos](../testing/sprint-005-physical-results-template.md)
- [Checklist de release candidate](release-candidate-checklist-s005.md)
- [Fixtures sintéticos](../../tests/fixtures/sprint-005-physical-fixtures.json)

## Handoff

Implementador → Product Owner / arquitecto:

1. Revisar los resultados y la matriz junto con el PR S005.
2. Coordinar un iPhone y un Android físico modesto y una sesión en red privada controlada; completar modelos, SO, navegadores, lectores y versiones.
3. Ejecutar el protocolo físico con solo fixtures sintéticos; devolver detección, contenido observable, semántica, Unicode/ECI, tiempos, fallos y evidencia.
4. Aportar mediciones de memoria con límites claros. Si no se puede medir el pico combinado, el PO debe tomar una decisión explícita antes del release.
5. Revisar la evaluación manual de accesibilidad. No reemplazar esta evidencia por Playwright o jsQR.
6. Decidir la aceptación del PR. No aprobar un release automáticamente al aceptar S005.

La guía de contexto previo de Sprint 004 permanece en el historial Git; este checkpoint es el estado operativo vigente. No iniciar Sprint 006, hacer merge, ejecutar CI remoto, desplegar ni emitir release.
