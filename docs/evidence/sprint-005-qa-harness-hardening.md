# Sprint 005 — QA Harness Hardening

**Estado vigente: NEEDS REVIEW.** La corrida completa más reciente ejecutó la auditoría dentro de su ventana, terminó E2E y estrés en los tres motores, y generó un reporte portable. Cerró en FAIL por una colisión `EEXIST` entre los logs de inspección pre auditoría y post QA. La colisión se corrigió y pasó la regresión de harness; no se repitió la corrida completa por el límite autorizado. Ver [resultados Feature Freeze](sprint-005-feature-freeze-results-2026-11-30.md). Gates físicos `BLOCKED`, sin waiver ni aceptación de release.

## Corrida QR-005-11–15 anterior (histórica)

El siguiente registro conserva la corrida anterior a Feature Freeze. No representa el estado automatizado más reciente.

## Identidad y estado de la corrida histórica

- Repositorio: SalvadorAndrade/qr-studio; rama autorizada: sprint/005-quality-engineering; PR activo: [#5](https://github.com/SalvadorAndrade/qr-studio/pull/5).
- Base aprobada: 5a927ae3e96654a3cce8e3090681a1fcf400909f.
- Commit limpio auditado: bd9ed783fa0c0a391e31556d887aff0207a23900.
- Run ID: qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b.
- Ejecución: 2026-11-30 01:00:19–02:06:56 UTC; 2026-11-29 19:00–20:06 CST.
- Working tree de inicio limpio; SHA-256 de package-lock.json: 0fd7c784f8c2dcf83e397b2a7ea6d8cdf0a2f12fb53207b997f013cfd14be8da.
- No se agregaron dependencias npm ni se modificó el lockfile. Sin gasto adicional.

## Corrida anterior preservada

El intento previo qa-20261130t003632037z-d0b6f35667e0435da767cfdf6e52db1f no se aceptó como corrida final: aunque el paso QA terminó con exit 0, el JSON de ejecución no persistía la verificación de hashes que el modelo del reporte requería y el reporte resultante quedó BLOCKED. El cambio de persistencia quedó en bd9ed78; este run nuevo registra evidenceHashVerification como PASS y no reutilizó ningún PASS del intento previo.

## QR-005-11–15 — intento previo a Feature Freeze (histórico)

| Hallazgo | Estado | Evidencia y limitación |
|---|---|---|
| QR-005-11 — aislamiento de ejecuciones | PASS | Run ID UUID asignado antes del preflight, directorio y proyecto Compose propios, identidad propagada al runner, imágenes, servicio app, resultados y reportes. Las pruebas negativas incluyen una corrida satisfactoria seguida por otra bloqueada; no heredó PASS y preservó las evidencias anteriores. Teardown comprobó y eliminó solo recursos del proyecto actual. |
| QR-005-12 — propagación de fallos | PASS | 17/17 pruebas negativas del Node test runner pasan: fallos de Docker/build/QA, binario ausente, timeout/abort, evidencias faltantes o alteradas, auditoría inválida/stale, presupuestos, reportes y limpieza. La ejecución Docker real devolvió exit 1 ante los gates fallidos; aun así generó reportes parciales y teardown pasó. |
| QR-005-13 — presupuestos gzip | PASS | Bundle inicial: 150.75 kB gzip reportado por Vite frente al máximo 154.85 kB. Worker/decoder diferido: 48,574 B mediante zlib nivel 9 frente al máximo 75,000 B. El gzip nivel 9 del bundle inicial es informativo. SHA-256 del dist servido y del build QA coincide: a1512765a9a63a44b5ead8a413af2a859dbde5edb2488973af6e303ee52ec90b. |
| QR-005-14 — auditoría fail closed | BLOCKED | La consulta online a registry.npmjs.org terminó correctamente con 0 hallazgos en 295 dependencias; registró metadatos de licencias y el hash del lockfile. Terminó a las 01:00:25 UTC. La imagen Playwright fría tardó 47 min 24 s y la corrida total 66 min 37 s; al validar el runner, la evidencia superaba la ventana aprobada de frescura de 30 min. El runner marcó online-dependency-audit BLOCKED y devolvió no-cero. No se interpreta como cero auditoría ni como PASS vigente. |
| QR-005-15 — integridad de evidencia | PASS para integridad; la corrida global queda FAIL | Manifiesto, commit, Run ID, imágenes, lockfile, revisión servida, hashes del dist y diez archivos principales coincidieron. La verificación de hash quedó persistida en docker-execution.json. HTML, JSON y Markdown se generaron desde el mismo modelo fallido. La copia portable coincide en identidad, estados y métricas, se saneó y abrió offline sin requests externos. |

## Ejecución automatizada real del intento histórico

Docker Engine 28.3.2, Compose 2.38.2-desktop.1, LinuxKit arm64, Debian 12, cgroup v2, Node 24.22.3, npm 11.19.1 y Playwright 1.65.1. Navegadores: Chromium 159.0.8154.6, Firefox 159.0 y WebKit 27.2. WebKit de Playwright no representa Safari iOS.

Las imágenes de app y QA fueron identificadas por el manifiesto: sha256:0ddbebd1a79bc249d2704da7e0fae3e6fc2b71a19b0b2e125dbfe280275a7cce y sha256:355142cd4d6c169bd4a236537cbe003247e19907979324f08fe146d2d03718ed. La base Node oficial está fijada por digest según la [guía Docker](../testing/docker-qa.md).

| Paso | Resultado |
|---|---|
| npm ci de imagen, lint, typecheck, 129 pruebas unitarias, build de producción | PASS |
| Pruebas negativas de harness | PASS, 17/17 |
| E2E producción: Chromium | PASS, 33/33 |
| E2E producción: Firefox | PASS, 32 passed, 1 skip autorizado |
| E2E producción: WebKit | FAIL, 31 passed, 1 failed, 1 skip autorizado |
| E2E total | 96 passed, 2 skips de capturas redundantes, 1 fallo |
| Estrés por motor | PASS en Chromium, Firefox y WebKit: diez PNG de 4096 px, cinco cancelaciones/reintentos efectivos, cinco cambios en vuelo y resoluciones 512/1024/2048; decodificación exacta y fixture denso. |
| Integridad app/QA | PASS; cuatro archivos del dist, hashes coincidentes; revisión servida y Run ID coinciden. |
| Reporte, copia portable y teardown | PASS; Compose down exitoso, sin contenedores ni red del proyecto tras teardown. |
| Resultado global | FAIL, exit 1; contrato fail closed correcto. |

El único fallo E2E fue tests/e2e/export.spec.ts, en WebKit: la comprobación del SVG gradiente para los seis payloads permaneció en “Checking the final file” y excedió 30 s; esperaba “Verified on this device”. No se aumentó el timeout ni se transformó el fallo en skip. Debe investigarse en otra ejecución autorizada.

La auditoría npm se consultó online a las 01:00:25 UTC: exit 0, 0 vulnerabilidades en todas las severidades y 295 dependencias con metadata. No se ejecutó audit fix. La evidencia quedó stale para el runner después de la compilación fría; por tanto el criterio QR-005-14 sigue bloqueado hasta obtener una corrida cuya auditoría esté vigente cuando se valide.

### Bundle y archivos servidos del intento histórico

| Medición | Observado | Límite | Estado |
|---|---:|---:|---|
| JavaScript inicial, método Vite | 150.75 kB gzip | 154.85 kB | PASS |
| Worker y decoder diferidos, zlib nivel 9 | 48,574 B | 75,000 B | PASS |
| Dist servido por app y dist QA | SHA-256 idéntico: a1512765a9a63a44b5ead8a413af2a859dbde5edb2488973af6e303ee52ec90b | igualdad exacta | PASS |

### Estrés y memoria observada del intento histórico

Cada motor completó diez exportaciones reales de 4096 px, cinco cancelaciones con reintento, cinco cambios en vuelo y exportaciones adicionales 512/1024/2048 px. Todas las salidas verificadas decodificaron exactamente. Los tiempos corresponden a esta corrida containerizada y no son SLA.

| Motor | Exportaciones repetidas 4096 | p50 / p95 (ms, 23 intentos) | Baseline | Máximo muestreado | Pico de vida cgroup | Recuperación | OOM / swap |
|---|---:|---:|---:|---:|---:|---:|---:|
| Chromium | 10/10 | 2,339 / 2,631 | 764 MiB | 1,757,388,800 B | 3,037,364,224 B | 799,784,960 B | 0 / 0 |
| Firefox | 10/10 | 2,299 / 3,268 | 763 MiB | 2,070,233,088 B | 3,037,364,224 B | 803,074,048 B | 0 / 0 |
| WebKit | 10/10 | 7,638 / 8,580 | 766 MiB | 3,093,393,408 B | 3,129,823,232 B | 804,347,904 B | 0 / 0 |

Los p50/p95 usan nearest-rank sobre 23 exportaciones por motor (10 repetidas 4096, tres resoluciones, cinco retries y cinco cambios en vuelo). El muestreo solicitado fue 100 ms; la mediana observada fue 104 ms. Se tomaron 1,079 muestras de Chromium, 1,079 de Firefox y 2,158 de WebKit. cgroup v2 no permitió reiniciar memory.peak (EROFS), por lo que máximo muestreado y pico acumulado de vida se presentan por separado. La medición cubre el cgroup QA, no el servicio app, la memoria total de Docker Desktop, GPU o un dispositivo físico; una muestra puede perder picos breves. Estos datos no satisfacen CA-005-06/07 físicos.

## Reporte portable del intento histórico para revisión privada

Los originales completos permanecen en el directorio ignorado de artefactos; no se subieron a GitHub ni a Internet. Copia portátil sintética y saneada:

- HTML autónomo: .qa-artifacts/runs/qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b/portable-review/index.html — 950,770 B; SHA-256 7335160e8de57119793b687674e4a87e471264e24f35e1561b5d766ff4903c72.
- JSON: .qa-artifacts/runs/qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b/portable-review/report.json — 174,520 B; SHA-256 13646a615f542c1f2e4f52b225d5be942082617c07c71cd2b40b017865dba357.
- Resumen Markdown: .qa-artifacts/runs/qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b/portable-review/summary.md — 1,074 B; SHA-256 8409d156842ba9fcf1e0ba3be559d4ce0d21b756561918cd0cadd33f1cad1489.
- ZIP compacto, cuatro archivos y sin trazas: .qa-artifacts/runs/qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b/portable-review.zip — 717,051 B; SHA-256 3b35c4c4bdb974f8e3b9ff6783680dc8c6589a5e4d011ad90c9d3473b64d59a5.
- SHA256SUMS dentro de portable-review enumera HTML, JSON y Markdown.

Verificación ejecutada: el HTML se abrió como file:// en Chromium con red deshabilitada, cero requests externos y cero errores de página; ocho secciones y dos capturas sintéticas embebidas. Un control adicional confirmó que Run ID, estado, bundle y matriz de gates coinciden con el modelo fuente; no se hallaron rutas locales absolutas, IP, correo, token, CDN ni assets externos. El ZIP contiene únicamente HTML, JSON, Markdown y SHA256SUMS. El Product Owner debe transferir el ZIP privadamente al arquitecto; GitHub no contiene el artefacto local.

## Matriz y pendientes del intento histórico

El reporte derivado de esta corrida marca 0 PASS, 6 FAIL, 6 BLOCKED y 0 waivers. Los FAIL automatizados son CA-005-01/05/08/09/11/12 por evidencia global fallida o incompleta; consultar HTML/JSON portable para el detalle por criterio. CA-005-02/03/04/06/07/10 permanecen BLOCKED hasta evidencia manual/física del Product Owner. La matriz versionada y el checkpoint registran por separado la corrida anterior histórica exitosa y esta nueva corrida fallida.

La actualización vigente, su auditoría fresca, corrección de rutas de log y resultado WebKit están en [resultados Feature Freeze 2026-11-30](sprint-005-feature-freeze-results-2026-11-30.md). La matriz histórica no sustituye el reporte fail closed de la única corrida completa autorizada.

No se ejecutó CI remoto, despliegue, merge, release ni Sprint 006. Los reportes no alteran el código funcional de QR Studio.
