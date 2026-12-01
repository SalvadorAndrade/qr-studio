# Sprint 005 — Feature Freeze final QA results

**Estado: NEEDS REVIEW.** La validación Docker autorizada más reciente terminó FAIL, exit 1, por el gate de fixture denso en estrés WebKit; no se repitió. Los seis gates físicos siguen `BLOCKED`, sin waiver.

## Validación final autorizada — 2026-11-30

- Run ID: `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5`; commit probado y HEAD autorizado al inicio: `813610c87f53dc0219ada813de503c7260e5f7d0`. Checkout limpio; tiempo total 23 min 24 s (15:41:22–16:04:46 UTC); `npm run qa:docker` terminó con exit code 1. No se ejecutó otra corrida.
- Auditoría online, posterior a construir/verificar imágenes: PASS, 295 paquetes, 0 vulnerabilidades, 0 licencias sin declarar; Node 24.22.3/npm 11.19.1; SHA-256 lockfile `0fd7c784f8c2dcf83e397b2a7ea6d8cdf0a2f12fb53207b997f013cfd14be8da`.
- Instalación, lint, typecheck, unit tests, build, pruebas negativas del harness, integridad del build servido, audit y E2E pasan. E2E: 97 passed, 2 skips autorizados, 0 failed. Chromium 159.0.8154.6, Firefox 159.0 y WebKit 27.2. Presupuesto inicial Vite 150.75 kB gzip (límite 154.85); diferido 48,574 B gzip nivel 9 (límite 75,000); ambos PASS.
- Estrés Chromium y Firefox PASS: por motor 10 exportaciones 4096 px, 5 cancelaciones/reintentos y 5 cambios en vuelo; fixtures densos y descargas exactas pasaron. Estrés WebKit FAIL: la prueba alcanzó su timeout de 180 s. La evidencia reporta `dense-fixture-resolution-guard`: fixture UTF-8 1,600 B, versión 40; bloqueo a 512 px correcto, verificación 1024 PASS y 2048 FAIL (`2048:Error`). No se investigó ni corrigió la causa, conforme a la autorización de solo ejecutar y reportar.
- Resultado del runner: 0 PASS, 6 FAIL, 6 BLOCKED, 0 waivers. Los seis gates físicos permanecen BLOCKED. Docker Compose terminó con recursos propios detenidos; sin CI remoto, merge, despliegue, release ni Sprint 006.
- Reporte portable real (local, ignorado por Git): `.qa-artifacts/runs/qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5/portable-review/`. HTML 909,266 B, SHA-256 `fa530ab765b337e9ef57d9fa1b021a0ffe05bcd26a6c678f1f037b9e1c446da4`; JSON 174,443 B, SHA-256 `9d7cb66e26e462ee0eccfde067777d3ac3ad689d8d1c62761ce3b7f7ee1d7dea`; Markdown 1,074 B, SHA-256 `dc84a514d173f575105b9c121bc09ec154e057cb68075b89fbe36deb44fa9f2c`. HTML offline pasó inspección; 2 capturas sintéticas. El reporte conserva los fallos y no se publicó como artefacto público.

## Identidad y alcance

- Repositorio: `SalvadorAndrade/qr-studio`; rama `sprint/005-quality-engineering`; PR [#5](https://github.com/SalvadorAndrade/qr-studio/pull/5).
- HEAD autorizado al inicio: `04e4f7c899ccb28bea571912a71ecb859a913e5b`.
- Base Sprint 005: `5a927ae3e96654a3cce8e3090681a1fcf400909f`.
- Commit de la corrida completa (antes del arreglo de colisión): `dcf56ff954ee2c3d03a29e7b601fce52fadb472d`.
- Commit con las regresiones remediadas: `4457baff874765ab92e9f28db0695c95fbf8310e`.
- Run ID: `qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9`.
- Presupuesto: USD 0. Sin dependencias npm nuevas ni modificación de `package-lock.json`.
- No se ejecutó CI remoto, merge, despliegue, release ni Sprint 006.

## Corrida completa ejecutada

Comando: `fnm exec --using=24.22.3 npm run qa:docker`.

| Fase | Evidencia ejecutada | Resultado |
|---|---|---|
| Preflight / aislamiento | Run ID y directorio exclusivos; Docker 28.3.2, Compose 2.38.2-desktop.1, LinuxKit arm64, cgroup v2. | PASS |
| Preparación | App image build 12.988 s; QA image build 145.996 s; Playwright 1.65.1. | PASS |
| Inspección previa a auditoría | IDs/labels de ambas imágenes coincidieron con Run ID y commit. | PASS |
| Auditoría online | `registry.npmjs.org`, 11:31:45.861–11:31:50.292 UTC; 295 paquetes, 0 vulnerabilidades, 0 licencias sin declarar; lockfile SHA-256 `0fd7c784f8c2dcf83e397b2a7ea6d8cdf0a2f12fb53207b997f013cfd14be8da`. La evidencia tenía 17 min 28.6 s al cierre, dentro de los 30 min. | PASS |
| QA container | `npm ci`, lint, typecheck, pruebas unitarias, presupuestos, E2E, estrés, privacidad y métricas. | PASS en sus pasos individuales |
| E2E de producción | Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2; 97 passed, 2 skips autorizados, 0 failed. El test SVG gradiente WebKit para seis payloads completó en 27.9 s. | PASS |
| Estrés | Cada motor: 10 descargas PNG de 4096 px, 5 cancelaciones/reintentos, 5 cambios en vuelo y exportaciones 512/1024/2048; artefactos decodificados exactamente. | PASS |
| Revalidación post QA de imágenes | El runner intentó volver a crear `docker-inspect-app-image.log` y `docker-inspect-qa-image.log`, ya usados por la inspección pre auditoría. `runProcess` abre logs con `wx`, devolvió `EEXIST` antes de ejecutar el comando. | FAIL fail closed |
| Manifiesto / audit / evidencias / teardown | Hash del audit, manifiesto del runner, dist servido, evidencia principal y cleanup Compose verificados. | PASS |
| Resultado global del run | `failed`; salida host 1. El reporte marca 0 PASS, 6 FAIL, 6 BLOCKED, 0 waivers. | FAIL |

La falla fue de identidad de la evidencia de inspección, no una discrepancia observada entre imágenes. Las inspecciones previas registraron app `sha256:3ecbceecae0e91eece0f18bb423860af4306dffa75a52571dab103636813daad` y QA `sha256:b0d8c8f61f3556c4f194318b9bee8b75d040a7ffaf81fd1c6e3d2074d212eb56`, con las etiquetas de Run ID y commit esperados. Tras el teardown, una inspección directa read-only volvió a obtener los mismos IDs y etiquetas. La comprobación post QA del runner no llegó a ejecutar Docker porque falló al abrir el log exclusivo; por eso la corrida permanece FAIL y no se reescriben los reportes generados.

## Correcciones autorizadas y regresiones

### Auditoría fresca e identidad de imágenes

El flujo ahora conserva nombres de evidencia por etapa (`before-audit` y `after-qa`), compara los IDs/labels posteriores con los verificados antes de la auditoría y agrega la condición final usando los pasos post QA. La regresión de harness exige cuatro rutas de log distintas y estado PASS para ambas inspecciones posteriores. Esto corrige el `EEXIST` reproducido. `npm run test:qa-harness` pasó 18/18; una prueba de orden existente cubre build → inspección → auditoría → runner y las rutas exclusivas.

La auditoría online y su frescura sí pasaron en la corrida registrada. La integración corregida todavía requiere una corrida Docker completa posterior para cambiar el estado del contrato global; no se hizo porque el límite permite como máximo una.

### Timeout WebKit del SVG gradiente

El artefacto histórico de Playwright mostró `Test timeout of 30000ms exceeded` en `tests/e2e/export.spec.ts`, mientras el estado seguía en “Checking the final file”. El límite del test y de su expectativa era 30 s, menor que el fail-safe de 60 s del export worker. Se ajustó exclusivamente ese test: expectativa de 55 s y timeout total de 65 s. No se cambió el timeout de producción ni los demás tests.

Evidencia del caso: el run histórico falló a los 34.191 s; el replay dirigido anterior pasó en 28.0 s; el caso pasó en la corrida completa en 27.9 s; y la regresión focalizada sobre el cambio pasó en WebKit en 5.7 s (1/1). La suite completa no se repitió.

## Bundle, estrés y memoria

- JavaScript inicial, gzip Vite: 150.75 kB / máximo 154.85 kB — PASS.
- Worker + decoder diferido, zlib nivel 9: 48,574 B / máximo 75,000 B — PASS.
- SHA-256 del dist servido y del dist QA: `a1512765a9a63a44b5ead8a413af2a859dbde5edb2488973af6e303ee52ec90b` — iguales.
- Duración de estrés: Chromium 48.602 s, Firefox 50.094 s, WebKit 147.691 s; todos los casos pasaron.
- Pico muestreado de memoria cgroup: Chromium 1,366,401,024 B; Firefox 1,724,862,464 B; WebKit 3,070,992,384 B. Recuperación observada: 505,999,360 B; 518,295,552 B; 519,196,672 B, respectivamente. OOM/OOM-kill/swap observados: 0/0/0.
- El muestreo fue solicitado a 100 ms (mediana observada 105 ms). `memory.peak` no se pudo resetear (`EROFS`); el pico de vida del cgroup compartido fue 3,246,411,776 B. Incluye el cgroup QA, no la memoria total de Docker Desktop ni la de un iPhone/Android físico.

## Reporte portable privado

El reporte derivado del único run está preservado y no se editó para reflejar cambios posteriores. HTML autónomo y revisión offline pasaron; incluye 2 capturas sintéticas, no usa CDN ni tiene enlaces rotos.

- Directorio: `.qa-artifacts/runs/qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9/portable-review/`
- HTML: `index.html`, 947,677 B; SHA-256 `4f59a48ec3a80f9dc402d59c8e6e2ba342b2ac07b22bf6014f94458d7b18686f`.
- JSON: `report.json`, 170,926 B; SHA-256 `11931651f2d4ce67bad70f1baa8d40f4a670f101668c6f548753cda49f9d838f`.
- Markdown: `summary.md`, 1,074 B; SHA-256 `31d9210d6df8bcedaac9149c4dac94518ae53659692a94dcbc8f96e7e9afd42c`.
- `SHA256SUMS` está en el directorio. No se creó ZIP. Artefactos ignorados, conservados localmente y no publicados en Internet ni versionados.

## Estado de aceptación y pendientes

La matriz de la corrida completa permanece en 0 PASS / 6 FAIL / 6 BLOCKED / 0 WAIVER APPROVED por el contrato global de imágenes. Las verificaciones locales posteriores pasan, pero no sustituyen una nueva corrida Docker del código corregido. CA-005-02/03/04/06/07/10 siguen `BLOCKED` hasta la evidencia física/manual; no hay waivers.

Pendiente antes de reevaluar el release candidate: ejecutar una futura corrida Docker completa autorizada para confirmar el gate global con rutas de logs separadas, luego reconciliar la matriz desde su reporte real. No se debe reutilizar el reporte FAIL de este run como PASS.

### Tiempo consumido

Inicio del timebox: 2026-11-30 11:14:32 UTC. Duraciones observadas por fase:

| Fase | Intervalo UTC | Duración |
|---|---|---:|
| Recuperación, fetch/pull, identidad y lectura de documentos | 11:14:32–11:15:07 | 0 min 35 s |
| Corrección de orden audit/images, 18 regresiones, lint y commit | 11:15:07–11:24:01 | 8 min 54 s |
| Build de imágenes verificadas y replay WebKit dirigido | 11:24:01–11:29:04 | 5 min 03 s |
| Única corrida Docker completa | 11:29:04–11:49:18 | 20 min 14 s |
| Diagnóstico EEXIST, corrección, regresiones dirigidas, documentación, PR y publicación/verificación remota | 11:49:18–12:07 aprox. | ≈18 min |
| **Total** | **11:14:32–12:07 aprox.** | **≈53 min; dentro del límite de 60 min** |
