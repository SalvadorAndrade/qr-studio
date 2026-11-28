# Sistema visual — QR Studio

## Dirección aprobada

- Tema: **Light**.
- Producto: QR Studio, de Maginova Lab.
- Enfoque: estudio creativo profesional, limpio y contemporáneo.
- No se requiere producir imágenes de marca para el primer sprint; construir con CSS, SVG controlado e iconografía.

## Principios visuales

- Jerarquía tipográfica clara.
- Espaciado consistente y generoso.
- Superficies y bordes discretos.
- Contraste suficiente para texto, controles y estados.
- Color funcional; no depender únicamente del color para comunicar errores o advertencias.
- La vista previa del QR es el elemento central del editor.
- Responsive desde móvil, con controles que no compitan con la vista previa.

## Tokens

Los colores finales deben definirse como tokens CSS y mantenerse centralizados. La paleta exacta de QR Studio no está cerrada; debe armonizar con la identidad de Maginova Lab sin asumir que toda la paleta corporativa debe aplicarse a cada componente.

Tokens requeridos:
- background / foreground.
- surface / surface-muted.
- border / border-strong.
- primary / primary-foreground.
- accent / accent-foreground.
- success / warning / danger.
- focus-ring.
- QR foreground / QR background independientes de los colores de interfaz.

## Tipografía e iconografía

- Elegir una familia legible con buena cobertura Unicode.
- Usar iconografía consistente (Lucide es candidata).
- No depender de iconos sin etiqueta para acciones importantes.
- No usar imágenes generadas como dependencia del MVP.

## Componentes base

- App shell y navegación simple.
- Selector de tipo de QR.
- Campos por payload.
- Panel de personalización.
- Preview y controles de zoom.
- Avisos de contraste/escaneo.
- Selector de exportación.
- Estados de error, carga y vacío.

## Motion y librerías visuales

Uso efectivo obligatorio de componentes de shadcn/ui (https://ui.shadcn.com/), Amicro (https://amicro.dev/) y React Bits (https://reactbits.dev/). Incorporar al menos un componente real, integrado y visible de cada uno de estos tres catálogos, adaptado a los tokens de QR Studio; no basta citar o imitar. Aceternity UI queda expresamente exceptuada por el propietario para Sprint 001, sin obligación de reemplazarla; no incorporar su fuente mientras su licencia de redistribución no esté aclarada. Seleccionar código compatible con React/Vite y licencia que permita publicación; conservar avisos y atribución. No instalar catálogos completos ni duplicar motores de animación. Si una fuente no es accesible o su licencia/compatibilidad impide usarla, documentar evidencia y solicitar excepción al propietario; no inventar procedencia ni sustituirla silenciosamente. Motion selectivo, reduced-motion, teclado, contraste y rendimiento siguen siendo obligatorios.

Asignación propuesta: shadcn/ui para formularios y controles accesibles; Amicro para microinteracciones de controles; React Bits para feedback visual y animaciones; superficies y estados destacados mediante componentes propios o de los tres catálogos aprobados. Registrar componente exacto, URL, licencia, ruta local, adaptación y ubicación visible.
