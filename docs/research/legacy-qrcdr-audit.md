# Auditoría de referencia — QRcdr 5.3.0

**Fuente:** auditoría estática de solo lectura realizada el 28 de noviembre de 2026 sobre el proyecto local QRcdr 5.3.0.  
**Uso:** referencia funcional y aprendizaje. No es código base ni autorización para migrar archivos.

## Resumen

QRcdr 5.3.0 es una aplicación PHP procedural. Las vistas y formularios usan PHP, jQuery y Bootstrap; el servidor construye payloads y codifica la matriz QR mediante una versión integrada/modificada de PHP QR Code. El SVG personalizado se construye en una clase propia. PNG se rasteriza en el navegador y PDF usa mPDF.

No se encontró una arquitectura MVC, base de datos, sistema de usuarios o suite de pruebas automatizadas en el material auditado.

## Componentes observados

| Área | Hallazgo |
|---|---|
| Configuración | config.php contiene idioma, colores, tipos activos y corrección |
| Payload | ajax/process.php interpreta campos y arma los payloads |
| Motor | lib/phpqrcode.php contiene la codificación QR |
| Render SVG | lib/class-qrcdr.php dibuja puntos, marcadores, logos, gradientes y marcos |
| Opciones | include/options.php y formularios include/tab-*.php |
| PNG | js/qrcdr.js rasteriza SVG con canvas; ajax/png.php interviene en almacenamiento |
| PDF | pdf/index.php usa mPDF |
| Persistencia | archivos temporales en qrcodes/; no se observó base de datos ni flujo de cuenta |

## Tipos encontrados en la tabla detallada de la auditoría

| Tipo | Regla observada |
|---|---|
| URL | agrega http:// si no reconoce http al inicio; validación permisiva |
| Texto | texto directo |
| Email | mailto con subject/body; valida destinatario |
| Teléfono | URI tel |
| SMS | SMSTO con número y mensaje |
| Wi-Fi | payload WIFI con SSID, seguridad, contraseña y oculto |
| vCard | BEGIN/END:VCARD, nombre requerido, versión seleccionable |
| Ubicación | geo:lat,lng; no se observó validación completa de rangos |
| Evento | VCALENDAR/VEVENT, fechas UTC, descripción, URL y alarma opcional |
| WhatsApp | URL wa.me con texto opcional |
| Skype | URI skype con tipo de acción |
| Zoom | URL de reunión con ID y contraseña |
| PayPal | URL de checkout/donación con parámetros |
| Bitcoin | URI bitcoin con dirección y parámetros |

La tabla enumera 14 tipos aunque el resumen ejecutivo de la auditoría dice 15. No se debe propagar un total de 15 sin reconciliarlo con el código fuente original.

MeCard y redes sociales genéricas no fueron encontrados como tipos activos.

## Motor, calidad y dimensiones

- La versión QR se calcula automáticamente; no se encontró selector de versión.
- El control size observado (4–32) es tamaño visual del módulo, no versión QR.
- Los niveles L, M, Q y H están disponibles; configuración auditada usa Q por defecto.
- Con logo, si se selecciona L, el backend eleva al menos a M.
- Se usa margen por defecto 2; no hay control independiente visible de zona silenciosa.
- El logo se puede escalar entre 30% y 100%, con opción de limpiar puntos bajo el logo.
- No se encontraron pruebas automáticas que decodifiquen el QR final.

## Diseño observado

- Foreground/background y transparencia.
- Gradientes lineales/radiales.
- Formas SVG de puntos.
- Formas de contorno y centro de los ojos.
- Colores individuales para algunas esquinas.
- Logo precargado o subido.
- Fondo de imagen con edición/crop en cliente.
- Marcos SVG con etiqueta, color y tipografía.

No se encontró un sistema formal de plantillas editables persistentes; marcos y presets son opciones predefinidas.

## Exportación

- SVG: preview y descarga, salida principal.
- PNG: canvas del navegador, sin selector de píxeles explícito.
- PDF: mPDF; se deshabilita para algunos diseños como gradientes o QR negativo.
- Impresión: ventana con SVG.
- No se observó flujo activo de JPG ni EPS.

## Riesgos observados

1. Validación de imagen principalmente del lado cliente; no se demostró control de tamaño o MIME robusto en servidor.
2. SVG de usuario sin sanitización completa demostrada; el fallback podía guardar contenido sin transformación.
3. Endpoints AJAX protegidos por una cabecera falsificable, sin CSRF/autenticación demostrados.
4. Riesgo de control de ruta y nombre en flujo PNG.
5. Validaciones permisivas para URL, teléfono, SMS y coordenadas.
6. Sanitización HTML no sustituye escape específico de Wi-Fi, vCard, calendario o URI.
7. Sin comprobación automática de contraste o decodificación del QR final.
8. Errores PHP y debug podían filtrarse en ciertos endpoints.

## Qué conservar conceptualmente

- Payloads separados por tipo.
- Parámetros explícitos de corrección, tamaño y margen.
- Composición de diseño por opciones.
- Vista previa reactiva.
- Separación entre payload y diseño.

## Qué reconstruir

- Validación estricta y escape por formato.
- Codificación QR cliente-first.
- Render SVG modular.
- PNG con dimensiones seleccionables.
- Sanitización/normalización de imágenes.
- Pruebas de UTF-8, ECI, decodificación y legibilidad.
- Accesibilidad y manejo de errores.

## Qué no migrar

No migrar PHP, jQuery, Bootstrap, endpoints AJAX, sesiones, escritura temporal, mPDF ni código de la biblioteca PHP QR. No copiar fragmentos de código sin revisar licencia y necesidad. El nuevo proyecto debe usar bibliotecas modernas con licencias compatibles y encapsuladas.
