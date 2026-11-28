# ADR-0003 — Stack frontend

- **Estado:** stack base aprobado mediante DC-001 y DC-002 el 2026-11-28; motor QR pendiente de validación y revisión según DC-003.
- **Fecha:** 2026-11-28.

## Stack base aprobado

| Área | Tecnología |
|---|---|
| UI | React |
| Lenguaje | TypeScript |
| Tooling | Vite |
| CSS | Tailwind CSS 4 |
| Componentes | shadcn/ui como base adaptable |
| Iconos | Lucide React |
| Tests | Vitest y Testing Library; Playwright para E2E |
| Hosting | Render Static Site, sujeto a configuración final |

## Bibliotecas QR a evaluar

- qrcode / node-qrcode para codificación de matriz.
- qr-code-styling para styling y exportación.
- Renderer SVG propio si la biblioteca de styling no cumple los criterios de control y calidad.

La elección no está cerrada. Se debe comparar capacidad QR, Unicode/ECI, corrección, export, mantenimiento, licencia, tamaño y decodificación.

## Catálogos de componentes requeridos

Uso efectivo obligatorio de componentes de shadcn/ui (https://ui.shadcn.com/), Amicro (https://amicro.dev/) y React Bits (https://reactbits.dev/). Incorporar al menos un componente real, integrado y visible de cada uno de estos tres catálogos, adaptado a los tokens de QR Studio; no basta citar o imitar. Aceternity UI queda expresamente exceptuada por el propietario para Sprint 001, sin obligación de reemplazarla; no incorporar su fuente mientras su licencia de redistribución no esté aclarada. Seleccionar código compatible con React/Vite y licencia que permita publicación; conservar avisos y atribución. No instalar catálogos completos ni duplicar motores de animación. Si una fuente no es accesible o su licencia/compatibilidad impide usarla, documentar evidencia y solicitar excepción al propietario; no inventar procedencia ni sustituirla silenciosamente. Motion selectivo, reduced-motion, teclado, contraste y rendimiento siguen siendo obligatorios.

## Criterio de cierre

La selección definitiva del motor se somete a revisión cuando una prueba técnica genera y decodifica los tipos de payload iniciales, exporta SVG/PNG y demuestra que la arquitectura propuesta es viable.
