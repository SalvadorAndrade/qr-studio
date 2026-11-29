# ADR-0006 — Gate local de validación para exportaciones

**Status:** Aceptado por el Product Owner el 2026-11-29, con limitaciones y gates S005 documentados.
**Fecha:** 2026-11-28.

## Contexto

Sprint 004 agrega archivos SVG y PNG descargables. Cada archivo debe representar el snapshot actual del contenido y diseño y superar una decodificación local independiente antes de habilitar la descarga. La validación debe fallar de forma cerrada, usar el `jsqr@1.4.0` aprobado por DC-024, permanecer diferida y evitar enviar payloads o imágenes a servicios externos.

## Decisión aceptada

- Mantener `qrcode@1.5.4` como único encoder. El servicio de exportación reutiliza el SVG canónico del preview y no recodifica la matriz.
- Promover únicamente `jsqr@1.4.0` a dependencia runtime fija. Importarlo desde el módulo del Web Worker de Vite, que se crea solo después de una solicitud explícita de validación/exportación.
- Capturar un snapshot inmutable que enlaza payload, SVG, diseño, ECC, formato, resolución, matriz y resultado de calidad. Cualquier cambio cancela el Worker y descarta el resultado preparado.
- Crear el SVG final como Blob UTF-8 `image/svg+xml`, conservando el markup canónico y el nombre neutro `qr-studio.svg`.
- Crear PNG en `OffscreenCanvas` dentro del Worker a partir del mismo SVG y sus dimensiones intrínsecas ajustadas al tamaño solicitado; el `viewBox`, geometría, margen, logo y colores permanecen iguales. Preservar alpha y validar las dimensiones del Blob final.
- Leer el Blob final para validar: `createImageBitmap` del PNG final o rasterizado del Blob SVG exacto; ejecutar jsQR una sola vez por solicitud; exigir igualdad binaria con `TextEncoder(payload)` y, cuando el decoder la expone, igualdad exacta de texto. Componer únicamente el buffer usado para verificación sobre blanco cuando la imagen tiene transparencia; no alterar el archivo.
- Habilitar la descarga solo después de pasar todas las guardas y la verificación. Cualquier excepción, timeout, cancelación, discrepancia, formato/tamaño inesperado o snapshot obsoleto bloquea la descarga. No existe bypass ni fallback silencioso.
- Transferir el `ImageBitmap` al Worker, cerrar recursos gráficos y revocar el Blob URL temporal tras preparar la fuente. Mantener blobs preparados solo mientras el usuario está en la etapa de descarga y limpiarlos al cambiar el snapshot.

## Limitación del navegador y adaptación

En Chromium 159 probado en este sprint, `createImageBitmap(new Blob(svg, {type: 'image/svg+xml'}))` rechaza el SVG con `InvalidStateError: The source image could not be decoded`, aunque el navegador sí muestra el mismo SVG como imagen. La implementación crea un Blob URL local, decodifica ese Blob mediante `HTMLImageElement.decode()` y transfiere el `ImageBitmap` al Worker. La generación PNG en canvas, la lectura del archivo PNG final y la decodificación jsQR siguen en el Worker. La preparación del bitmap es asíncrona, ocurre en el dispositivo y se mide aparte; no crea requests de red.

## Consecuencias y límites

- El chunk JavaScript inicial conserva `qrcode` y no carga jsQR. El decoder/Worker lazy medido queda dentro del presupuesto de DC-028.
- El gate demuestra un round-trip del archivo para el decoder y escala de verificación usados; no demuestra compatibilidad semántica ni escaneabilidad universal con cámaras físicas.
- `qrcode` no emite ECI explícito. La prueba sintética Unicode pasa con jsQR, pero los lectores físicos quedan pendientes para Sprint 005.
- La lectura final de PNG de 4096 × 4096 requiere un buffer RGBA observado de 67,108,864 bytes (64 MiB), además de los recursos gráficos del navegador. El navegador de automatización no ofrece una medición portátil del pico total de memoria de Worker, canvas, ImageBitmap y GPU; ese pico no se presenta como medido y queda como riesgo para dispositivos móviles.
- La creación y descarga usan Blob URLs locales; no se incluye contenido QR en nombres, metadatos, registros, URL de navegación ni almacenamiento persistente.

## Alternativas

1. **Validar el preview y no el artefacto final:** rechazado porque no detecta errores introducidos durante rasterización o preparación del Blob.
2. **Usar `BarcodeDetector` como verificador único:** rechazado por disponibilidad y comportamiento variables y por no cumplir el contrato de bytes exactos.
3. **Decodificar el PNG de 4096 px mediante una copia menor:** rechazado en este sprint; DC-028 exige leer los píxeles del archivo final y prohíbe downsampling del gate sin autorización.
4. **Añadir otro encoder o un servicio remoto:** rechazado por DC-022, ADR-0004 y el alcance client-first.

## Evidencia

- Implementación y mediciones: [`docs/evidence/sprint-004-results.md`](../evidence/sprint-004-results.md).
- Especificación aprobada: [`docs/planning/sprints/sprint-004-export-studio.md`](../planning/sprints/sprint-004-export-studio.md).
- Motor y renderer: [ADR-0004](ADR-0004-qr-engine.md) y [ADR-0005](ADR-0005-controlled-svg-renderer.md).

## Revisión requerida

El arquitecto y Product Owner deben revisar la limitación de render SVG específica del navegador y el riesgo del pico total de memoria antes de aceptar este ADR. Revisión estática favorable y aceptación PO registradas el 2026-11-29; no modifica las decisiones DC-022 a DC-028 aprobadas.

## Remediación QR-004 — evidencia y excepción aprobada

El 2026-11-29 se implementaron las remediaciones autorizadas QR-004-01 a QR-004-05:

- El hook asigna identidad monotónica por intento y descarta callbacks tardíos aunque una solicitud posterior use el mismo snapshot.
- El servicio mantiene una sola preparación gráfica pendiente. Después de cancelación o timeout no inicia otro `Image.decode()` hasta que el anterior resuelve o falla; bitmap obsoleto se cierra antes de liberar el turno. Las APIs del navegador que no aceptan señal de aborto no se presentan como cancelables.
- La verificación SVG deriva una copia desde el Blob SVG exacto y solo ajusta las dimensiones intrínsecas a la resolución aprobada. El bitmap de entrada debe tener exactamente 1024/2048 px; no se amplía un raster de baja resolución. El Blob SVG descargable permanece idéntico al SVG canónico.
- Una función compartida comprueba bytes UTF-8 y texto exacto del decoder. Mismatch, null o excepción bloquean la preparación. La evidencia incluye comparación directa, E2E de carreras y archivos descargados.
- La interfaz avisa de consumo alto en 4096 px. El archivo final se sigue verificando sin downsampling; se observa un buffer RGBA de 64 MiB por lectura.

Por autorización expresa del Product Owner, la medición del pico total de memoria y la estabilidad en hardware físico se trasladan a Sprint 005 como gate obligatorio previo al release. No se midieron ni se sustituyeron por el buffer RGBA. Sprint 005 comprobará observabilidad, metodología, exportaciones repetidas y ciclos de cancelación/reintento con dispositivos físicos; si el pico total no puede medirse, debe documentarse el límite y solicitar decisión explícita al PO antes del release.

Los resultados de esta remediación se registran en [`sprint-004-results.md`](../evidence/sprint-004-results.md); las pruebas locales reportadas son 115 unit tests y 27 E2E. El presupuesto final Vite inicial es 150.43 kB gzip (límite 154.85 kB); Worker+jsQR medido con zlib gzip nivel 9 es 48,574 bytes (objetivo 75 kB). La comparación de métricas y sus métodos está documentada por separado.

La aceptación posterior del PO se registró el 2026-11-29. El decoder sigue demostrando round-trip de software, no interoperabilidad física; `qrcode@1.5.4` no emite ECI explícito. El ADR queda **aceptado** con los gates obligatorios pendientes de S005.

## Aceptación final

PO acepta el ADR y sus limitaciones el 2026-11-29. El arquitecto recomienda conservar la arquitectura; una preparación gráfica no abortable que nunca termine puede impedir reintentos en la misma instancia. Evaluar recuperación en S005 sin acumular recursos ni relajar gate. No se acepta por anticipado el release.
