# PRD — QR Studio

**Estado:** alcance MVP aprobado el 2026-11-28; detalles técnicos pendientes de validación.  
**Producto:** QR Studio, Maginova Lab.  
**Primera versión:** generador de QR estáticos, cliente-first.

## 1. Objetivo

Permitir que una persona cree un QR estático, configure su apariencia, revise la vista previa y descargue el resultado sin cuenta y sin enviar el contenido a un servidor.

## 2. Flujo principal

1. El usuario elige el tipo de QR.
2. Completa los campos específicos del tipo.
3. La aplicación valida los datos y construye el payload exacto.
4. El motor genera la matriz QR en el navegador.
5. El renderizador aplica el diseño seleccionado.
6. La vista previa se actualiza.
7. El usuario descarga SVG o PNG.
8. La aplicación ejecuta comprobaciones locales y muestra advertencias de legibilidad cuando corresponda.

## 3. Tipos de contenido

### Alcance inicial aprobado

- URL web.
- Texto libre.
- Email.
- Teléfono.
- Wi-Fi.
- vCard.

### Candidatos para una ampliación posterior

- SMS.
- Ubicación geográfica.
- Evento/calendario.
- WhatsApp.
- Skype.
- Zoom.
- PayPal.
- Bitcoin.
- MeCard.
- Perfiles de redes sociales.

El legado auditado contiene formularios para URL, texto, email, teléfono, SMS, Wi-Fi, vCard, ubicación, evento, WhatsApp, Skype, Zoom, PayPal y Bitcoin. El resumen ejecutivo de la auditoría menciona 15 tipos, pero su tabla detallada enumera 14; debe reconciliarse con el código fuente antes de afirmar el total definitivo.

## 4. Requisitos funcionales

### Payload y validación

- Cada tipo tiene su propio esquema, validación y constructor.
- Los campos requeridos se identifican antes de generar.
- Los valores se escapan según el estándar del payload; no se reutiliza sanitización HTML como sustituto.
- Se muestra el payload final en una sección inspeccionable antes de descargar.
- Se soportan Unicode y saltos de línea de forma explícita y probada.
- Los errores no deben borrar los datos válidos que ya introdujo el usuario.

### Diseño

- Color de primer plano y fondo.
- Fondo transparente cuando el formato lo permita.
- Gradientes como opción avanzada, sujetos a validación de contraste.
- Variantes de puntos y ojos/marcadores.
- Logo central con límites de tamaño y advertencias.
- Margen/zona de silencio controlada por reglas de legibilidad.
- Presets visuales de arranque; no se presupone que sean plantillas editables persistentes.

La primera entrega puede limitar el catálogo de formas y presets para priorizar pruebas de lectura.

### Vista previa

- Actualización reactiva ante cambios en contenido y diseño.
- La vista previa y las exportaciones usan el mismo modelo de diseño.
- El usuario puede volver a editar el payload sin reiniciar el flujo.
- Los errores de generación se muestran de manera recuperable.

### Exportación

- SVG: salida canónica y vectorial.
- PNG: exportación raster con dimensiones en píxeles seleccionables.
- PDF: candidato posterior; se habilita solo si se demuestra paridad visual y decodificación/impresión fiable.
- EPS, JPG y WebP no forman parte del compromiso inicial.

## 5. Requisitos no funcionales

- Generación local; ninguna solicitud de red debe contener el payload.
- Sin autenticación, API, base de datos, analítica ni telemetría en el MVP.
- Diseño responsive y accesible.
- Rendimiento adecuado para payloads dentro de la capacidad del estándar QR.
- Sin bloqueos prolongados de UI en interacciones normales.
- Errores y estados vacíos comprensibles.
- Compatibilidad de navegadores objetivo definida y probada antes del lanzamiento.

## 6. Reglas de legibilidad

- El margen de referencia inicial será de al menos cuatro módulos de zona de silencio.
- Contraste y color deben evaluarse sobre la combinación real de foreground/background.
- Gradientes, transparencias, fondos con imagen, formas y logos pueden reducir la lectura.
- El nivel L/M/Q/H debe ser configurable y su impacto explicado.
- El nivel H no garantiza lectura ni compensa cualquier diseño.
- Un QR final debe pasar pruebas automáticas de decodificación para ser aceptado como exportación válida.

## 7. Restricciones y exclusiones

- No migrar código PHP ni replicar endpoints AJAX.
- No almacenar QR ni payloads en el servidor.
- No incorporar QR dinámico en la misma implementación inicial.
- No aceptar SVG de usuario sin un proceso de sanitización explícito.
- No incluir funciones que dependan de credenciales o servicios externos.

## 8. Métricas de aceptación del MVP

- Todos los tipos iniciales generan payloads válidos en casos positivos y rechazan casos inválidos.
- Las salidas SVG y PNG pueden decodificarse en una matriz representativa de pruebas.
- No hay solicitudes de red con datos del usuario durante la generación.
- Lint, TypeScript, unit tests, pruebas de integración aplicables y build pasan.
- Los flujos principales funcionan con teclado, lector de pantalla básico y viewport móvil.

## 9. Decisiones pendientes antes de congelar el PRD

- Versión de vCard a soportar inicialmente.
- Política exacta de teléfono y códigos de país.
- Motor QR aceptado en ADR-0004; interoperabilidad ECI/UTF-8 pendiente de gate previo al release.
- Catálogo inicial de estilos y presets.
- Dimensiones máximas y presets de exportación PNG.
- Persistencia de contenido excluida del MVP; cualquier cambio requiere decisión del PO.
