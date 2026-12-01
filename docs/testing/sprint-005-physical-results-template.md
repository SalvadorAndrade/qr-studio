# Sprint 005 — Plantilla de resultados físicos

Copiar una vez por sesión. No incluir información personal, contraseñas reales, direcciones IP públicas ni identificadores privados.

## Entorno

| Campo | Resultado |
|---|---|
| Fecha, hora y zona horaria |  |
| Commit y rama exactos |  |
| Responsable / observador |  |
| ID único de sesión |  |
| Red privada y pantalla anfitriona |  |
| Dispositivo iOS / modelo / SO |  |
| Safari y lector / versiones |  |
| Dispositivo Android / modelo / SO |  |
| Chrome y lector / versiones |  |
| Límite de evidencia (fotos, herramientas) |  |

Asigne un ID por dispositivo (por ejemplo `s005-20261129-ios01-session01`) y un ID incremental por intento (`attempt-001` en adelante). No incluya identificadores personales.

## Escaneo

Por lector y fixture: detección `sí/no`; texto exacto observable; significado/acción ofrecida; no se ejecutó ninguna acción; tamaño y resolución de la imagen; distancia, ángulo, luz; resultado, duración y referencia a evidencia local.

| Fixture | Lector | Detección | Texto exacto / límite | Semántica ofrecida | Condición | Evidencia / resultado |
|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |

Si la guarda aprobada de densidad bloquea una exportación a 512 px, escriba `BLOCKED BY APPROVED DENSITY GUARD`; no fuerce la exportación ni reduzca el contenido.

## Exportaciones PNG

| Resolución solicitada | Dimensiones reales | Bytes del archivo | Formato/nombre | Lectura en iOS | Lectura en Android | Tiempo | Evidencia |
|---:|---:|---:|---|---|---|---:|---|
| 512 |  |  |  |  |  |  |  |
| 1024 |  |  |  |  |  |  |  |
| 2048 |  |  |  |  |  |  |  |
| 4096 |  |  |  |  |  |  |  |

## Diez exportaciones sucesivas a 4096 px

| # | ID de intento | Duración | Bytes | Validó / descargó | Cierre / recarga / error | Memoria observada y proceso | Nota |
|---:|---|---:|---:|---|---|---|---|
| 1 |  |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |  |
| 3 |  |  |  |  |  |  |  |
| 4 |  |  |  |  |  |  |  |
| 5 |  |  |  |  |  |  |  |
| 6 |  |  |  |  |  |  |  |
| 7 |  |  |  |  |  |  |  |
| 8 |  |  |  |  |  |  |  |
| 9 |  |  |  |  |  |  |  |
| 10 |  |  |  |  |  |  |  |

## Cancelación/reintento y cambios en vuelo

| Grupo | Intento / ID | Canceló antes de terminar | Reintento actual verificado | Formato/diseño cambiado durante validación | Descarga obsoleta | Error/recuperación/evidencia |
|---|---|---|---|---|---|---|
| Cancelación y reintento |  |  |  | N/A |  |  |
| Cambio en vuelo |  | N/A |  |  |  |  |

## Memoria y estabilidad

| Momento | Herramienta | Proceso/renderer/Worker | JS heap | Canvas/GPU | RSS total expuesto | Frecuencia/unidad | Límite |
|---|---|---|---:|---:|---:|---|---|
| Baseline tras 60 s |  |  |  |  |  |  |  |
| Pico observado |  |  |  |  |  |  |  |
| Recuperación tras 60 s |  |  |  |  |  |  |  |

Pico total combinado del navegador: `medido / no observable / parcial`. Si es parcial, identifique lo que quedó fuera. Buffer RGBA de 4096 px (referencia, no total): 67,108,864 bytes.

| Métrica descriptiva | p50 | p95 | Método |
|---|---:|---:|---|
| Tiempo de validación/export |  |  |  |
| Tiempo de preparación |  |  |  |
| Memoria observada |  |  |  |

## Resultado de gates físicos

| CA | PASS / FAIL / BLOCKED / WAIVER APPROVED | Evidencia | Limitación | Próxima acción / decisión PO |
|---|---|---|---|---|
| CA-005-02 dispositivos físicos |  |  |  |  |
| CA-005-03 escaneo seis tipos |  |  |  |  |
| CA-005-04 ECI/Unicode |  |  |  |  |
| CA-005-06 pico total de memoria |  |  |  |  |
| CA-005-07 estabilidad física |  |  |  |  |
| CA-005-10 zoom, teclado, lector de pantalla y accesibilidad manual |  |  |  |  |

## Revisión manual de accesibilidad (CA-005-10)

No use viewport reducido como sustituto de zoom real. Registre el ajuste de `prefers-reduced-motion`, método/herramienta de contraste, dispositivo/SO, navegador/lector y versiones. Describa foco visible, orden de teclado, anuncios `aria-live`, errores/recuperación y evidencia.

| ID intento | Dispositivo/SO | Navegador/lector y versión | Zoom real / escala | Teclado y foco | aria-live / lector | Contraste y método | Reduced motion | Resultado / evidencia / limitación |
|---|---|---|---|---|---|---|---|---|
|  |  |  | 200% /  |  |  |  |  |  |

No convertir una prueba omitida, no observable o simulada en `PASS`. No se autoriza el release por el llenado de esta plantilla.
