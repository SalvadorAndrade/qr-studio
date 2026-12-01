# Checkpoint — Sprint 005 portfolio acceptance

PO aprobó cierre con limitaciones y squash merge PR #5 el 2026-11-30. Ver [decisión](../evidence/sprint-005-portfolio-acceptance.md). Sprint 006 autorizado para presentación únicamente; despliegue separado. Los resultados originales no cambian.

## Registro histórico anterior al cierre

# Checkpoint — Sprint 005 Containerized Quality Engineering

## Estado

- **Estado actual:** NEEDS REVIEW — la última validación Docker autorizada (Run `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5`, commit `813610c87f53dc0219ada813de503c7260e5f7d0`) cerró FAIL, exit 1, por `dense-fixture-resolution-guard` durante estrés WebKit; no se repitió ni se remediaron hallazgos. E2E 97 passed/2 skips/0 failed; Chromium y Firefox stress PASS; WebKit stress FAIL por fixture denso a 2048 px y timeout de 180 s. Auditoría online fresca PASS, 0 vulnerabilidades. Gates físicos/manuales `BLOCKED`, sin waiver ni aceptación de release.
- **Repositorio:** `SalvadorAndrade/qr-studio`.
- **Rama:** `sprint/005-quality-engineering`.
- **PR activo:** [#5 — Sprint 005 — Quality Engineering](https://github.com/SalvadorAndrade/qr-studio/pull/5), hacia `main`.
- **Base autorizada:** `5a927ae3e96654a3cce8e3090681a1fcf400909f`.
- **HEAD autorizado al inicio de Feature Freeze:** `04e4f7c899ccb28bea571912a71ecb859a913e5b`.
- **Commit de la corrida completa:** `dcf56ff954ee2c3d03a29e7b601fce52fadb472d` (Run `qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9`).
- **Commit de correcciones dirigidas posteriores:** `4457baff874765ab92e9f28db0695c95fbf8310e`; este checkpoint registra el estado luego de dichas correcciones.
- **Evidencia vigente:** [Feature Freeze final QA](../evidence/sprint-005-feature-freeze-results-2026-11-30.md), [matriz de gates](../evidence/sprint-005-release-gates.md), [hardening del harness](../evidence/sprint-005-qa-harness-hardening.md).
- **Autorización:** QR-005-01 a QR-005-15; remediación QR-005-11–15, pruebas negativas, nueva corrida Docker y reporte portable saneado autorizados el 2026-11-29; DC-029 a DC-036 y CA-005-01 a CA-005-12 se mantienen. Presupuesto adicional USD 0. Sin dependencias npm nuevas ni cambios al lockfile.

## Feature Freeze — corrida completa más reciente

- Ejecución Docker única: `qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9`, commit `dcf56ff954ee2c3d03a29e7b601fce52fadb472d`, 11:29:04–11:49:18 UTC; duración 20 min 14 s; estado FAIL, exit 1.
- Las imágenes app/QA se construyeron y verificaron antes de `npm audit`. La auditoría acabó 11:31:50 UTC y tenía 17 min 28.6 s al cierre (<30 min), 0 vulnerabilidades / 295 paquetes. El gate global falló porque el paso post QA intentó abrir con `wx` los mismos logs `docker-inspect-*-image.log` del preaudit y recibió `EEXIST` antes de ejecutar Docker.
- Inspección manual posterior, read-only: ambos tags conservaron sus IDs y labels de Run ID/commit. La corrección separa `before-audit` y `after-qa`; la regresión de harness valida cuatro rutas únicas y ambos resultados. No se ejecutó una segunda batería completa.
- WebKit SVG gradiente: suite completa 27.9 s PASS; el timeout histórico de 30 s fue más corto que el fail-safe worker de 60 s. Se ajustó solamente el test a 55 s de expectativa / 65 s total; regresión dirigida posterior 1/1, 5.7 s.
- Pruebas posteriores a la corrección: lint PASS, 18/18 pruebas QA harness PASS, Node syntax check y `git diff --check` PASS; build local PASS. El estado global de aceptación permanece FAIL hasta una futura corrida completa autorizada con el arreglo integrado.
- Reporte portable privado (no versionado): `.qa-artifacts/runs/qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9/portable-review/`; HTML y verificación offline PASS. Detalles, métricas y hashes en [resultados Feature Freeze](../evidence/sprint-005-feature-freeze-results-2026-11-30.md).

## Evidencia histórica previa a Feature Freeze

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

HEAD de referencia de esta autorización: `04e4f7c899ccb28bea571912a71ecb859a913e5`. El PO autorizó exclusivamente corregir auditoría stale y el timeout WebKit, con 60 minutos totales, pruebas dirigidas y máximo una corrida completa. El timebox se completó antes del límite; no se inició otra corrida. [Contrato Feature Freeze](../evidence/sprint-005-feature-freeze.md). La revisión independiente del arquitecto sigue pendiente. No CI remoto, merge, deploy, release, Sprint 006 ni waivers.


## Última validación Docker — autorización PO 2026-11-30

HEAD revisado antes del registro: 1984547360dfbfcdd011f73c11e4ad4d78fa1c2e; PR #5 abierto. Autorizada exclusivamente una ejecución completa de validación del código vigente, sin modificaciones del producto ni del harness. Timebox total de 30 minutos de reloj desde inicio de sesión, incluyendo preflight, preparación, auditoría, ejecución, teardown y reporte. Verificar checkout limpio, sincronización fast-forward, imágenes/capas compatibles con código y lockfile, sin reconstrucción fría innecesaria ni reutilización de identidad obsoleta. Usar el comando existente `npm run qa:docker` con Node 24.22.3 y el contrato íntegro; audit online fresco después de build, nuevo Run ID, todos los pasos obligatorios y hashes, sin skips nuevos, sin relajar límites. No iniciar si no cabe razonablemente en tiempo restante; al límite detener de forma segura, preservar evidencia y limpiar solo recursos propios; cleanup y reporte mínimo si exceden, declarar exceso. No reintentos ni correcciones, incluso ante FAIL/BLOCKED. Actualizar únicamente documentación de resultados, matriz, checkpoint y PR #5; conservar evidencia histórica, publicar y verificar HEAD, reportar tiempo, commit probado, Run ID, exit code, gates, bloqueos y ruta/hash del reporte portable si generado. PASS de automatización exige contrato global exit 0; no implica aceptación del sprint ni release. CA-005-02/03/04/06/07/10 permanecen BLOCKED sin waivers. Feature Freeze, USD 0; sin dependencias, nuevas remediaciones, CI remoto, merge, despliegue, release, publicación pública ni Sprint 006.

## Resultado de la autorización de 30 minutos

La ejecución única comenzó con checkout limpio en `813610c87f53dc0219ada813de503c7260e5f7d0` y concluyó a los 23 min 24 s, dentro del límite, con exit 1. Run ID `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5`. Estrés WebKit falló con `dense-fixture-resolution-guard`: 1,600 bytes UTF-8; resolución 512 bloqueada, 1024 decodificada, 2048 falló (`2048:Error`); prueba agotó 180 s. No hubo investigación adicional, remediación ni reintento. E2E 97/2/0 y audit online PASS; estrés Chromium/Firefox PASS. La matriz completa derivada del reporte: 0 PASS, 6 FAIL, 6 BLOCKED, 0 waivers. Reporte portable real local: `.qa-artifacts/runs/qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5/portable-review/`; ver hashes en resultados Feature Freeze. Los gates físicos CA-005-02/03/04/06/07/10 siguen BLOCKED. PR #5 continúa abierto; no CI remoto, merge, despliegue ni release.
