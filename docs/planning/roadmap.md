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

Sprint 005: cierre de portafolio con limitaciones aprobado por PO el 2026-11-30; squash merge PR #5 autorizado. Ver [decisión](../evidence/sprint-005-portfolio-acceptance.md). Los resultados históricos FAIL/BLOCKED se conservan; los gates físicos y estrés extremo no bloquean el showcase, sí permanecen pendientes para cualquier afirmación de calidad de producción.

## Fase 6 — Portfolio Showcase

- Render Static Site y demo pública de portafolio únicamente tras autorización separada del PO.
- Portfolio Showcase: [plan de presentación profesional](sprints/sprint-006-portfolio-showcase.md), implementación editorial lista para revisión en la rama `sprint/006-portfolio-showcase`; [PR #7](https://github.com/SalvadorAndrade/qr-studio/pull/7) abierto. Ver [resultados y limitaciones](../evidence/sprint-006-results.md). README bilingüe, capturas reales, GIF, diagrama y caso de estudio preparados. Build y smoke local verificados; no se ejecutó una nueva batería de pruebas. Despliegue, demo pública y merge requieren autorización separada.

## Fases posteriores

- SMS, ubicación, evento, WhatsApp, Skype, Zoom, PayPal, Bitcoin, MeCard y redes sociales.
- Plantillas guardables, proyectos locales y presets ampliados.
- PDF si se valida fidelidad y compatibilidad.
- QR dinámico como proyecto separado con backend, redirecciones, seguridad y analítica.

## Control

Cada fase requiere sprint, criterios de aceptación, pruebas y autorización. La prioridad puede cambiar por evidencia técnica o feedback de usuarios.


Portfolio presentation accepted by PO for squash merge of PR #7 on 2026-11-30. Deployment remains separately gated.
