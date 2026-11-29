# Sprint 004 — Export Studio: resultados de implementación y remediación

**Estado:** listo para revisión arquitectónica y del Product Owner; no aceptado ni fusionado. ADR-0006 permanece propuesto.
**Rama / PR:** `sprint/004-export-studio` / [PR #4](https://github.com/SalvadorAndrade/qr-studio/pull/4).
**Base autorizada:** `main` en `fe5b4b50d947fbd443f5e6a644c4395d027ecc12`.
**Contexto de remediación:** `078d611ac31b97b9181f76c08b241887569b38a0`.
**Entorno local:** Node.js 24.22.3, npm 11.19.1, Vite 8.4.0, Chromium 159.0.8154.6 (Playwright headless).
**Datos:** fixtures sintéticos. No se usaron datos reales ni servicios externos.

## Resumen

La remediación QR-004-01 a QR-004-05 endurece el ciclo de vida de las operaciones, serializa la preparación gráfica no cancelable, rasteriza SVG de forma vectorial a la escala del gate y verifica directamente la igualdad binaria y textual del decoder. Se conserva intacto el SVG canónico descargable. Se añadió una advertencia accesible para PNG de 4096 px. Las pruebas locales cubren los archivos descargados, carreras y regresiones aprobadas.

El Product Owner trasladó la medición del pico total de memoria y la estabilidad en hardware físico a Sprint 005 como gate obligatorio de release. No se midieron en esta remediación. El buffer RGBA medido no se presenta como pico total.

## Remediaciones y evidencia

| Hallazgo | Cambio | Evidencia ejecutada |
|---|---|---|
| QR-004-01 | `useExportStudio` asigna un identificador monotónico a cada intento. Progreso, éxito, error y limpieza verifican el id y la identidad del snapshot. Cancelar, editar, cambiar formato, cambiar resolución, cambiar snapshot o desmontar invalida antes de cancelar. | Pruebas de hook: cancelación y reintento del mismo snapshot; callback de progreso y éxito tardíos; error tardío tras cambiar el snapshot; doble inicio en el mismo ciclo; desmontaje/cambio invalida la operación previa. |
| QR-004-02 | `ExportService` serializa la preparación de `ImageBitmap`. Durante `Image.decode()` no inicia otro renderer ni otro Worker; tras cancelación o timeout, solo la solicitud vigente continúa cuando la anterior resuelve o falla. Un bitmap obsoleto se cierra antes de liberar el turno. | Pruebas con promesas controladas a 4096 px y timeout: concurrencia máxima de preparación igual a 1, bitmap tardío cerrado, ningún Worker obsoleto y reintento posterior. Las APIs gráficas no abortables no se anuncian como cancelables. |
| QR-004-03 | La copia local de rasterización se crea leyendo el Blob SVG exacto y cambiando únicamente `width`/`height` intrínsecos al tamaño de verificación 1024/2048 px. El Worker exige dimensiones exactas del bitmap fuente; el PNG no amplía un bitmap de baja resolución. El Blob SVG de descarga sigue siendo byte idéntico al SVG canónico. | Playwright descargó SVG y PNG reales; comparación byte a byte del SVG con el preview, dimensiones fuente del gate, y decodificación independiente exacta para SVG/PNG, gradiente, transparencia, logo y fixture denso. |
| QR-004-04 | `payloadMatchesExactly` es la función de comparación usada por el Worker. Comprueba bytes UTF-8 y texto cuando existe; `null`, discrepancias o excepciones fallan cerrados. | Pruebas directas: éxito exacto, bytes distintos con texto igual, texto distinto con bytes iguales, `null`, decoder sin texto y resultado malformado que lanza. E2E valida doble clic y cambios en vuelo de payload, formato, resolución y diseño; solo se descarga el snapshot vigente. |
| QR-004-05 | Métricas, margen de bundle, estados de aceptación y checkpoint se reconciliaron. Se mantiene la excepción autorizada de memoria como gate S005, sin declarar el pico medido. | Resultados y metodologías abajo; revisión final con `git diff --check origin/main...HEAD` documentada tras versionar esta evidencia. |

## Resolución alta y memoria

- PNG predeterminado: 1024 px; máximo: 4096 px, sin reducir la resolución en silencio.
- Al seleccionar 4096 px, incluido el valor personalizado equivalente, la interfaz comunica que la verificación lee al menos un buffer RGBA de 64 MiB y que el navegador necesita memoria gráfica adicional. El aviso es visible, accesible y está asociado al campo de resolución.
- Para PNG 4096 se verificaron el Blob final, sus dimensiones 4096 × 4096, la transparencia y la decodificación sin downsampling. `ImageData.data.byteLength` observado fue 67,108,864 bytes (64 MiB) para la lectura del decoder.
- Canvas, `ImageBitmap`, URLs temporales y buffers de verificación se liberan conforme al flujo existente. Se mantiene single-flight durante preparación gráfica y una exportación Worker activa por servicio.
- **No medidos:** pico total combinado del navegador/Worker/canvas/GPU ni estabilidad en dispositivo físico. Ambos quedan en Sprint 005 como gate obligatorio de release; esta remediación no inició S005. Si el pico no puede observarse completamente, se documentará el límite y se pedirá decisión explícita al PO antes del release.

## Dependencias y bundle final

No se añadieron dependencias. Se mantienen `qrcode@1.5.4` como encoder único y `jsqr@1.4.0` como decoder local en Worker diferido.

| Medición | Entrega inicial S004 | Tras remediación | Método / presupuesto |
|---|---:|---:|---|
| JS inicial gzip | 150.07 kB | **150.43 kB** | Reporte Vite; presupuesto aprobado 154.85 kB; margen final 4.42 kB. |
| Worker + jsQR lazy, gzip | 48.58 kB | **48.574 kB** (48,574 bytes) | `node:zlib.gzipSync`, nivel 9; objetivo 75 kB. Raw final: 135,633 bytes. |
| JS inicial gzip, método alternativo | — | 148.699 kB (148,699 bytes) | `node:zlib.gzipSync`, nivel 9; no se compara directamente con la cifra de Vite. |
| CSS inicial gzip | 10.79 kB | 10.84 kB | Reporte Vite. |

La cifra inicial de 150.07 kB dejaba 4.78 kB, no 4.80 kB. El margen final tras cambios es 154.85 − 150.43 = 4.42 kB según el reporte Vite. Las cifras de zlib se reportan separadas por usar otro método. `qrcode` continúa fuera del Worker, `jsQR` no se solicita durante la edición inicial y el chunk diferido queda bajo el objetivo aprobado.

## Tiempos de exportación observados

Corrida final E2E en Chromium headless local. `Wall` es tiempo de solicitud a estado listo; `source` es preparación del SVG a bitmap; los campos Worker son mediciones informadas por el Worker. Son observaciones de esta ejecución, no garantías de rendimiento.

| PNG | Fixture | Wall ms | Source ms | Worker ms | Render ms | Decode ms | Buffer RGBA bytes | Blob final bytes |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 512 | URL sintética | 129 | 15.2 | 29.0 | 5.7 | 22.9 | 1,048,576 | 11,810 |
| 1024 | URL sintética | 427 | 17.9 | 66.0 | 10.5 | 55.3 | 4,194,304 | 30,192 |
| 2048 | URL sintética | 532 | 16.5 | 188.1 | 25.1 | 162.9 | 16,777,216 | 94,420 |
| 4096 | URL sintética | 828 | 22.7 | 708.4 | 86.3 | 621.9 | 67,108,864 | 339,517 |
| 740 | 1,600 caracteres, QR v40 | 243 | 13.7 | 76.0 | 7.0 | 68.8 | 2,190,400 | 43,073 |

## Matriz de archivos y decodificación

Los E2E usan Playwright para capturar descargas completas y ejecutar jsQR en el proceso de prueba, separado de la UI y del Worker. Se comprueba payload exacto (texto y `TextEncoder` bytes), nombre y MIME neutros; se valida PNG con sus dimensiones reales y SVG byte idéntico al preview. Esto demuestra el comportamiento de esta combinación de decoder/artefacto y no garantiza interoperabilidad física.

| Caso sintético | Artefacto descargado | Resultado verificado |
|---|---|---|
| Website URL | SVG y PNG 512/1024/2048/4096 | Decode exacto; nombres, MIME y dimensiones esperados. |
| Plain Text Unicode | SVG | Acentos, CJK, emoji y salto de línea exactos. |
| Email | SVG | `mailto:` con caracteres reservados, Unicode y CRLF exactos. |
| Phone | SVG | URI `tel:` exacta. |
| Wi-Fi | SVG | Escapes de SSID/contraseña, Unicode y flag oculto exactos. |
| vCard | SVG | vCard 3.0 y CRLF exactos. |
| Gradiente, preset, logo | SVG/PNG | SVG idéntico al preview; PNG decodificado; logo raster sintético embebido. |
| Fondo transparente | PNG 512–4096 | Alpha del archivo conservado; buffer de verificación sobre blanco; no se altera el Blob. |
| Denso, versión 40 | PNG 740 | Decode exacto al mínimo aprobado; 512 y 739 bloqueados; 740 aceptado. |
| Negativos del decoder | Solo unit | Null, bytes, texto y error de propiedad malformada rechazan la coincidencia. |
| Carrera / snapshot obsoleto | Descarga actual | Cambios de payload, formato, resolución o diseño y doble clic no habilitan ni descargan el resultado anterior. |

## Pruebas locales y privacidad

Comandos ejecutados con Node.js 24.22.3 y npm 11.19.1:

| Comando | Resultado |
|---|---|
| `npm ci` | Pasa desde `package-lock.json`; 253 paquetes, 0 vulnerabilidades reportadas. |
| `npm run lint` | Pasa. |
| `npm run typecheck` | Pasa. |
| `npm test` | 115 pruebas, 10 archivos; todas pasan. |
| `npm run build` | Pasa; bundle final arriba. |
| `npm run test:e2e` | 27 pruebas Chromium; todas pasan. |
| `npm audit --offline --audit-level=high` | Pasa; 0 vulnerabilidades reportadas por la caché disponible. |
| `git diff --check origin/main...HEAD` | Ejecutado después de versionar evidencia: pasa. |

Los E2E verifican cero requests a orígenes externos durante los flujos observados, storage local y de sesión vacío, carga diferida del Worker, Axe sin infracciones en el panel, navegación/descarga por teclado y responsive 360/768/1440 px. No se registra ni persiste contenido. No se ejecutó CI remoto ni despliegue.

## Accesibilidad y capturas reales

El aviso 4096 px usa texto visible, se asocia a la entrada personalizada por `aria-describedby`, pasa Axe cuando se muestra y permanece disponible con teclado. Se actualizaron solo las capturas que muestran el estado verificado 4096 px; las capturas no afectadas se conservaron sin cambios.

- [Export Studio — escritorio](sprint-004-export-desktop.png)
- [Export Studio — tablet](sprint-004-export-tablet.png)
- [Export Studio — móvil](sprint-004-export-mobile.png)
- [Formato y resolución](sprint-004-format-resolution.png)
- [Archivo verificado](sprint-004-verified-file.png)
- [Descarga iniciada](sprint-004-download-initiated.png)
- [Gradiente SVG](sprint-004-svg-gradient-verified.png)
- [PNG transparente, resolución 4096 y aviso de memoria](sprint-004-transparent-4096-verified.png)
- [Logo sintético](sprint-004-logo-export.png)
- [Error recuperable](sprint-004-recoverable-error.png)
- [Guardia de QR denso](sprint-004-resolution-guard.png)

## Criterios CA-004-01 a CA-004-12

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-004-01 | Cumplido | Seis payloads y personalización regresiva; `qrcode` único; exportación desde SVG canónico. |
| CA-004-02 | Cumplido | Descargas SVG byte idénticas al preview; logo autocontenido, geometría y quiet zone preservadas; copia de rasterización separada. |
| CA-004-03 | Cumplido | PNG real con tamaño exacto, alpha, logo, guardia de densidad y decode final sin downsampling. |
| CA-004-04 | Cumplido | `jsqr@1.4.0` runtime, local y diferido; Vite build bajo el objetivo gzip lazy de 75 kB. |
| CA-004-05 | Cumplido | Gate lee el Blob final; compara bytes/texto; bloquea null, mismatch, excepción, error, timeout o escala inválida. |
| CA-004-06 | Cumplido | Id monotónico, cancelación/reintento, single-flight gráfico, timeout, cleanup y pruebas de respuestas obsoletas. |
| CA-004-07 | Cumplido | Descargas reales SVG/PNG con MIME y nombres neutros; copy no afirma guardado confirmado por el navegador. |
| CA-004-08 | Cumplido | Archivos reales decodificados para seis payloads, formatos, resoluciones y casos de diseño/carrera indicados arriba. |
| CA-004-09 | Cumplido | Estados, foco, teclado, Axe, reduced-motion regresivo, responsive y aviso de memoria accesible. |
| CA-004-10 | Cumplido | Solo procesamiento local; no requests externos en E2E, storage vacío y liberación de recursos gráficos. |
| CA-004-11 | Cumplido con excepción aprobada | Bundle, tiempos y bytes RGBA medidos. El pico total y estabilidad física quedan como gate obligatorio S005 por autorización explícita del PO; no están medidos. |
| CA-004-12 | Cumplido | Batería local completa, diff check final, ADR-0006 propuesto y resultados/checkpoint versionados en PR #4. |

## Limitaciones, riesgos y pendientes

1. ADR-0006 sigue propuesto; requiere revisión arquitectónica y aceptación del PO.
2. El pico total de memoria y la estabilidad de exportaciones repetidas/cancelaciones/reintentos en hardware físico no se midieron en S004. Son gates obligatorios antes de release en S005.
3. `qrcode` no emite ECI explícito. La decodificación local Unicode no sustituye pruebas de cámaras iOS/Android y lectores físicos previstos para S005.
4. jsQR valida software a escalas probadas, no interoperabilidad semántica ni escaneabilidad universal.
5. El margen de JS inicial es 4.46 kB gzip Vite; futuros cambios podrían exceder el presupuesto.

## Estado de entrega

Las cinco remediaciones autorizadas están implementadas y verificadas localmente. El PR #4 permanece abierto; no se fusionó, desplegó ni ejecutó CI remoto. Próximo paso: revisión arquitectónica y revisión visual/producto, seguida de aceptación del Product Owner. No iniciar Sprint 005.
