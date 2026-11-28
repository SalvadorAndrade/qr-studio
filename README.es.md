# QR Studio

**QR Studio** es un estudio visual para crear, personalizar, previsualizar y exportar códigos QR estáticos desde el navegador. Es un producto de **Maginova Lab**.

> Estado: inicialización documental y definición del producto. Todavía no existe implementación de la aplicación.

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

## Estado y gobernanza

La primera etapa es documental. Codex no debe comenzar la implementación hasta recibir un sprint aprobado por el propietario del producto. Las instrucciones obligatorias para agentes están en [AGENTS.md](AGENTS.md).

## Marca

Producto de **Maginova Lab**. La dirección visual seleccionada para la aplicación es **Light**. No se requieren imágenes de marca generadas para iniciar: la interfaz puede construirse con CSS, SVG controlado e iconografía.
