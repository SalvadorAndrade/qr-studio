# Sprint 005 — Containerized Quality Engineering

**Estado:** APROBADO por PO el 2026-11-29. Ampliación acotada del Sprint 005, no sprint nuevo.
**Repositorio:** SalvadorAndrade/qr-studio. **Rama:** sprint/005-quality-engineering. **PR:** #5 abierto.
**HEAD revisado antes de autorización:** 2b2599b158932671a0e345a1d98f7f9b03d20c65.
**Base main:** 5a927ae3e96654a3cce8e3090681a1fcf400909f.
**Presupuesto adicional:** USD 0.

## GoalSpec
Proporcionar un entorno Linux reproducible de auditoría del build de producción, independiente del equipo de desarrollo, con Docker Compose, Playwright, regresiones, estrés, medición de memoria observable y evidencia HTML/JSON/Markdown. Resolver los cuatro hallazgos iniciales sin ampliar funciones del producto. Conservar arquitectura cliente-first, DC-029–DC-036, CA-005-01–12, ADR-0004/5/6, encoder/decoder, presupuesto inicial 154.85 kB gzip Vite y lazy 75 kB gzip zlib nivel 9. No sustituir hardware físico con Linux/emulación.

## Hallazgos y criterios de aceptación de la ampliación

### QR-005-01 — Escaneabilidad del preview con logo (media)
Reproducir la observación de sprint-005-results.md con fixture WebP sintético, diseño/ECC/tamaño y escala exactos. Comparar preview realmente visible (captura del elemento QR, sin alterar geometría), rasterización vectorial directa a escalas controladas y archivo PNG descargado; registrar payload exacto jsQR, tamaños, navegador/DPR, contraste, geometría/quiet zone y resultados repetidos. Distinguir error de rasterización del test de defecto visual real. Corregir únicamente defecto reproducible, sin relajar guardas ni alterar diseño/ECC silenciosamente. Si persiste fallo en preview representativo, registrar FAIL/BLOCKED y solicitar decisión, no ocultarlo porque PNG pase. Mantener gate físico.

### QR-005-02 — Auditoría actualizada (media)
Autoriza consulta gratuita del registro npm para npm audit online con fecha, versión, modalidad y resultado, sin enviar payloads, fixtures, secretos ni imágenes; solo metadatos normales de dependencias. Si no hay red/registro, documentar offline y dejar auditoría actualizada BLOCKED. Distinguir severidades y dependencias runtime/dev, no ejecutar audit fix ni actualizar dependencias sin aprobación. Revisar licencias y origen de imágenes base y herramientas; sin servicio pagado. Hallazgos altos/críticos requieren revisión, no waiver implícito.

### QR-005-03 — Coherencia CI multinavegador (media)
Inspeccionar .github/workflows/manual-quality.yml, package.json y Playwright config; adaptar instalación de Chromium/Firefox/WebKit y artefactos si necesario, mantener workflow exclusivamente manual y no dispararlo. Validar YAML y coherencia de comandos localmente; no afirmar CI remoto probado. No introducir triggers push/PR/schedule, runners externos ni consumo de minutos.

### QR-005-04 — Protocolo físico y accesibilidad (baja)
Completar plantilla y protocolo CA-005-10 con zoom real 200% escritorio, lector de pantalla (VoiceOver/TalkBack o disponible), teclado/foco, aria-live, contraste, reduced-motion, resultados, dispositivo, fecha, versión, evidencia y limitaciones. Añadir identificación inequívoca por intento/dispositivo para estrés físico y aclarar que 512 px puede estar bloqueado legítimamente para QR denso. No ejecutar ni declarar pruebas físicas.

### QR-005-05 — Imágenes Docker reproducibles
Dockerfile multi-stage para compilar build estático y servirlo localmente con headers equivalentes a preview; Dockerfile.qa o target separado con Node compatible engines (24.22.3 a <25), npm 11, lockfile npm ci y Playwright 1.65.1 con tres binarios compatibles. Verificar disponibilidad real de imágenes/tags y arquitectura antes de fijar; registrar digests, versión SO/Node/npm/browser, plataforma y estrategia de cache. Si imagen oficial incompatible con Node, usar base compatible e instalar navegadores/deps mediante procedimiento reproducible, sin cambiar package-lock. No afirmar tags inexistentes; fallback documentado o BLOCKED. .dockerignore excluye .git, node_modules, dist local, secretos, datos y resultados voluminosos. Ejecutar no root cuando viable, no privileged, no Docker socket, no secretos ni host mounts innecesarios; justificar sandbox y permisos mínimos. Verificar build limpio desde checkout y que el app container sirve artefacto real de producción, no dev/HMR. No agregar dependencias npm ni backend.

### QR-005-06 — Compose y red privada
compose.yaml con servicios app y qa separados, healthcheck y red aislada; QA usa DNS de servicio (ej. http://app:4173), no localhost del runner. Sin puerto publicado por defecto; perfil/override opcional de inspección solo bind 127.0.0.1, sin LAN/publicación automática. Sin túneles, acceso a VPS no autorizado ni provisionamiento. Aislar egress durante tests si viable tras build/instalación; comprobar requests a origen app (incluidos Worker) y cero externos en flujos. Límites de CPU/RAM y /dev/shm configurables y registrados; ejecutar serialmente, no ipc host por defecto. Healthcheck, timeout, exit codes, teardown de recursos propios sin borrar volúmenes ajenos. Verificar docker compose config y arranque real. Comandos objetivo: docker compose up -d --build app; docker compose run --rm qa; docker compose down. Documentar comandos exactos verificados.

### QR-005-07 — Ejecución Playwright dentro de Docker
Parametrizar baseURL, origen esperado, puerto y webServer en modo Compose, manteniendo flujo macOS local vigente y evitando arrancar segundo preview. Adaptar assertions de privacidad/CSP al origen configurado sin permitir cualquier origen. Unit/lint/typecheck/build y E2E Chromium/Firefox/WebKit sobre el build servido, un worker por defecto. Descargas reales, jsQR exacto, seis payloads, transparencia, logo, denso, cancelación, errores, Axe y responsive; reportar enumerados/passed/failed/skipped por motor, capturas omitidas justificadas. Artifacts persistentes con permisos de usuario y salida no cero ante fallo; no convertir skip/no ejecución en PASS. Docker evidence requiere ejecución real; si no hay daemon o red disponible, mantener BLOCKED, entregar config y comandos, no instalar Docker con privilegios por cuenta propia.

### QR-005-08 — Estrés y memoria Linux instrumentada
Suite separada, serial y reproducible por motor: mínimo 10 exportaciones reales 4096, 5 cancelaciones/reintentos efectivos y 5 cambios en vuelo, más resoluciones 512/1024/2048 y fixture denso. Distinguir intentos que terminaron antes de cancelar; no contarlos como cancelación. Verificar archivo final y ausencia de descargas obsoletas; no downsampling. Medir tiempos por intento/fase, p50/p95 con método y n, baseline tras reposo, pico observado y recuperación tras 60 s. Preferir cgroup v2 memory.current/memory.peak/memory.events y muestreo periódico (objetivo <=100 ms si viable) en contenedor QA aislado; fallback explícito v1/procesos con alcance/limitaciones. Registrar límites, swap, OOM, navegador/renderer/worker cuando separables, recursos host, arquitectura, /dev/shm y frecuencia real; no sumar RSS solapados ni presentar cgroup peak como memoria exclusiva de página o GPU. Reiniciar contenedor entre motores para atribución cuando sea viable; distinguir pico de vida del contenedor de pico de sesión. Sin cierres, recargas, archivos obsoletos ni crecimiento sostenido inexplicado; reportar FAIL/BLOCKED si recursos insuficientes. No convertir evidencia Linux en CA-005-06/07 físico. Sin SLA ni nuevos umbrales universales.

### QR-005-09 — Reporte HTML consolidado
Generar reporte navegable offline desde resultados reales de una ejecución, JSON machine-readable y resumen Markdown, con identidad commit/working tree, timestamp, entorno/digests/recursos, comandos/exit codes, unit/E2E/estrés/memoria, seguridad, bundle, gates, limitaciones, capturas y enlaces relativos a trazas/videos de fallos y evidencias. Usar reporter Playwright HTML y consolidación propia con scripts existentes/Node o shell; sin dependencias nuevas ni CDN. Escapar contenido dinámico, no insertar payloads reales ni secretos. Separar histórico macOS de ejecución Linux; gates físicos BLOCKED hasta evidencia. Registrar run ID; no hardcodear cifras ni publicar datos inventados. Reporte debe generarse también ante fallo parcial y marcar no ejecutado. Mantener reportes pesados, vídeos, traces y dist fuera de Git; conservar resumen versionado y capturas selectas sintéticas; indicar ubicación y transferencia privada de artefactos, sin publicar servicio. Verificar enlaces locales, abrir reporte y comprobar correspondencia con JSON. No crear dashboard runtime del producto.

### QR-005-10 — Documentación y reproducibilidad
docs/testing/docker-qa.md con prerequisitos, comandos exactos, arquitectura, perfiles, versiones/digests, límites recursos, coste USD 0, seguridad, ejecución limpia, artefactos, troubleshooting, teardown y uso remoto futuro en host previamente autorizado (SSH/loopback, sin exposición pública). Scripts de auditoría/estrés/métricas con exit codes y sin operaciones destructivas globales. Documentar diferencias macOS/Linux ARM64/AMD64, qué queda pendiente y cómo otro agente reproduce sin depender de la Mac original. No afirmar disponibilidad de VPS ni iniciar infraestructura.

## Entrega
Actualizar resultados S005, matriz de gates, checklist, checkpoint y PR #5; añadir evidencia de ampliación por ID con PASS/FAIL/BLOCKED y referencia commit. Registrar pruebas realmente ejecutadas, resultados y cambios funcionales si los hay; repetir batería local y diff check final tras versionar evidencia. Reporte HTML/JSON/Markdown generado desde ejecución real, ruta verificable; capturas pertinentes. Mantener seis gates físicos/manuales pendientes CA-005-02/03/04/06/07/10 sin waiver. Si no hay Docker disponible, publicar implementación y validaciones posibles, indicar comandos no ejecutados y bloqueo exacto. No merge, CI remoto, deploy, release, S006, SpecForge ni publicación de reportes/servidor en Internet.

## Límites de autorización
Descargas gratuitas de imágenes oficiales y binarios de navegador, instalación aislada de dependencias existentes y consulta npm audit online autorizadas dentro de USD 0; no instalación privilegiada, compra, cambio de dependencias, acceso a infraestructura externa no autorizada ni modificación de ADR aceptados. El PO autoriza la ampliación, no la aceptación de nuevos riesgos ni la sustitución de gates físicos.

## Remediación del QA harness autorizada — 2026-11-29

PO autoriza QR-005-11 a QR-005-15, pruebas negativas del runner, nueva corrida Docker y copia portable saneada del HTML para revisión privada. Ver [especificación de remediación](../../evidence/sprint-005-qa-harness-review.md). Mantener presupuesto USD 0, PR #5 abierto, sin waivers, CI remoto, merge, despliegue, release ni S006. Resultados QR-005-01–10 reportados no constituyen aceptación independiente; seguridad, reporte y trazabilidad sujetos a remediación.

## Feature Freeze — autorización PO 2026-11-30

Exclusivamente corrección de audit stale (QR-005-14) y timeout WebKit SVG gradiente. Ver [contrato de cierre](../../evidence/sprint-005-feature-freeze.md). Timebox total 60 minutos, pruebas dirigidas primero y máximo una corrida completa final; no ampliar alcance ni reintentar automáticamente. Presupuesto USD 0, gates físicos obligatorios, PR #5 abierto; sin merge, CI remoto, deploy, release ni S006.


## Cierre de alcance de portafolio

PO aprobó el cierre con limitaciones y squash merge PR #5 el 2026-11-30; ver [decisión de aceptación](../../evidence/sprint-005-portfolio-acceptance.md). No cambia resultados de pruebas ni habilita release de producción.
