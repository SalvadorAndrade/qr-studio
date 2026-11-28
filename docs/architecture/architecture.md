# Arquitectura propuesta

## Principios

- Cliente-first: construir y renderizar el QR en el navegador.
- Separación de responsabilidades: payload, motor, diseño, render y export.
- Motor intercambiable: la UI no debe depender de una librería concreta.
- Una única fuente visual: preview y export se derivan del mismo modelo.
- Sin backend en el MVP.
- Validación explícita y pruebas de interoperabilidad.

## Capas

1. **UI / formularios:** captura de campos y preferencias visuales.
2. **Payload domain:** esquemas, validación y serialización por tipo.
3. **QR engine adapter:** interfaz interna para crear una matriz QR con nivel de corrección.
4. **Design model:** colores, gradientes, formas, margen, logo y marco.
5. **SVG renderer:** transforma matriz + diseño validado en SVG.
6. **Exporters:** SVG y rasterización PNG con dimensiones definidas.
7. **Quality checks:** contraste, zona silenciosa, tamaño de logo, límites y decodificación en pruebas.

## Flujo

Usuario → Formulario de tipo → Validador → Payload exacto → Adaptador QR → Matriz → Modelo visual → Render SVG → Preview / Export SVG / PNG.

El payload nunca debe enviarse a un endpoint de generación ni a servicios externos.

## Estructura de código objetivo

La estructura definitiva se ajustará al stack aprobado, pero las responsabilidades deben mantenerse separadas. Propuesta:

~~~text
src/
  app/
  components/
  features/
    payloads/
      url/
      text/
      email/
      phone/
      wifi/
      vcard/
    qr/
      engine/
      design/
      renderer/
      exporters/
      quality/
  lib/
  styles/
  test/
~~~

## Estado y límites

- React + TypeScript + Vite es la base propuesta.
- Tailwind CSS 4 y shadcn/ui son la base visual propuesta.
- La biblioteca de codificación y la de styling deben seleccionarse con una prueba técnica.
- No se requiere servidor Node en producción si la aplicación final es estática.
- No introducir estado global complejo hasta que la complejidad real lo justifique.

## Decisiones que deben registrarse

La selección del motor QR, la estrategia UTF-8/ECI, el renderer SVG, la política de logo y el export PDF requieren evidencia técnica y ADR antes de cerrar su implementación.
