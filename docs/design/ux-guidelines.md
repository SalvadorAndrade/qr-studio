# Guías UX

## Flujo del editor

El usuario debe poder avanzar sin comprender el estándar QR. El flujo principal será:

1. Elegir tipo.
2. Completar campos.
3. Personalizar.
4. Revisar preview y payload.
5. Descargar.

Evitar wizard innecesario si el diseño de escritorio permite mostrar contenido y preview en una sola vista. En móvil, ordenar las secciones y conservar un acceso claro a la preview.

## Formularios

- Etiquetas persistentes; no usar placeholder como única etiqueta.
- Marcar campos requeridos.
- Validar al editar y al intentar generar, sin interrumpir la escritura.
- Mostrar el error junto al campo y preservar los valores.
- Explicar formatos esperados con ejemplos breves.
- Contraseñas Wi-Fi deben ocultarse por defecto y nunca enviarse o registrarse.

## Preview

- Debe reflejar el resultado real, no una aproximación distinta al export.
- Actualización inmediata para cambios ligeros; debounce solo si el coste de render lo requiere.
- No bloquear la UI al cambiar colores o formas.
- Mostrar estado de validación y advertencias.
- Permitir inspeccionar el payload exacto en un control deliberado.

## Accesibilidad

- Navegación completa por teclado.
- Focus visible.
- Contraste WCAG AA para elementos de interfaz.
- Controles con nombre accesible.
- Errores asociados programáticamente a sus campos.
- No comunicar estado solo con color o movimiento.
- Respetar prefers-reduced-motion.

## Confianza y legibilidad

- Distinguir “payload válido” de “QR probado como decodificable”.
- Advertir si el contraste, logo, gradiente o margen se aleja de recomendaciones.
- No mostrar un sello de “100% escaneable”.
- Explicar que la lectura final depende también de impresión, tamaño físico, cámara, iluminación y lector.

## Exportación

- Informar el formato y dimensiones antes de descargar.
- Nombre de archivo seguro y predecible.
- Evitar conversiones silenciosas con pérdida.
- Tras exportar, mantener el editor listo para seguir ajustando.
