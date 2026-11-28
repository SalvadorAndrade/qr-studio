# ADR-0002 — Separación entre payload, motor, renderer y exportadores

- **Estado:** propuesta técnica.
- **Fecha:** 2026-11-28.

## Contexto

El legado mezcla construcción de payload, codificación QR, dibujo SVG, persistencia y UI procedural. La nueva aplicación necesita permitir sustituir bibliotecas y probar cada capa.

## Decisión propuesta

Separar al menos estas responsabilidades:

1. Payload builders y validadores por tipo.
2. Adaptador del motor QR.
3. Modelo de diseño.
4. Renderizador SVG.
5. Exportadores SVG y PNG.
6. Comprobaciones de calidad y decodificación.

## Consecuencias

- El renderer no conoce formularios ni reglas de negocio.
- Los payload builders no dependen de React.
- La UI no depende de APIs específicas de una librería QR.
- Las pruebas pueden verificar payload, matriz y export por separado.
- Se añade algo de estructura inicial, pero se reduce el acoplamiento futuro.

## Alternativas descartadas

- Un único componente React que valide, codifique, dibuje y exporte.
- Reimplementar el estándar QR desde cero.
- Migrar la arquitectura PHP/jQuery.
