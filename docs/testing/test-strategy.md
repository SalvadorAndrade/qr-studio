# Estrategia de pruebas

## Pirámide de pruebas

### Unitarias

- Validadores por tipo de payload.
- Serialización exacta de URL, texto, email, teléfono, Wi-Fi y vCard.
- Escape de caracteres reservados y saltos de línea.
- Validación de colores, gradientes, margen y dimensiones.
- Normalización de imágenes y nombres de archivo.

### Integración

- Payload válido → motor QR → matriz.
- Matriz + diseño → SVG.
- SVG → PNG.
- Consistencia de preview y export.
- Errores de motor y archivos no válidos.

### Decodificación / interoperabilidad

Usar un decodificador independiente para verificar los resultados. Evaluar ZXing u otra biblioteca con mantenimiento y licencia compatibles.

Casos mínimos:
- Los seis payloads iniciales.
- Texto ASCII y Unicode con acentos.
- Caracteres no latinos y emoji, si el motor/ECI lo soporta.
- Payload corto, largo y cercano al límite.
- Niveles L/M/Q/H.
- Margen mínimo aprobado.
- Colores de alto contraste y combinaciones límite.
- Gradiente, formas no cuadradas y logo dentro de límites.
- SVG y PNG a diferentes dimensiones.

### E2E y accesibilidad

- Flujo de crear, editar y exportar.
- Validación de campos y recuperación de errores.
- Responsive móvil/escritorio.
- Navegación por teclado y foco.
- Estados de carga y descarga.

## Criterios de release

- No basta con que el componente renderice.
- La salida debe decodificarse al payload esperado.
- La exportación debe ser equivalente a la preview.
- Lint, typecheck, unit tests, integration tests y build deben pasar.
- Registrar los casos ejecutados, navegador, versión del decoder y resultados.
- Los fallos conocidos deben quedar documentados; no ocultarlos como advertencias no bloqueantes.
