# Roadmap inicial

El roadmap ordena entregables, no autoriza automáticamente su implementación.

## Fase 0 — Definición y arquitectura

- [x] Auditar QRcdr 5.3.0 en modo solo lectura.
- [x] Registrar visión, límites y alcance inicial.
- [x] Definir arquitectura por responsabilidades.
- [x] Definir reglas para agentes y calidad.
- [x] Aprobar alcance MVP y decisiones DC-001 a DC-007 del Sprint 001.
- [ ] Cerrar ADR técnicos dependientes de evidencia.
- [ ] Cerrar decisión del motor QR mediante prueba técnica.

## Fase 1 — Fundaciones de aplicación

Sprint 001 aprobado y autorizado el 2026-11-28. Ver [plan y criterios](sprints/sprint-001-foundations.md).

- App shell React/TypeScript/Vite.
- Tokens Light y componentes base accesibles.
- CI con lint, typecheck, unit tests y build.
- Adaptador QR y prueba de decodificación mínima.
- Sin funciones fuera del alcance aprobado.

## Fase 2 — Payloads y flujo de creación

- URL, texto, email, teléfono, Wi-Fi y vCard.
- Validadores y serializadores por tipo.
- Vista previa inicial.
- Pruebas de Unicode, delimitadores y payload exacto.

## Fase 3 — Diseño y render

- Modelo QRDesign.
- Colores, fondo, estilos acotados de puntos/ojos.
- Logo local con límites y advertencias.
- Contraste, quiet zone y controles de calidad.
- Paridad entre preview y SVG.

## Fase 4 — Exportación y release

- SVG canónico.
- PNG con dimensiones seleccionables.
- Pruebas de decodificación sobre archivos exportados.
- Revisión responsive/accesibilidad.
- Deploy como sitio estático tras aprobación.

## Fases posteriores

- SMS, ubicación, evento, WhatsApp, Skype, Zoom, PayPal, Bitcoin, MeCard y redes sociales.
- Plantillas guardables, proyectos locales y presets ampliados.
- PDF si se valida fidelidad y compatibilidad.
- QR dinámico como proyecto separado con backend, redirecciones, seguridad y analítica.

## Control

Cada fase requiere sprint, criterios de aceptación, pruebas y autorización. La prioridad puede cambiar por evidencia técnica o feedback de usuarios.
