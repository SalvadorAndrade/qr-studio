# ADR-0004 — Adaptador QR basado en `qrcode`

**Estado:** Aceptado por el Product Owner el 2026-11-28, con limitaciones documentadas.
**Fecha de evaluación:** 2026-11-28.

## Contexto

QR Studio necesita codificar localmente, conservar control sobre SVG y quiet zone, exponer metadatos de versión y error correction, y decodificar sus artefactos con una implementación independiente. El algoritmo QR no debe ser propio. La solución debe mantener una única ruta de codificación en producción.

## Decisión aceptada

Usar `qrcode@1.5.4` dentro del adaptador `src/qr/engine.ts`. El adaptador lee la matriz pública de `QRCode.create`, genera SVG de alto contraste con cuatro módulos de quiet zone, informa la versión y el nivel, y ofrece una utilidad interna de rasterizado Canvas a PNG para la prueba técnica. El nivel inicial es Q. La exportación no está expuesta como descarga en la UI.

Usar `jsqr@1.4.0` solo como dependencia de desarrollo para validar decodificación independiente en Playwright. No incorporar `qr-code-styling` en la aplicación.

## Evidencia

- `qrcode`: matriz accesible (`modules.data`, `modules.size`), niveles L/M/Q/H, selección automática de versión, salida verificada en SVG/PNG por el renderer del adaptador y round-trip independiente de seis fixtures sintéticos, incluyendo Unicode.
- `qr-code-styling@1.9.2`: produce SVG y PNG, ofrece estilos, margen, gradientes y logo; la matriz no forma parte de una API pública estable. El SVG de URL ASCII se decodificó con `jsQR`; la muestra `QR Studio sample — café, 東京, 🌱` no se recuperó con esa misma prueba. El spike empaquetado minificado fue mayor y añade complejidad de estilos fuera del sprint.
- Renderer SVG controlado: conserva el algoritmo de una biblioteca externa y ofrece control directo sobre el path y el margen. Se usa como renderer, no como encoder.
- `jsQR`: recuperó payloads exactos desde SVG rasterizado y PNG real para URL, texto Unicode, email URI, teléfono URI, Wi-Fi y vCard. También decodificó L/M/Q/H.

## Alternativas

1. `qr-code-styling`: más capacidades visuales inmediatas, pero matriz interna y resultado Unicode no satisfacen el criterio de interoperabilidad medido para este sprint.
2. Renderizar un canvas básico con `qrcode`: API disponible, pero el proyecto requiere SVG canónico y quiet zone controlada.
3. Implementar el algoritmo QR: rechazado; queda fuera de alcance y sería una superficie de riesgo innecesaria.

## Consecuencias y límites

- `qrcode` es MIT; la dependencia directa de producción se limita a una sola librería QR.
- El bundle minificado aislado de `qrcode` midió 24,854 bytes; el build completo final tras la remediación, ejecutado con Vite 8.4.0, midió 402.86 kB JS (131.09 kB gzip), 19.13 kB CSS (5.34 kB gzip) y 0.57 kB HTML (0.35 kB gzip). Esta medición coincide con `docs/evidence/sprint-001-results.md`; sustituye cifras divergentes de builds anteriores.
- El encoder escribe bytes UTF-8 usando `TextEncoder`, pero no emite un indicador ECI explícito. El decoder independiente de prueba lee la muestra Unicode exacta; lectores reales pueden diferir al inferir UTF-8. Debe probarse una matriz de lectores antes de prometer interoperabilidad Unicode amplia.
- La capacidad QR impone el límite final; no existe todavía un límite de caracteres de producto separado.
- El nivel Q y la zona de cuatro módulos no garantizan por sí solos escaneabilidad en todos los tamaños, materiales o lectores.
- Logos, formas, colores, personalización y descargas quedan para sprints posteriores.

## Revisión

El Product Owner aceptó el motor para continuar el MVP. La compatibilidad Unicode en lectores físicos y la necesidad de ECI explícito quedan como gate previo al release. Reabrir el ADR si la evidencia de interoperabilidad lo exige.
