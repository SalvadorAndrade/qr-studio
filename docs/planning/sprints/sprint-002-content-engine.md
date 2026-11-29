# Sprint 002 — QR Content Engine

**Estado:** CERRADO — aceptado por PO y fusionado mediante squash PR #2 el 2026-11-28.
**Base funcional:** Sprint 001 cerrado mediante PR #1, squash edb0afb7caff1c2948263b72450ccace08300548.
**Rama autorizada:** sprint/002-content-engine. Codex puede crearla desde main tras verificar el commit de autorización.

## GoalSpec
Completar los seis tipos de QR estáticos del MVP con formularios tipados, validación por campo, serialización determinista y preview real. Mantener URL y texto existentes sin regresiones. El contenido nunca sale del navegador ni se persiste. No modificar motor aceptado salvo autorización.

## Decisiones aprobadas
- DC-008: registro tipado de seis tipos, validadores/builders puros y unión discriminada; separar formularios de serialización y motor. Estado temporal por tipo en memoria, conservar entradas al alternar; no storage.
- DC-009: Email mailto conforme RFC 6068, un destinatario, asunto/cuerpo opcionales, percent-encoding UTF-8 de valores, evitar CR/LF en destinatario/asunto, permitir saltos de cuerpo normalizados CRLF, no cc/bcc ni adjuntos.
- DC-010: teléfono internacional explícito con + y hasta 15 dígitos según E.164; exigir formato canónico estricto: + seguido de 2–15 dígitos con primer dígito no cero; no inferir país ni prometer número asignado. tel: conforme RFC 3966.
- DC-011: Wi-Fi formato convencional WIFI:T:WPA;S:...;P:...;H:true;;, WPA/WPA2 Personal y red abierta (nopass); red oculta opcional; no WEP/WPA3 exclusivo/Enterprise. Escapar backslash, punto y coma, coma, dos puntos y comillas según convención de lectores; password requerido para WPA, prohibido/omitido para nopass. SSID no vacío, máximo 32 bytes UTF-8; documentar límites de interoperabilidad, no asumir estándar universal. Campo password oculto por defecto con toggle accesible; inspección de payload sensible requiere acción explícita.
- DC-012: vCard 3.0 (RFC 2426), elegida por compatibilidad de lectores; nombre completo obligatorio, nombre/apellido estructurados, organización, teléfono, email y URL opcionales; FN y N, CRLF, escape de texto según propiedad, plegado de líneas respetando UTF-8 sin cortar secuencias; no foto ni direcciones en este sprint. Investigar especificaciones antes de implementar; verificar con fixtures y documentar diferencias respecto fixture 4.0 histórico.
- DC-013: feedback de capacidad recuperable sin preview antigua; mantener Q y quiet zone 4; no cambiar ECI ni añadir decoder en runtime. Evaluar guardas de entrada si necesarias; límite general definitivo y pruebas físicas en S005.

El PO aprobó expresamente DC-008 a DC-013 y el diseño del sprint el 2026-11-28. El formato telefónico concreto aprobado es el canónico estricto; no normalizar entradas con separadores. Validar referencias normativas y casos de interoperabilidad durante implementación; cualquier cambio material requiere PO.

## Tareas
T1. Contratos de payload y registro de tipos. Refactorizar URL/texto manteniendo validación y bytes exactos. Tests existentes siguen verdes.
T2. Builders Email y Phone, fixtures positivos/negativos y delimitadores.
T3. Builders Wi-Fi y vCard, escape, CRLF, Unicode y protección de secretos en UI.
T4. Selector de seis tipos, formularios accesibles, errores por campo, conservación temporal, preview consistente; adaptar design system vigente con componentes autorizados. Textos UI en inglés, centralizados donde sea razonable. Sin formularios falsos ni controles de export/personalización activos.
T5. Pruebas y evidencia: unit de cada builder con expected strings independientes; E2E flujo real de cada formulario, decodificar preview rasterizado y SVG/PNG técnico con jsQR, comparar exactitud de payload; privacidad, teclado, responsive y errores. Tests contra fixtures sintéticos únicamente. Registrar limitaciones de interpretación por lectores físicos, no confundir round-trip con interoperabilidad semántica.
T6. Ejecutar npm ci, lint, typecheck, test, build, test:e2e, audit y diff check local; registrar versiones, resultados, bundle, capturas desktop/móvil, checkpoint, PR sin merge. CI remoto no autorizado.

## Criterios de aceptación aprobados
| ID | Criterio |
|---|---|
| CA-002-01 | Los seis tipos operativos; URL/texto sin regresiones; contratos tipados, builders puros y sin acoplamiento a React. |
| CA-002-02 | Email serializa URI exacto, Unicode, percent encoding, cuerpo multilínea; rechaza destinatario inválido e inyección de cabeceras. |
| CA-002-03 | Phone acepta formato internacional aprobado, produce tel: exacto; rechaza caracteres, extensión y formato fuera de alcance; no infiere país. |
| CA-002-04 | Wi-Fi soporta WPA y nopass, escape delimitadores, SSID y red oculta; password no se persiste ni transmite ni muestra sin acción explícita. |
| CA-002-05 | vCard emite versión aprobada, campos, escape y plegado/CRLF verificables; rechaza inyección de propiedades y datos inválidos. |
| CA-002-06 | Cada formulario genera preview real, invalidación elimina QR anterior, alternar tipo conserva datos en memoria; errores por campo y capacidad. |
| CA-002-07 | Decoder independiente recupera payload exacto de cada flujo UI y artefactos SVG/PNG técnicos, incluyendo Unicode; distinguir limitación ECI/semántica. |
| CA-002-08 | 360/768/1440 px, teclado, labels, focus, contraste y reduced-motion; sin controles engañosos; capturas reales. |
| CA-002-09 | Sin requests externos ni persistencia de contenido; comprobar seis tipos, especialmente Wi-Fi/vCard; no logs sensibles ni fixtures reales. |
| CA-002-10 | npm ci/lint/typecheck/unit/build/E2E/diff check pasan localmente; audit y bundle documentados; checkpoint y PR publicados. |

## Remediación autorizada — 2026-11-28

El PO autoriza exclusivamente QR-002-01 a QR-002-04 descritos en [revisión arquitectónica](../../evidence/sprint-002-review.md). Mantener DC-008 a DC-013 y CA-002-01 a CA-002-10, sin ampliar el alcance. Publicar en PR #2 existente. No iniciar Sprint 003.

## Exclusiones
Diseño avanzado, gradientes, logos, presets, descargas UI, nuevos tipos fuera de seis, backend, cuentas, tracking, almacenamiento, QR dinámico, Render, CI remoto. No instalar herramientas de continuidad ni copiar legado. Sin dependencias nuevas salvo justificación y autorización.

## Riesgos y gates
El round-trip de bytes no prueba que una cámara interprete mailto/tel/WIFI/vCard. Mantener pruebas físicas, ECI, rendimiento móvil y límites preventivos como gates de Sprint 005 antes de release; registrar casos pendientes. Evitar prometer compatibilidad universal. Validar licencias y especificaciones pertinentes antes de incorporar código. Mantener un encoder y decoder solo de test.

## Entrega
Codex: recuperar main y checkpoint; verificar autorización y crear rama autorizada, implementar T1–T6, publicar PR, evidencias en docs/evidence/sprint-002-results.md y checkpoint. Respuesta breve estado/PR/HEAD/bloqueos. No merge ni Sprint 003 sin autorización.

## Cierre — 2026-11-28

PO acepta Sprint 002 y limitaciones documentadas. PR #2 squash 4f400dcff5e8a1167cc36890845aa2b29b80500b, HEAD revisado 5e0c0cad0b7eb50eb51f0e86ee9a1c159227f91a. QR-002-01 a 04 resueltos por revisión estática. Codex reportó 71 unit, 7 E2E, 12 Axe, 18 combinaciones responsive y audit sin vulnerabilidades; JS 417.08 kB / 135.18 kB gzip. El arquitecto no reprodujo las pruebas ni inspeccionó visualmente las capturas. CA-002-07 aceptado con limitación ECI/lectores físicos; CA-002-10 aceptado con la limitación de que el comando local diff check no se repitió tras retirar el espacio final, aunque la inspección remota de las 1,376 líneas añadidas en 25 archivos no detectó esos defectos. No CI remoto ni despliegue. Gates S005 siguen vigentes. S003 solo planificación autorizada.
