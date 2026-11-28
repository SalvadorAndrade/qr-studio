# ADR-0001 — QR estático y generación client-first

- **Estado:** propuesta basada en la dirección de producto compartida; pendiente de aprobación formal del propietario.
- **Fecha:** 2026-11-28.

## Contexto

El proyecto busca un generador anónimo, portable y sin backend para la primera versión. El legado QRcdr generaba QR estáticos sin cuentas ni base de datos visible.

## Decisión propuesta

- El MVP genera QR estáticos en el navegador.
- No requiere cuentas, API, base de datos ni almacenamiento de servidor.
- El payload no sale del dispositivo.
- QR dinámico, redirección, edición posterior y analítica quedan fuera del MVP y se evaluarán como producto/fase independiente.

## Consecuencias

**Positivas**
- Menor superficie de ataque y operación.
- Hosting estático y despliegue portable.
- Sin costes de backend ni gestión de datos en el MVP.
- Privacidad sencilla de explicar.

**Trade-offs**
- No se puede editar el destino de un QR ya impreso.
- No hay métricas de escaneo ni gestión centralizada.
- Los proyectos no se sincronizan entre dispositivos.

## Revisión

Si se plantea QR dinámico, requiere nueva arquitectura y ADR; no debe añadirse como un endpoint improvisado al generador estático.
