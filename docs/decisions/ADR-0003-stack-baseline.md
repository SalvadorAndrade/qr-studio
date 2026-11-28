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

## Librerías visuales opcionales

Motion, Amicro, React Bits y Aceternity UI pueden aportar componentes o animaciones, pero no son dependencias obligatorias. No deben incorporarse por tendencia o por volumen de componentes.

## Criterio de cierre

La selección definitiva del motor se somete a revisión cuando una prueba técnica genera y decodifica los tipos de payload iniciales, exporta SVG/PNG y demuestra que la arquitectura propuesta es viable.
