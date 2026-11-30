# QR Studio — Checklist de release candidate (S005)

**Estado actual:** los gates automatizados y los gates físicos se separan en la [matriz de gates](../evidence/sprint-005-release-gates.md). Esta lista prepara la decisión de release; no la autoriza.

## Corrida vigente QR-005-11–15

- **Ejecución Docker:** FAIL, Run ID qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b. El runner devolvió exit 1.
- **E2E:** 96 passed, 2 skips autorizados y 1 timeout WebKit en el test del SVG gradiente.
- **Audit:** npm audit consultó online y registró 0 hallazgos, pero la evidencia excedió la frescura máxima de 30 minutos durante el build frío; el gate de la corrida quedó BLOCKED.
- **Pruebas negativas:** 17/17 pasaron. Los presupuestos Vite/deferred, estrés por motor, integridad de archivos, reportes y teardown pasaron.
- **Decisión actual:** no marcar el Sprint como satisfecho ni aprobar release. Investigar el timeout WebKit y repetir una corrida completa con audit vigente.

El detalle está en [QA Harness Hardening](../evidence/sprint-005-qa-harness-hardening.md). Los checkboxes de la sección siguiente corresponden a evidencia histórica del commit e90c86f y no cambian el estado de esta corrida vigente.

## Evidencia histórica del commit e90c86f

- [x] Sprint 005 documenta la base aprobada, el build local y el presupuesto de USD 0.
- [x] Suite local de Chromium, Firefox y WebKit en `vite preview`, con versiones registradas.
- [x] Six payload builders, límites por UTF-8, capacidades ECC/modo y recuperación sin truncamiento verificados.
- [x] Artefactos SVG/PNG reales, gate fail closed, concurrencia, cancelación/reintento y privacidad probados localmente.
- [x] CSP y headers locales compatibles verificados en el preview; ningún header de producción configurado.
- [x] Docker Compose app/qa construido y ejecutado con red interna, sin puertos publicados, en imágenes no privilegiadas y con límites registrados.
- [x] `npm audit --json` online y revisión de metadata de licencias ejecutados; sin actualizaciones automáticas ni cambios al lockfile.
- [x] E2E de producción en Chromium, Firefox y WebKit, incluida Axe, descarga/decodificación exacta y regresiones responsive.
- [x] Estrés Linux por motor: 10 PNG 4096, 5 cancelaciones/reintentos efectivos, 5 cambios en vuelo y 512/1024/2048; límite cgroup descrito.
- [x] Dashboard HTML offline, JSON machine-readable y resumen Markdown generados desde archivos reales de ejecución.
- [x] Fixtures físicos, protocolo reproducible y plantilla publicados.
- [ ] Product Owner registra un iPhone físico y un Android físico modesto, incluyendo sistema, navegador y lector.
- [ ] Product Owner ejecuta y versiona matriz de detección, texto exacto observable y semántica de los seis tipos.
- [ ] Product Owner registra escaneo ASCII, acentos, CJK, emoji, gradiente, logo, transparencia, alta densidad y PNG 512/1024/2048/4096.
- [ ] Product Owner registra 10 exportaciones 4096 px, 5 cancelaciones/reintentos y 5 cambios en vuelo por dispositivo.
- [ ] Product Owner aporta metodología de memoria baseline/pico/recuperación y limita exactamente cada métrica.
- [ ] Si el pico total combinado no se puede observar, el Product Owner emite una decisión explícita antes del release.
- [ ] Revisión manual de lector de pantalla y zoom en los entornos objetivo documentada; no se infiere de Axe o WebKit automatizado.
- [ ] Riesgos y limitaciones aceptados explícitamente por el Product Owner.

## Antes de publicar un release

- [ ] Todos los gates obligatorios tienen `PASS` o `WAIVER APPROVED` explícito, con evidencia, responsable, entorno, fecha y commit.
- [ ] Ningún gate físico se considera satisfecho por Playwright, jsQR o un emulador.
- [ ] No se relajó ECC, densidad, quiet zone, resolución máxima ni gate de descarga para ocultar fallos.
- [ ] No hay regresiones de datos privados, requests externos, almacenamiento, dependencias ni licencias.
- [ ] El Product Owner aprueba la decisión de release en una autorización separada.

**No emitir un release** mientras CA-005-03/04/06/07 permanezcan bloqueados y sin una excepción explícita del Product Owner. El PR S005 no es un release ni una aceptación final del MVP.
