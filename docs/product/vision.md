# Visión de producto — QR Studio

## Propósito

Crear un estudio de códigos QR estáticos que combine la utilidad de un generador técnico con una experiencia de diseño clara y profesional. El usuario debe poder construir el contenido, personalizar el código, comprobar su lectura y descargarlo sin crear una cuenta.

## Problema

Los generadores tradicionales suelen separar la construcción del contenido de la personalización visual. Algunas herramientas permiten diseños llamativos, pero no explican los riesgos de contraste, tamaño del logo, margen o compatibilidad. El legado QRcdr aporta variedad de payloads y opciones de diseño, pero su implementación PHP/jQuery es antigua y carece de evidencia de pruebas automatizadas de escaneo.

## Propuesta de valor

- Crear códigos QR estáticos sin registro.
- Generar el código localmente; los datos permanecen en el dispositivo.
- Ofrecer controles de diseño útiles sin sacrificar legibilidad.
- Mostrar una vista previa fiel al archivo exportado.
- Entregar SVG y PNG utilizables tanto en medios digitales como en impresión.

## Usuarios objetivo

1. Emprendedores y pequeños negocios que necesitan QR para menús, perfiles, Wi-Fi, tarjetas de contacto y materiales impresos.
2. Diseñadores y equipos de marketing que requieren personalización y exportación vectorial.
3. Usuarios técnicos que necesitan payloads correctos y control sobre calidad y dimensiones.

## Principios del producto

1. Privacidad por diseño: sin envío remoto del payload en el MVP.
2. Correctitud primero: el payload debe ser válido y legible.
3. Diseño responsable: informar riesgos de escaneo.
4. Portabilidad: aplicación estática, sin dependencia de un backend propio.
5. Simplicidad: un flujo principal, sin módulos de cuenta o administración.
6. Transparencia: no prometer compatibilidad universal ni escaneabilidad garantizada.

## No objetivos del MVP

- QR dinámicos, redirecciones editables o estadísticas de escaneo.
- Cuentas, equipos, sincronización o proyectos en la nube.
- Campañas, lotes masivos, carpetas y exportación ZIP.
- Monetización, pagos o suscripciones.
- Integración con WhatsApp, SMS o servicios de terceros para entregar mensajes.

## Éxito del producto

- El usuario completa la creación y descarga de un QR sin registrarse.
- El payload descargado coincide exactamente con el contenido validado.
- Las salidas SVG y PNG superan pruebas automáticas de decodificación.
- La interfaz funciona en móvil y escritorio y comunica los riesgos de diseño.
