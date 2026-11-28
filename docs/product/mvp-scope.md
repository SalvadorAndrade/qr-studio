# Alcance del MVP

Este documento separa lo comprometido como dirección inicial de las capacidades que deben permanecer fuera del primer release.

**Estado:** alcance aprobado por el propietario el 2026-11-28.

## Incluido en el MVP

| Área | Capacidad |
|---|---|
| Aplicación | SPA React, responsive, cliente-first |
| Uso | Anónimo, sin registro |
| QR | Estático, generado localmente |
| Payloads | URL, texto, email, teléfono, Wi-Fi, vCard |
| Validación | Esquemas y validadores por tipo |
| Vista previa | Reactiva y fiel al export |
| Diseño | Colores, fondo, transparencia controlada, estilos iniciales de puntos y ojos |
| Logo | Carga local de imagen raster con límites; SVG queda condicionado a sanitización |
| Calidad | Corrección L/M/Q/H, margen seguro, advertencias de contraste y lectura |
| Exportación | SVG y PNG |
| Hosting | Sitio estático, sin servidor de aplicación |

## Fuera del MVP

- QR dinámico y enlaces de redirección.
- Estadísticas de escaneo, analítica y seguimiento.
- Cuentas, login, perfiles y sincronización.
- Backend, base de datos, APIs propias.
- Lotes, carpetas, ZIP y administración de campañas.
- Guardado en la nube y colaboración.
- PDF, EPS, JPG y WebP como compromisos de lanzamiento.
- MeCard, redes sociales, WhatsApp, Skype, Zoom, PayPal y Bitcoin como alcance inicial.
- Carga de SVG arbitrario sin sanitización.

## Criterios de salida

1. Se generan correctamente los seis tipos iniciales.
2. Cada tipo cuenta con validación y pruebas de payload.
3. El código exportado se puede decodificar desde SVG y PNG.
4. La aplicación no transmite payloads ni archivos a terceros.
5. Los controles de diseño no permiten exportar silenciosamente configuraciones que fallen las pruebas críticas.
6. La documentación y las decisiones técnicas reflejan el comportamiento real.

## Regla de control de alcance

Cualquier capacidad no listada en “Incluido” requiere una decisión del propietario antes de entrar a un sprint. Las propuestas no se convierten automáticamente en compromisos.
