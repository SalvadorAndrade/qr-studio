# Sprint 005 — Quality Engineering

**Estado:** APROBADO — diseño, DC-029 a DC-036, implementación y pruebas locales automatizadas autorizadas por PO el 2026-11-29. Presupuesto adicional USD 0. Ampliación Containerized Quality Engineering QR-005-01 a QR-005-10 autorizada; pruebas físicas pendientes coordinadas con PO. Merge, CI remoto, release, despliegue y S006 no autorizados.
**Base funcional:** Sprint 004 cerrado por squash PR #4 7fd8444abae65e95c13717d34e2d3e9a5d98aaba.
**Rama autorizada:** sprint/005-quality-engineering; Codex puede crearla desde main tras verificar autorización.

## GoalSpec
Preparar un release candidate verificable del MVP existente. Resolver gates acumulados S001–S004 sin ampliar funcionalidades. Distinguir pruebas automatizadas, emulación, hardware físico y evidencia pendiente. No desplegar ni iniciar S006. El release requiere aceptación independiente del PO.

## Decisiones aprobadas
- DC-029 — Matriz de navegadores: probar build de producción local en Chromium, Firefox y WebKit Playwright (versiones reales registradas); WebKit automatizado no equivale a Safari iOS. Probar Safari macOS/iOS y Chrome Android físicos disponibles, registrando modelo, SO, versión y APIs (Worker, OffscreenCanvas, ImageBitmap, download). No prometer soporte universal; fallos críticos bloquean release para plataformas declaradas. Descarga y gate intactos; fallback requiere decisión si altera arquitectura.
- DC-030 — Interoperabilidad física y ECI: matriz de seis payloads sintéticos, ASCII/acentos/CJK/emoji, delimitadores Wi-Fi/vCard, presets, ECC, logo permitido, transparencia sobre blanco y QR denso. Probar cámara/lector nativo iOS y Android, distinguir detección, texto exacto cuando observable y acción semántica (no enviar correos, llamar, conectar ni importar datos reales). Registrar lector/versión, pantalla/impresión, tamaño y resultado por caso; no asumir que todo lector interpreta todo formato. Evaluar ausencia de ECI de qrcode y documentar decisión basada en resultados. Si Unicode falla, no cambiar encoder ni introducir ECI o dependencia sin aprobación; proponer limitación explícita o remediación. No confundir jsQR con evidencia física.
- DC-031 — Límites preventivos: medir payload UTF-8 y capacidad real del encoder por ECC y modo; no usar límite único de caracteres como equivalencia de bytes. Proponer umbrales conservadores de entrada/bytes y densidad basados en mediciones, limitar antes de operaciones costosas, errores por campo y recuperación, sin truncar datos ni cambiar ECC en silencio. Probar frontera y Unicode, paste grande, cambio ECC, logo y payload denso. Si reduce capacidad previamente aprobada de forma material, solicitar autorización antes de aplicar.
- DC-032 — Memoria y estabilidad física (gate obligatorio previamente aprobado): medir baseline, pico y recuperación con herramienta nativa/DevTools/profiler disponible en dispositivos físicos, distinguir proceso renderer/worker, memoria JS, canvas/GPU y RSS; documentar qué se incluye, frecuencia de muestreo, unidades, dispositivos y limitaciones. No sumar métricas solapadas ni sustituir pico total por RGBA 64 MiB. Probar 512/1024/2048/4096 y fixture denso; mínimo aprobado de 10 exportaciones sucesivas a 4096, 5 cancelaciones/reintentos, y 5 alternancias de formato/diseño en vuelo por dispositivo; guardar tiempos p50/p95 descriptivos y trazas de memoria si disponibles, sin datos reales. No cierres, recargas inesperadas, descargas obsoletas ni crecimiento sostenido inexplicado tras reposo. Si pico combinado no observable, registrar medición parcial y solicitar aceptación explícita antes de release. Si 4096 inestable, proponer reducción explícita de máximo o estrategia segura; no downsampling ni reducción silenciosa. Hardware mínimo requerido: un iPhone y un Android físico modesto, no emulador; disponibilidad depende del PO.
- DC-033 — Recuperación y rendimiento: probar preparación gráfica no abortable que no resuelve, timeout, cancelación/reintentos y mensajes de recuperación (incluido recargar si imprescindible). No abrir nuevas preparaciones pesadas mientras otra sigue pendiente ni relajar fail closed. Medir build producción, edición y exportación representativa, long tasks cuando observable, tiempos por fase y memoria. Conservar presupuestos inicial 154.85 kB gzip Vite y lazy 75 kB gzip zlib nivel 9; cualquier excepción requiere PO. Objetivos de latencia solo tras baseline físico; no inventar SLA.
- DC-034 — Seguridad/privacidad: revisar amenazas y límites, fuzz/casos adversariales sintéticos (SVG/archivo raster inválido, dimensiones, Unicode, URIs, escape, XSS, límites, URLs Blob), verificar ausencia de requests externos y almacenamiento en flujos observados. Auditar dependencias y licencias con resultados fechados, online si autorizado y disponible, offline explícito si no. Preparar y probar localmente propuesta de CSP/headers compatible con worker/blob/data, sin debilitar por comodidad; no configurar hosting aún. Ninguna dependencia nueva ni modificación de ADR aceptado sin aprobación.
- DC-035 — Accesibilidad y UX final: Axe y navegación teclado, foco/aria-live, reduced-motion, zoom 200%, contraste y 360/768/1440; prueba manual de lector de pantalla si disponible, registrar limitación si no. Revisión visual y funcional en hardware, errores recuperables y advertencias de memoria; correcciones acotadas a calidad, no rediseño. Capturas reales solo cuando afectadas.
- DC-036 — Gobernanza release candidate: matriz de gates con estado PASS/FAIL/BLOCKED/WAIVER APPROVED, dueño, evidencia, entorno, fecha y referencia commit; toda excepción nueva requiere PO explícito y alcance/impacto. No aceptar gates físicos por reporte de emulación. Preparar checklist/handoff S006, no despliegue ni Portfolio Showcase. Mantener CI remoto manual no autorizado; comandos locales y artefactos versionados. Presupuesto adicional aprobado USD 0, no comprar dispositivos, servicios ni minutos CI; si falta hardware, reportar BLOCKED y pedir intervención PO.

## Bloques de trabajo
T1. Recuperar contexto, inventariar entornos/hardware y preparar matriz de casos sintéticos y protocolo de medición; fijar baseline y documentar disponibilidad. No declarar dispositivos inexistentes.
T2. Automatizar regresiones en build producción Chromium/Firefox/WebKit; comprobar Worker, import lazy, export real, privacidad, errores y recuperación; reportar navegadores no disponibles.
T3. Límites preventivos y robustez de payload/recursos; implementar solo cambios compatibles aprobados, medir y solicitar decisión si cambia alcance.
T4. Pruebas físicas coordinadas con PO: lectores iOS/Android, semántica, ECI, rendimiento, memoria y estabilidad; entregar instrucciones y plantilla reproducibles. Codex registra evidencia aportada, no simula ejecución física. Si hardware no disponible, mantener gates bloqueados.
T5. Seguridad, dependencias/licencias, CSP/headers local, accesibilidad manual/automatizada y revisión UX; remediar defectos del scope sin agregar features.
T6. Batería final npm ci/lint/typecheck/unit/build/E2E, audit con modalidad real, diff check origin/main...HEAD tras versionar evidencia; métricas, capturas pertinentes, matriz y checklist release. No CI remoto.
T7. Publicar PR, resultados y checkpoint con estados de gates, decisiones pendientes y evidencia verificable; no merge ni S006 sin autorización.

## Criterios de aceptación aprobados
| ID | Criterio |
|---|---|
| CA-005-01 | Regresión completa de seis payloads, editor y SVG/PNG, gate fail closed y privacidad en build de producción. |
| CA-005-02 | Chromium/Firefox/WebKit automatizados y navegadores físicos declarados, con versiones y limitaciones; descargas reales o bloqueos documentados. |
| CA-005-03 | Matriz física iOS/Android de seis payloads con detección, exactitud observable y semántica; resultados y evidencias reales. |
| CA-005-04 | Unicode/ECI evaluado con evidencia física y decisión explícita sobre compatibilidad; no promesa universal. |
| CA-005-05 | Guardas preventivas de entrada/capacidad verificadas, errores recuperables sin truncamiento ni cambios silenciosos. |
| CA-005-06 | Pico de memoria física medido con alcance/metodología y limitaciones, o excepción explícita PO antes de release; RGBA no sustituye total. |
| CA-005-07 | Estabilidad física de exportaciones repetidas y cancelación/reintento, incluyendo 4096 y denso; ausencia de cierres, stale downloads y crecimiento sostenido inexplicado. |
| CA-005-08 | Recuperación de timeout/preparación no abortable y concurrencia segura; métricas de latencia/recursos y presupuestos inicial/lazy. |
| CA-005-09 | Seguridad, privacidad y dependencias/licencias revisadas, ataques sintéticos y CSP/headers locales; hallazgos críticos resueltos. |
| CA-005-10 | Accesibilidad, responsive, zoom, teclado y estados de error; revisión visual y límites de pruebas manuales. |
| CA-005-11 | Batería local final, diff check, métricas y evidencias reproducibles con distinción ejecutado/reportado/pendiente. |
| CA-005-12 | Matriz release completa, bloqueos/waivers explícitos, checklist y checkpoint publicados; PO decide aceptación. |

## Fuera de alcance
Nuevos tipos, estilos, formatos, backend, telemetría, persistencia, sustitución de motor, nuevas dependencias sin aprobación, compra de hardware/servicios, CI remoto, despliegue, Portfolio Showcase y S006. No extender la autorización fuera de S005.

## Gate de release
CA-005-03/04/06/07 no se consideran aprobados por pruebas headless. Si falta dispositivo físico, métrica o compatibilidad requerida, estado BLOCKED hasta evidencia o decisión expresa del PO sobre alcance/limitación. Una aceptación de sprint no autoriza release automáticamente. Presupuesto adicional USD 0 aprobado; disponibilidad de hardware aún por confirmar con PO. El objetivo de entrevista no justifica ocultar fallos.

## Entrega
Codex recupera main/checkpoint, verifica autorización y crea rama autorizada y ejecuta T1–T7. Publicar docs/evidence/sprint-005-results.md, matriz de gates, protocolo físico y resultados aportados, checklist release, checkpoint y PR. Reportar estado, PR, HEAD, bloqueos y acciones humanas pendientes. No merge, CI remoto, despliegue ni S006.

## Autorización PO — 2026-11-29

El propietario aprueba diseño, DC-029 a DC-036, CA-005-01 a CA-005-12 y T1–T7 bajo presupuesto adicional USD 0. Autoriza implementación y pruebas locales automatizadas, incluida preparación de protocolo físico reproducible; las pruebas físicas se coordinarán con el PO, sin suplantar evidencia ni asumir disponibilidad de dispositivos. Completar automatización y publicar PR con matriz de gates, protocolo, fixtures y acciones humanas pendientes aunque los gates físicos sigan BLOCKED. No declarar release candidate aceptado ni gates físicos PASS antes de evidencia real; toda excepción requiere decisión explícita del PO. Mantener límites de alcance, dependencias, arquitectura, privacidad y presupuestos. No merge, CI remoto, compras, despliegue, release ni S006. No publicar servidor de pruebas en Internet; cualquier acceso físico desde LAN debe coordinarse con PO, usando únicamente fixtures sintéticos.

## Ampliación autorizada — Containerized Quality Engineering

El PO autoriza QR-005-01 a QR-005-10 con presupuesto adicional USD 0. Ver [especificación y criterios de ampliación](sprint-005-containerized-quality-engineering.md). Mantener DC-029–DC-036, CA-005-01–12 y gates físicos sin waivers. PR #5 existente, sin merge, CI remoto, exposición pública, release, deploy ni S006. La autorización abarca implementación y ejecución Docker en entorno local/aislado disponible, no provisionamiento ni acceso a VPS no autorizado.
