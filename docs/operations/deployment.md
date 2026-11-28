# Despliegue y operación

## Modelo de despliegue previsto

QR Studio debe poder desplegarse como sitio estático. Render Static Site es el destino inicial propuesto, no una configuración ya creada ni un despliegue ejecutado.

## Requisitos

- Build de producción genera assets estáticos.
- No requiere runtime Node en producción.
- No requiere variables de entorno con secretos.
- No requiere base de datos ni backend.
- Las rutas de SPA deben tener fallback a index.html si se incorpora routing.
- Configurar headers seguros y política CSP compatible con las dependencias elegidas.
- Mantener HTTPS.

## CI esperado

- Instalación reproducible desde lockfile.
- Lint.
- Typecheck.
- Unit tests.
- Integration tests relevantes.
- Build.
- E2E en el entorno aprobado.

## Restricciones

- No crear servicios, dominios, variables ni despliegues sin autorización.
- No activar auto-deploy antes de aprobar el flujo de release.
- No introducir trackers o servicios de generación QR externos.
- No afirmar que el sitio está en producción hasta verificar la URL y una prueba de extremo a extremo.
