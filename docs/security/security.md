# Seguridad y privacidad

## Modelo del MVP

La aplicación se entrega como sitio estático. La generación del payload, QR, render SVG y exportación se realiza en el navegador. No hay backend, autenticación, base de datos ni telemetría en el alcance inicial.

## Datos que pueden procesarse localmente

- URL y texto.
- Direcciones de correo y teléfono.
- SSID y contraseña Wi-Fi.
- Datos de contacto vCard.
- Logos o imágenes elegidas por el usuario.

Estos datos no deben enviarse a servicios externos, registrar en logs ni incluir en eventos de analítica.

## Reglas

1. No realizar requests de red que contengan payloads o archivos de usuario.
2. No incluir trackers, analytics SDK, remote QR APIs o servicios de terceros para generar el código.
3. No persistir contenido sensible en localStorage/sessionStorage sin decisión explícita y explicación al usuario.
4. Validar cada campo según su tipo y escapar delimitadores del formato correspondiente.
5. No insertar SVG arbitrario como HTML.
6. Para imágenes, limitar tamaño, dimensiones y tipos admitidos; decodificar y normalizar en el navegador.
7. El primer alcance puede aceptar formatos raster seguros; SVG de usuario requiere sanitización allowlist y pruebas específicas.
8. Evitar nombres de archivo derivados sin sanear del contenido del usuario.
9. No incluir datos reales en fixtures, screenshots, logs o reportes.
10. Revisar dependencias, licencias y vulnerabilidades antes de incorporarlas.

## Amenazas relevantes

- Payload injection en Wi-Fi, vCard, calendar y URIs.
- XSS mediante SVG o imagen maliciosa.
- Fuga accidental de contraseña Wi-Fi o datos de contacto.
- Denegación de servicio en cliente por payload excesivo o archivo de imagen gigante.
- Dependencias comprometidas o con vulnerabilidades.
- Exportación de un QR visualmente atractivo pero no decodificable.

## Criterios de aceptación

- Verificar en pruebas que no se transmiten payloads ni imágenes.
- Pruebas de escape para delimitadores y Unicode.
- Validación de tipo real y límites de imágenes.
- No usar dangerouslySetInnerHTML para SVG de usuario.
- Revisión de dependencias y análisis estático dentro del pipeline aprobado.
