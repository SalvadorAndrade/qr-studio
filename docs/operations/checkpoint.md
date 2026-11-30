# Checkpoint — Sprint 005 Containerized Quality Engineering

## Estado

- **Estado:** FEATURE FREEZE — corrección final autorizada; última corrida FAIL. El run qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b en bd9ed783fa0c0a391e31556d887aff0207a23900 cerró FAIL con exit 1, 96 E2E pass, 2 skips y 1 timeout WebKit. El runner marcó el audit stale como BLOCKED tras 66 min de corrida. QR-005-11/12/13/15 tienen evidencia PASS; QR-005-14 queda BLOCKED. Los gates físicos/manuales siguen BLOCKED, sin waivers ni aceptación de release.
- **Repositorio:** `SalvadorAndrade/qr-studio`.
- **Rama:** `sprint/005-quality-engineering`.
- **PR activo:** [#5 — Sprint 005 — Quality Engineering](https://github.com/SalvadorAndrade/qr-studio/pull/5), hacia `main`.
- **Base autorizada:** `5a927ae3e96654a3cce8e3090681a1fcf400909f`.
- **Commit de implementación probado en hardening:** bd9ed783fa0c0a391e31556d887aff0207a23900; esta actualización versiona los resultados y el checkpoint.
- **Autorización:** QR-005-01 a QR-005-15; remediación QR-005-11–15, pruebas negativas, nueva corrida Docker y reporte portable saneado autorizados el 2026-11-29; DC-029 a DC-036 y CA-005-01 a CA-005-12 se mantienen. Presupuesto adicional USD 0. Sin dependencias npm nuevas ni cambios al lockfile.

## Evidencia histórica ejecutada según Codex

- Run Docker final `20261129T191508766Z-uovtg6`, asociado al commit de código `e90c86f40b1013a0d09bfeeb3a9347bfb50fe6e5`; Compose `up`, QA y `down` terminaron con éxito. No se publicaron puertos; app y QA usaron una red interna.
- En Docker: `npm ci`, audit online autorizado, lint, typecheck, 129 pruebas unitarias, build de producción, E2E Chromium/Firefox/WebKit, Axe, responsive, descargas reales, decodificación exacta, regresiones de concurrencia, estrés y recopilación de métricas. E2E final: 97 passed, 2 skips de capturas redundantes, 0 failed.
- Estrés por motor: 10 exportaciones PNG de 4096 px, cinco cancelaciones/reintentos efectivos y cinco cambios en vuelo; además 512/1024/2048 px y fixture denso. La guarda de densidad bloqueó el caso sintético a 512 px según diseño. No se observaron OOM ni descargas obsoletas.
- La auditoría npm online del 2026-11-29 reportó cero avisos en 295 paquetes y cero licencias sin declarar en la metadata revisada; no se actualizaron dependencias. Esto no sustituye una opinión legal.
- Contraste: Axe halló un estado transitorio de 1.04:1 en el CTA Verify en WebKit. El commit `e90c86f` eliminó únicamente la transición de color de fondo; la regresión dirigida y la corrida Docker final pasaron.
- Presupuestos: JS inicial 150.75 kB gzip reportado por Vite (máximo 154.85 kB); worker/decoder diferido 48,574 B gzip nivel 9 (objetivo 75 kB).
- El reporte offline/JSON/Markdown fue generado desde artefactos reales; las salidas pesadas permanecen locales bajo `.qa-artifacts/` y no se publican en Internet ni se añaden al bundle.
- La evidencia detallada está en [resultados containerizados](../evidence/sprint-005-containerized-results.md), [resultados históricos macOS](../evidence/sprint-005-results.md) y [matriz de gates](../evidence/sprint-005-release-gates.md).

## Ejecución del runner y límites

- Docker Desktop 4.43.2, Engine 28.3.2, Compose 2.38.2; VM LinuxKit arm64, Debian 12, Node 24.22.3, npm 11.19.1, Playwright 1.65.1; Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2.
- Muestreo cgroup v2 solicitado a 100 ms. `memory.peak` no pudo reiniciarse (`EROFS`); se separan los máximos muestreados de la sesión y el pico de vida del cgroup. La métrica incluye el proceso del contenedor QA, no equivale a memoria exclusiva de página ni total del navegador/dispositivo.
- Reporte local de la corrida final: `.qa-artifacts/docker-run-20261129T191501089Z/reports/index.html`, `report.json` y `summary.md`. Estos artefactos pesados están ignorados por Git y no son enlaces públicos.
- `docker compose ps --all` queda vacío tras `down`. No hay servidores, puertos, redes ni contenedores de QA persistentes.

## QR-005-01 a QR-005-10

Los diez hallazgos de la ampliación fueron reportados como remediados, sujetos a revisión independiente y endurecimiento del harness; evidencia histórica en [resultados containerizados](../evidence/sprint-005-containerized-results.md#qr-005-01-a-qr-005-10). La aceptación de QR-005-04 es documental: no afirma pruebas físicas de accesibilidad.

## Gates físicos/manuales pendientes

CA-005-02, CA-005-03, CA-005-04, CA-005-06, CA-005-07 y CA-005-10 permanecen `BLOCKED`, sin waiver. Docker, Playwright, Linux y jsQR no sustituyen pruebas físicas ni revisión manual. El Product Owner debe:

1. Coordinar y registrar un iPhone y un Android físicos, SO, navegadores, lectores y versiones.
2. Ejecutar la [matriz de payloads y escaneo](../testing/sprint-005-physical-protocol.md) y completar la [plantilla de resultados](../testing/sprint-005-physical-results-template.md), incluyendo Unicode/ECI y semántica observable.
3. Medir el comportamiento de memoria/estabilidad según el protocolo y documentar el alcance de las herramientas disponibles.
4. Completar zoom real al 200%, teclado/foco y revisión VoiceOver/TalkBack u otro lector disponible.
5. Decidir explícitamente las limitaciones que no puedan medirse o verificarse antes de considerar el release.

No se inició un servidor LAN y no se asumió disponibilidad de dispositivos. No se ejecutaron CI remoto, despliegue, merge, release ni Sprint 006.

## Referencias operativas

- [Especificación de ampliación](../planning/sprints/sprint-005-containerized-quality-engineering.md)
- [Guía de Docker QA](../testing/docker-qa.md)
- [Resultados containerizados](../evidence/sprint-005-containerized-results.md)
- [Resultados originales de Sprint 005](../evidence/sprint-005-results.md)
- [Matriz de gates](../evidence/sprint-005-release-gates.md)
- [Checklist de release candidate](release-candidate-checklist-s005.md)
- [Protocolo de pruebas físicas](../testing/sprint-005-physical-protocol.md)
- [Plantilla de pruebas físicas](../testing/sprint-005-physical-results-template.md)

## Revisión arquitectónica y handoff

HEAD previo a esta autorización: c281cd7c5b02ea54de98b78a31f87d4fab58d15e. PO autoriza el 2026-11-30 exclusivamente audit stale y timeout WebKit, con timebox total 60 minutos, regresiones dirigidas y máximo una corrida completa final. [Contrato Feature Freeze](../evidence/sprint-005-feature-freeze.md). Preservar evidencia histórica, usar imágenes/capas verificadas, mantener gates físicos BLOCKED. Al vencer timebox detener ejecución de forma segura, conservar reporte parcial y no iniciar otra corrida. No merge, CI remoto, deploy, release, S006 ni waivers. No se ha reproducido la corrida ni inspeccionado el ZIP por el arquitecto.
