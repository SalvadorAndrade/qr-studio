# Roadmap inicial

El roadmap ordena entregables, no autoriza automáticamente su implementación.

## Fase 0 — Definición y arquitectura

- [x] Auditar QRcdr 5.3.0 en modo solo lectura.
- [x] Registrar visión, límites y alcance inicial.
- [x] Definir arquitectura por responsabilidades.
- [x] Definir reglas para agentes y calidad.
- [x] Aprobar alcance MVP y decisiones DC-001 a DC-007 del Sprint 001.
- [ ] Cerrar ADR técnicos dependientes de evidencia.
- [x] Cerrar decisión del motor QR mediante prueba técnica y aceptación ADR-0004.

## Fase 1 — Fundaciones de aplicación

Sprint 001 cerrado y fusionado el 2026-11-28 mediante PR #1. Ver [plan y criterios](sprints/sprint-001-foundations.md).

- App shell React/TypeScript/Vite.
- Tokens Light y componentes base accesibles.
- CI con lint, typecheck, unit tests y build.
- Adaptador QR y prueba de decodificación mínima.
- Sin funciones fuera del alcance aprobado.

## Fase 2 — Payloads y flujo de creación

[Sprint 002](sprints/sprint-002-content-engine.md): cerrado y fusionado mediante PR #2; seis tipos operativos, remediaciones aceptadas y limitaciones documentadas.

- URL, texto, email, teléfono, Wi-Fi y vCard.
- Validadores y serializadores por tipo.
- Vista previa inicial.
- Pruebas de Unicode, delimitadores y payload exacto.

## Fase 3 — Diseño y render

[Sprint 003 — Creative Editor](sprints/sprint-003-creative-editor.md): cerrado y fusionado mediante PR #3; seis remediaciones aceptadas, revisión visual PO aprobada y ADR-0005 aceptado. Prioridad: calidad visual para portafolio y fidelidad de lectura.

- Modelo QRDesign.
- Colores, fondo, estilos acotados de puntos/ojos.
- Logo local con límites y advertencias.
- Contraste, quiet zone y controles de calidad.
- Paridad entre preview y SVG.

## Fase 4 — Exportación y release

[Sprint 004 — Export Studio](sprints/sprint-004-export-studio.md): cerrado y fusionado por PR #4, ADR-0006 aceptado, cinco remediaciones y excepción de memoria documentadas.

- SVG canónico.
- PNG con dimensiones seleccionables.
- Pruebas de decodificación sobre archivos exportados.
- Revisión responsive/accesibilidad.
- Preparar artefactos de release; despliegue reservado a Fase 6.

## Fase 5 — Quality Engineering

[Sprint 005 — Quality Engineering](sprints/sprint-005-quality-engineering.md): diseño y DC-029 a DC-036 aprobados; implementación y pruebas locales automatizadas autorizadas el 2026-11-29, presupuesto USD 0; automatización inicial publicada en PR #5; ampliación [Containerized Quality Engineering](sprints/sprint-005-containerized-quality-engineering.md) QR-005-01–10 ejecutada según Codex; revisión independiente identificó QR-005-11–15, [remediación del harness](../evidence/sprint-005-qa-harness-review.md) autorizada, ejecución pendiente; gates físicos coordinados con PO.

- Gate previo al lanzamiento: Unicode y formatos con lectores físicos iOS/Android, decidir ECI, rendimiento en dispositivos modestos, límites preventivos de payload; validar regresiones y seguridad.
- Gate obligatorio adicional ratificado por PO el 2026-11-28: medir pico total de memoria de exportación en hardware físico con metodología y límites de observabilidad explícitos, validar estabilidad de exportaciones repetidas y cancelación/reintento, especialmente 4096 px y QR densos. Si no es medible un componente, documentar y solicitar decisión PO antes de release; no sustituir pico total por buffer RGBA. Este gate no autoriza release ni excepciones adicionales.

## Fase 6 — Public Release

- Render Static Site y demo pública únicamente tras aprobación del PO y gate de calidad.
- Portfolio Showcase: [plan de presentación profesional](sprints/sprint-006-portfolio-showcase.md), planificación autorizada; implementación y despliegue no autorizados.

## Fases posteriores

- SMS, ubicación, evento, WhatsApp, Skype, Zoom, PayPal, Bitcoin, MeCard y redes sociales.
- Plantillas guardables, proyectos locales y presets ampliados.
- PDF si se valida fidelidad y compatibilidad.
- QR dinámico como proyecto separado con backend, redirecciones, seguridad y analítica.

## Control

Cada fase requiere sprint, criterios de aceptación, pruebas y autorización. La prioridad puede cambiar por evidencia técnica o feedback de usuarios.
