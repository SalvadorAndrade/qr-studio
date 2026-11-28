# QR Studio

**QR Studio** es un estudio visual para crear, personalizar, previsualizar y exportar códigos QR estáticos desde el navegador. Es un producto de **Maginova Lab**.

> Estado: Sprint 001 está integrado. Sprint 002 incorpora los seis constructores MVP en `sprint/002-content-engine`; la evidencia de revisión se registra en el [informe de Sprint 002](docs/evidence/sprint-002-results.md).

## Dirección del producto

- Generación local en el navegador; el contenido del QR no se envía a un backend.
- MVP anónimo y portable: sin cuentas, base de datos, API propia ni analítica.
- QR estáticos como alcance inicial. Los QR dinámicos se consideran una línea posterior independiente.
- Constructores de payload, motor QR, renderizador visual y exportadores desacoplados.
- SVG como formato canónico y PNG con dimensiones configurables.
- La legibilidad y la capacidad de escaneo tienen prioridad sobre los efectos visuales.
- QRcdr 5.3.0 es una referencia funcional auditada; no se migrará su código PHP/jQuery.

## Documentación del proyecto

- Producto: [visión](docs/product/vision.md), [PRD](docs/product/prd.md), [alcance MVP](docs/product/mvp-scope.md).
- Arquitectura: [arquitectura](docs/architecture/architecture.md), [modelo de dominio](docs/architecture/domain-model.md), [motor QR](docs/architecture/qr-engine.md).
- Decisiones: [ADR](docs/decisions/).
- Diseño: [sistema visual](docs/design/design-system.md), [UX](docs/design/ux-guidelines.md).
- Investigación: [auditoría QRcdr](docs/research/legacy-qrcdr-audit.md), [comparativa](docs/research/competitive-review.md).
- Calidad: [seguridad](docs/security/security.md), [estrategia de pruebas](docs/testing/test-strategy.md).
- Plan: [roadmap](docs/planning/roadmap.md), [Sprint 000](docs/planning/sprints/sprint-000-foundation.md).

## Stack de referencia

La línea base propuesta es React, TypeScript y Vite, con Tailwind CSS 4 y componentes accesibles basados en shadcn/ui. La selección final de bibliotecas QR debe cerrarse mediante una prueba técnica y una decisión registrada; no se implementará un encoder QR propio.

## Estado y desarrollo local

El editor procesa localmente URL, texto, email, teléfono, Wi-Fi y vCard. Los constructores de payload están separados del estado de formularios y del motor QR aprobado. La vista previa SVG y el rasterizado PNG técnico se verifican localmente; este sprint no incorpora descargas, personalización avanzada, persistencia ni backend.

Requiere Node.js 24.22.3 y npm 11.x. Ejecuta `npm ci` y `npm run dev`. Los comandos de calidad son `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run test:e2e`. Consulta el [informe de evidencia de Sprint 002](docs/evidence/sprint-002-results.md) para reglas, resultados verificados y límites de interoperabilidad. Las instrucciones para agentes están en [AGENTS.md](AGENTS.md).

## Marca

Producto de **Maginova Lab**. La dirección visual seleccionada para la aplicación es **Light**. No se requieren imágenes de marca generadas para iniciar: la interfaz puede construirse con CSS, SVG controlado e iconografía.
