# Sprint 005 — Protocolo de pruebas físicas

**Estado:** pendiente de coordinación y ejecución por el Product Owner. No se ha iniciado un servidor accesible por LAN ni se han probado dispositivos físicos. Este documento describe el procedimiento; no es evidencia de ejecución.

## 1. Preparación del build local

Use un Mac o PC de confianza dentro de una red privada controlada y un teléfono físico conectado a la misma red. Coordine la sesión con el Product Owner antes de abrir el servidor. No use una red pública, túnel, port forwarding, VPN de exposición ni alojamiento externo.

Desde la rama del PR:

```sh
npm ci
npm run build
npm run preview -- --host 0.0.0.0 --port 4173 --strictPort
```

Obtenga la dirección IPv4 privada del equipo anfitrión y abra `http://<IPv4-privada>:4173/` en el navegador del teléfono. El servidor escucha en la LAN solo durante la sesión coordinada; el CSP mantiene Workers, imágenes y conexiones en el mismo origen. No introduzca datos reales. Al terminar, detenga `vite preview` con `Ctrl+C` y cierre el navegador.

Si el firewall, aislamiento de clientes o política de red impide la conexión, no cambie el router ni publique el servidor. Registre el bloqueo y coordine una red privada permitida con el PO.

## 2. Inventario de entorno

Complete una fila por dispositivo y lector. Registre versión completa, no solo el nombre comercial.

| ID | Dispositivo / modelo | SO y versión | Navegador y versión | Lector de QR y versión | Red / pantalla | Observaciones |
|---|---|---|---|---|---|---|
| D1 |  |  | Safari iOS | Cámara nativa / lector |  |  |
| D2 |  |  | Chrome Android | Cámara nativa / lector |  |  |
| Host |  |  | Navegador de escritorio | N/A | Pantalla y resolución |  |

Se requiere un iPhone y un Android físico modesto. No sustituyen estos equipos un emulador, WebKit automatizado ni Chromium automatizado. No instale lectores adicionales para completar la matriz; registre los que ya están disponibles.

## 3. Fixtures y reglas de lectura

Use solo [`tests/fixtures/sprint-005-physical-fixtures.json`](../../tests/fixtures/sprint-005-physical-fixtures.json). Todas las credenciales, personas, teléfonos, URLs, contraseñas y redes son datos sintéticos. La contraseña Wi-Fi de prueba no debe coincidir con una red existente.

Asigne a cada sesión y dispositivo un identificador único antes de comenzar, por ejemplo `s005-20261129-ios01-session01` y `s005-20261129-android01-session01`. Use también un número incremental por operación (`attempt-001`, `attempt-002`, …); no reutilice identificadores entre dispositivos. Adjunte cada evidencia solo a una fila/ID. Registre el commit exacto, fecha local y UTC, modelo y sistema operativo completos, navegador/lector y versión.

Para cada caso:

1. Genere el QR en QR Studio desde los campos indicados. Compruebe el tipo, el payload visible al inspeccionarlo y el nivel ECC esperado.
2. Muestre el código en la pantalla del equipo anfitrión. Registre tamaño visible, brillo, distancia, ángulo y condiciones de luz. Use el archivo descargado localmente cuando el caso especifique una resolución.
3. Escanee con cada lector inventariado. Registre por separado **detección**, **texto exacto observable** y **acción semántica ofrecida**. No pulse enlaces, no llame, no envíe correo, no conecte a Wi-Fi y no importe vCards.
4. Guarde capturas o notas sin datos personales. Una captura del QR y la pantalla de vista previa es evidencia; una pantalla que solo ofrece una acción no demuestra el contenido exacto.
5. Repita las filas Unicode y de diseño en ambos dispositivos. No generalice resultados de un lector a todos los lectores.

### Matriz de escaneo

| Caso | Fixture | iOS: detección / texto / semántica | Android: detección / texto / semántica | Evidencia y notas |
|---|---|---|---|---|
| URL | `url-ascii` |  |  |  |
| Texto ASCII | `text-ascii` |  |  |  |
| Email / percent-encoding | `email-unicode` |  |  |  |
| Teléfono | `phone-reserved-example` |  |  |  |
| Wi-Fi / escapes / CJK / emoji | `wifi-delimiters-unicode` |  |  |  |
| vCard / CJK | `vcard-unicode` |  |  |  |
| Texto con acentos | `unicodeTextCases.accented-latin` |  |  |  |
| Texto CJK | `unicodeTextCases.cjk` |  |  |  |
| Texto emoji | `unicodeTextCases.emoji` |  |  |  |
| Denso, byte mode, Q | `capacityRecipes.dense-byte-mode` |  |  |  |
| Casi capacidad, numérico, L | `capacityRecipes.near-capacity-numeric` |  |  |  |

### ECI y Unicode

`qrcode@1.5.4` codifica los datos de texto como UTF-8 en byte mode, pero no agrega ECI. El decoder automatizado jsQR recupera exactamente las muestras Unicode; esto no demuestra que una cámara física interprete el charset como UTF-8. En las filas ASCII, acentuada, CJK y emoji, registre los bytes/textos que el lector muestre, sustituciones, mojibake, truncamiento o ausencia de texto. No cambie el encoder ni proponga una solución ECI durante la sesión; un cambio requiere decisión adicional del PO.

## 4. Diseño y artefactos

Pruebe cada variante con datos de la matriz. Mantenga el QR en blanco sólido para usarlo como control y registre cualquier cambio antes de escanear.

| Variante | Acción |
|---|---|
| Gradiente | Preset `ocean`; escanee en pantalla y registre detección y texto. |
| Logo | Use `synthetic-logo.webp`, ECC H y 8%; nunca use una marca ni retrato real. |
| Transparencia | Exporte con fondo transparente y muestre el PNG sobre blanco. Registre el visor utilizado y cualquier halo o pérdida de contraste. |
| Alta densidad | Use las dos recetas de capacidad; verifique versión, ECC y bytes UTF-8 antes de evaluar. |
| Preset / formas | Repita con al menos `classic`, `ocean` y un estilo redondeado permitido. No use combinaciones invalidadas por las guardas. |

Para `exportPixelSizes`, seleccione y exporte PNG de **512, 1024, 2048 y 4096 px**. Registre el tamaño real del archivo, nombre neutral, dimensión leída localmente y resultado de escaneo desde pantalla. No reduzca imágenes ni cambie el nivel ECC para conseguir un resultado. Si el QR denso activa la guarda y bloquea 512 px, registre `BLOCKED BY APPROVED DENSITY GUARD`; esa salida es esperada y no debe forzarse con menos contenido, downsampling ni cambio silencioso de ECC. Continúe con 1024/2048/4096 cuando cada tamaño pase la evaluación de densidad.

## 5. Revisión física/manual de accesibilidad (CA-005-10)

Registre cada revisión con un identificador de intento y este inventario mínimo. No sustituya el zoom real por reducir el viewport CSS ni use el resultado de Axe como aprobación manual.

1. En escritorio, cargue el build coordinado en el navegador declarado y ajuste el **zoom real del navegador a 200%**. Registre el tamaño de ventana y escala del sistema. Recorra creación, personalización, validación y descarga; compruebe que controles, estados, mensajes, preview y diálogo de descarga siguen visibles y operables sin desplazamiento horizontal inesperado.
2. Recorra toda la interfaz únicamente con teclado: Tab, Shift+Tab, Enter, Space, Escape cuando aplique. Registre el orden, indicador visible de foco, retorno de foco tras errores/cambios, controles inaccesibles y cualquier trampa.
3. Active un lector de pantalla disponible (VoiceOver en macOS/iOS, TalkBack en Android o NVDA si ya está instalado). Registre versión, idioma/voz y el anuncio de etiquetas, encabezados, errores y los estados `aria-live` de validación, progreso, resultado, cancelación y recuperación. No instale software nuevo para completar la matriz.
4. Active `prefers-reduced-motion` mediante el ajuste real del sistema/dispositivo y confirme que animaciones no esenciales se reducen. Registre el ajuste utilizado.
5. Evalúe texto, foco y controles con contraste suficiente usando el método/herramienta declarados; anote colores, resultado y limitación del instrumento. No infiera contraste solo por captura.
6. En móvil, repita teclado externo si está disponible, lector de pantalla, aumento de texto/zoom del sistema y recorrido de los seis formularios. Registre si el método de ampliación equivale a zoom real del navegador en ese SO.

Matriz manual:

| ID de intento | Dispositivo / SO | Navegador / lector y versión | Zoom real / escala | Teclado y foco | aria-live / lector | Contraste | Reduced motion | Resultado / evidencia |
|---|---|---|---|---|---|---|---|---|
|  |  |  | 200% /  |  |  |  |  |  |

Marque cada fila `PASS`, `FAIL` o `BLOCKED`, con evidencia y limitación. `BLOCKED` se usa si el dispositivo, lector, herramienta o zoom no están disponibles; no se reemplaza por un resultado automatizado.

## 6. Repetición, cancelación y cambios en vuelo

Por dispositivo físico:

1. Realice **10 exportaciones sucesivas de 4096 px** del fixture `stressRecipe.payload`. Guarde duración de cada validación/exportación, resultado, fallos, cierre o recarga, descargas inesperadas y tamaño del archivo.
2. Realice **5 cancelaciones y reintentos**. Inicie una validación 4096 px, cancele mientras el estado todavía sea comprobable y reintente. Si una validación termina antes de poder cancelarse, registre el caso como tal; no simule una cancelación exitosa.
3. Realice **5 cambios en vuelo** de formato o diseño durante la validación. Alterne SVG/PNG, resolución o un preset permitido. Compruebe que un archivo viejo no queda habilitado ni se descarga.
4. Tras cada grupo, deje la página inactiva durante 60 segundos y tome otra lectura de memoria si la herramienta lo permite. Repita la secuencia solo si el PO aprueba el tiempo disponible.

## 7. Memoria: metodología y límites

Antes del primer export, deje la página abierta y estable 60 segundos; registre baseline. Tome lecturas con la herramienta nativa disponible antes, durante cada exportación y 60 segundos después. Use la mayor frecuencia que la herramienta permita y anótela. Registre unidades, proceso/renderer, Worker si es separable, JS heap, canvas/GPU y RSS; no sume mediciones que se solapan.

En Android se puede conectar Chrome DevTools remoto para observar el heap del tab y el proceso expuesto por el dispositivo, si el modelo lo permite. En iOS use Web Inspector de Safari para las métricas que realmente exponga. Si el sistema no ofrece un pico de memoria combinado del navegador, renderer, Worker, canvas/GPU y proceso, marque el total como **no observable** e indique exactamente qué sí observó. El buffer RGBA de 64 MiB a 4096 px solo representa `ImageData.data`; nunca se reporta como pico total.

No instale herramientas pagadas ni envíe capturas, perfiles o contenido a servicios externos. Si el pico total combinado no puede medirse, el gate CA-005-06 sigue `BLOCKED` y el PO debe emitir una decisión explícita antes del release. No deduzca estabilidad de una lectura aislada.

## 8. Informe y cierre

Copie [`sprint-005-physical-results-template.md`](./sprint-005-physical-results-template.md) por sesión. Adjunte evidencia local, fecha, commit probado, modelos, versiones, lector, estado por fila, tiempos, fallos y límites. Marque pruebas no ejecutadas como `BLOCKED`; no complete resultados a partir de la automatización Playwright. Devuelva los resultados al repositorio mediante el PR o un cambio aprobado por el PO. El servidor LAN debe permanecer detenido después de la sesión.
