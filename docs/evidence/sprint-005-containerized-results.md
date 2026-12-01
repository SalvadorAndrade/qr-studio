# Sprint 005 — Containerized Quality Engineering Results

**Estado de esta evidencia histórica:** esta página describe la entrega base del contenedor, no la corrida de Feature Freeze. Ver [resultados Feature Freeze 2026-11-30](sprint-005-feature-freeze-results-2026-11-30.md) para la corrida completa más reciente y la corrección post-run. Esta evidencia histórica no se usa para marcar gates actuales como PASS.

La evidencia de ejecución previa está en [QR-005-11–15](sprint-005-qa-harness-hardening.md); la corrida vigente y su reporte FAIL son `qa-20261130t112904927z-9b3b7421ea3f4c2da2660aa8462647f9`, documentados en [resultados Feature Freeze](sprint-005-feature-freeze-results-2026-11-30.md). Ninguna evidencia anterior se reutiliza como PASS de la corrida actual.

## Identidad y alcance

- Repositorio `SalvadorAndrade/qr-studio`, rama `sprint/005-quality-engineering`, PR #5 hacia `main`.
- Base autorizada: `5a927ae3e96654a3cce8e3090681a1fcf400909f`.
- Commit de la corrida final: `e90c86f40b1013a0d09bfeeb3a9347bfb50fe6e5`; el `run.json`, la cabecera del servicio app y la metadata Docker reportan ese mismo SHA.
- Presupuesto adicional: USD 0. No se instalaron dependencias npm nuevas ni se modificó el lockfile.
- No se ejecutaron CI remoto, pruebas físicas, despliegue, merge ni release.

## Estado de la corrida anterior QR-005-01 a QR-005-10

La siguiente tabla conserva la evidencia ejecutada antes de QR-005-11–15; no representa el resultado de la última corrida Docker.

| Hallazgo | Estado | Evidencia ejecutada y límite |
|---|---|---|
| QR-005-01 — preview con logo WebP | PASS | Run `20261129T191508766Z-uovtg6`; WebP sintético, payload URL de 19 bytes UTF-8 y ECC H en tres motores. La captura visible 239×239 px, rasterizaciones SVG 256/384/512/768/1024/2048 px y PNG final descargado 1024×1024 decodificaron exactamente en Chromium, Firefox y WebKit. Natural size 296×296 px, CSS 238×238; DPR 1 en Chromium/Firefox y 2 en WebKit. La observación histórica no se reprodujo después de esperar la carga/decodificación de imagen. No afirma escaneabilidad física universal. |
| QR-005-02 — auditoría online y licencias | PASS | `npm audit --json` consultó `https://registry.npmjs.org/` el 2026-11-29T17:00:05.777Z: 0 avisos en 295 dependencias y 0 paquetes con licencia no declarada en el inventario. No se ejecutó `audit fix` ni se actualizaron versiones. La lista de licencias es metadata declarada, no dictamen legal. |
| QR-005-03 — workflow manual de tres motores | PASS (revisión estática) | `.github/workflows/manual-quality.yml`, scripts y configuración Playwright revisados; instalación y comandos incluyen Chromium, Firefox y WebKit y el workflow conserva solo `workflow_dispatch`. YAML validado localmente. No se disparó CI remoto. |
| QR-005-04 — protocolo físico y accesibilidad manual | PASS (documentación) | Protocolo y plantilla cubren intentos/dispositivos, zoom real 200%, teclado/foco, lector de pantalla, `aria-live`, contraste, `prefers-reduced-motion`, Unicode/ECI, estrés y limitaciones. No se ejecutó prueba física/manual. |
| QR-005-05 — imágenes reproducibles | PASS | Se construyeron los targets app/QA con imagen oficial Node 24.22.3 fijada por digest; `npm ci` y los binarios Playwright instalados dentro de la imagen. Docker sirve el build de producción. Paquetes de sistema Debian se resuelven desde repositorio Bookworm no snapshot; se documenta como límite de reproducibilidad. |
| QR-005-06 — Compose y aislamiento | PASS | `docker compose config`, `up -d --build app`, salud, `run --rm qa` y `down` completaron. Red bridge `internal: true`, sin puertos publicados, sin segundo servidor de app y sin Docker socket/privilegios. |
| QR-005-07 — suite Playwright en Docker | PASS | Build de producción, lint, typecheck, unit tests, Axe, responsive, descargas SVG/PNG reales, decodificación exacta y regresiones ejecutados en Chromium, Firefox y WebKit. 97 passed, 2 skips de capturas duplicadas, 0 failed. Resultados por motor abajo. |
| QR-005-08 — estrés y memoria cgroup | PASS para automatización Linux; CA-005-06/07 físicos BLOCKED | Cada motor ejecutó 10 PNG de 4096 px, 5 cancelaciones/reintentos efectivos, 5 cambios en vuelo, 512/1024/2048 px y fixture denso. Los artefactos pasaron decodificación exacta; no se observaron eventos OOM. `memory.peak` no permitió reset (`EROFS`), por lo que se informa máximo muestreado por sesión y el pico cgroup de vida por separado. |
| QR-005-09 — reporte offline | PASS | Se generaron HTML, JSON y Markdown a partir de `run.json`, resultados Playwright, estrés, cgroup, audit y configuración Docker reales, incluso tras las primeras ejecuciones parciales. Se comprobó correspondencia de resumen y enlaces localmente. Los archivos pesados permanecen en `.qa-artifacts/` ignorado y no se suben al repositorio ni a Internet. |
| QR-005-10 — documentación y reproducibilidad | PASS | [Guía Docker QA](../testing/docker-qa.md) documenta comandos, versiones, digest, red, permisos, recursos, artefactos, solución de problemas y teardown. El protocolo físico se mantiene como pendiente de PO. |

### Hallazgo de contraste durante la verificación

En la corrida completa del commit `985d54b`, Axe encontró en WebKit un contraste transitorio de 1.04:1 en el botón Verify al cambiar de deshabilitado a habilitado en Email a 360 px (`#fff` sobre `#f9faff`). El fondo interpolaba durante 150 ms, aunque ambos estados finales eran legibles. En `e90c86f` se quitó solo la transición de `background-color` del CTA; siguen las transiciones de transform y sombra. El test focalizado pasó en WebKit host y dentro de Docker, y la corrida final completa en `e90c86f` pasó Axe en los tres motores. Se conserva esta secuencia para mostrar hallazgo, remediación y regresión real.

## Entorno y ejecución Docker

| Campo | Resultado real |
|---|---|
| Run ID / commit | `20261129T191508766Z-uovtg6` / `e90c86f40b1013a0d09bfeeb3a9347bfb50fe6e5`; run 19:15:08–19:31:44 UTC. |
| Host Docker | Docker Desktop 4.43.2; Engine 28.3.2; Compose 2.38.2; arquitectura arm64. |
| VM/container | LinuxKit kernel 6.10.14; Debian 12 Bookworm; cgroup v2; 10 CPU visibles y 8,218,034,176 bytes visibles en la VM. |
| Node / npm / Playwright | Node 24.22.3; npm 11.19.1; Playwright 1.65.1. |
| Motores | Chromium 159.0.8154.6; Firefox 159.0; WebKit 27.2. WebKit automatizado no representa Safari iOS. |
| Recursos Compose | app: 512 MiB, 1 CPU; qa: 5 GiB, 4 CPU, `/dev/shm` 512 MiB; muestreo cgroup solicitado 100 ms. |
| Imagen oficial base | `node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530`; manifest hijo arm64 `sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824`. |
| Compose | Build app PASS; QA exit 0; teardown PASS; red interna configurada; puertos publicados: ninguno. Image IDs app `sha256:177a1ca5471f2447023ba64267674dd0b42f39eed3f91edaa040b77aed00c2dd`; QA `sha256:b5775c395e714fb9253b2c4cf54e1d4b1bcdf3e708fce87dfdc1e35e808b3d7f`. |

La ejecución se realiza con el build de producción servido por `app`; QA accede a `http://qr-studio.test:4173` dentro de la red privada. No se inició otro servidor de aplicación en el contenedor QA.

## Pruebas automatizadas y presupuesto

| Comando / suite | Resultado final |
|---|---|
| `npm ci` de imagen | PASS, lockfile sin cambios. |
| `npm run lint` | PASS. |
| `npm run typecheck` | PASS. |
| `npm test` | PASS; 129 pruebas. |
| `npm run build` | PASS; Vite 8.4.0. |
| E2E | 97 passed, 2 skipped intencionalmente, 0 failed; 99 casos. Los skips son capturas duplicadas de escritorio/móvil en Firefox y WebKit. |
| Chromium | 33/33 pass; 0 fail; 0 skip. |
| Firefox | 32 pass; 0 fail; 1 skip. |
| WebKit | 32 pass; 0 fail; 1 skip. |
| Stress | Chromium, Firefox y WebKit PASS; 10/10 descargas de 4096 px, 5/5 cancel/retry y 5/5 cambios en vuelo por motor. |

Mediciones desde el artefacto real de producción. El presupuesto inicial aprobado compara el gzip reportado por Vite; el worker se mide con gzip nivel 9 y `mtime=0`.

| Artefacto | Bytes raw | gzip | Gate |
|---|---:|---:|---|
| JS inicial | 469,721 | 150.75 kB (Vite) / 149,010 B (gzip nivel 9 de la herramienta) | PASS; máximo 154.85 kB Vite. |
| Worker/decoder diferido | 135,633 | 48,574 B (48.57 kB) | PASS; objetivo 75 kB. |
| CSS | 54,055 | 11,070 B | Informativo. |

Las dos cifras iniciales usan métodos gzip distintos y no se mezclan para declarar el gate. No se añadió un encoder o decoder.

## Estrés y memoria Linux

Por navegador se registran 23 tiempos de exportación (10 repetidas a 4096 px, 3 resoluciones, 5 reintentos y 5 cambios en vuelo); p50/p95 se calculan sobre esos 23 intentos. Las duraciones de estrés no son SLA.

| Motor | Export 4096 (10/10) | p50 / p95 (23 exportaciones) | 512/1024/2048 | Cancel/retry | Cambios en vuelo | Memoria baseline → max muestreado → recuperación |
|---|---|---:|---|---|---|---|
| Chromium | 10 exactas | 2,177 / 2,300 ms | 3/3 exactas | 5/5 | 5/5 | 114.5 → 943.4 → 117.0 MiB |
| Firefox | 10 exactas | 2,225 / 2,324 ms | 3/3 exactas | 5/5 | 5/5 | 116.8 → 1,309.1 → 120.6 MiB |
| WebKit | 10 exactas | 5,566 / 6,112 ms | 3/3 exactas | 5/5 | 5/5 | 120.2 → 2,285.8 → 120.8 MiB |

El contenedor QA tiene límite de 5 GiB y swap permitido configurado a 5 GiB; uso de swap observado 0, contadores `oom`/`oom_kill` 0. Frecuencia solicitada 100 ms; los intervalos reales (mediana/máximo) fueron Chromium 106/119 ms, Firefox 105/117 ms y WebKit 104/188 ms. El `memory.peak` acumulado de vida fue 2,661 MiB y no es atribuible a un motor; el intento de reset falló con `EROFS`, así que la tabla muestra el máximo muestreado de `memory.current` por sesión. Puede perder picos más breves que el intervalo. El scope incluye procesos/cachés asignados al cgroup QA, excluye el servicio app, VM completa, GPU no cobrada y dispositivo móvil. No satisface los gates físicos CA-005-06/07.

El fixture de alta densidad se bloqueó a 512 px por la guarda aprobada y pasó 1024/2048 px; no hubo truncamiento ni cambio ECC silencioso. Duración de cada estrés: Chromium 48.3 s, Firefox 48.2 s y WebKit 133.9 s.

## Seguridad, privacidad y límite de evidencia

- La auditoría online no encontró avisos (0 informativos, bajos, moderados, altos o críticos). 295 paquetes declararon metadata de licencia; ninguna declaración faltante. No se actualizaron dependencias. La metadata no sustituye una revisión legal del texto de licencias.
- Los stress tests reportaron cero requests externos desde el producto en los tres motores. El contenido de las pruebas permaneció en memoria; no se observó almacenamiento en `localStorage`/`sessionStorage`.
- La solicitud autorizada al registro npm se limita al audit de metadatos de dependencias; no transmite contenido QR, logos ni fixtures.
- Los headers CSP siguen restringidos al servidor local de preview; no se configuró hosting.
- Los resultados Playwright en Linux no son evidencia de lectores de cámara, Safari iOS, Android Chrome, ECI física ni memoria total del dispositivo.

## QA Dashboard y artefactos pesados

La corrida final real (`20261129T191508766Z-uovtg6`) generó y verificó localmente:

- HTML offline: `.qa-artifacts/docker-run-20261129T191501089Z/reports/index.html`
- JSON: `.qa-artifacts/docker-run-20261129T191501089Z/reports/report.json`
- Resumen Markdown: `.qa-artifacts/docker-run-20261129T191501089Z/reports/summary.md`

El JSON registra el run, commit, comandos y salidas, matriz por motor, bundle, estrés, memoria, dependencias, gates y artefactos. El HTML es offline; no usa CDN. Logs, capturas de prueba, resultados y traces se conservan localmente bajo el mismo directorio ignorado; no se versionan binarios ni reportes voluminosos ni se publican en Internet.

## Gates físicos pendientes y waivers

CA-005-02 (inventario de navegadores físicos), CA-005-03 (lectores y seis payloads), CA-005-04 (Unicode/ECI en cámara), CA-005-06 (pico total de memoria física), CA-005-07 (repeticiones físicas) y CA-005-10 (accesibilidad manual) permanecen `BLOCKED`. Docker, Linux, Playwright y jsQR no los sustituyen. No hay `WAIVER APPROVED`; el PO debe coordinar un iPhone y un Android físicos, completar la [plantilla](../testing/sprint-005-physical-results-template.md) usando el [protocolo](../testing/sprint-005-physical-protocol.md) y decidir cualquier limitación antes del release.
