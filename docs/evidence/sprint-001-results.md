# Sprint 001 — resultados técnicos y evidencia

**Evaluación local:** 2026-11-28.
**Rama:** `sprint/001-foundations`.
**Base autorizada:** `43fa0177bc7be1892d441f29a06a6d12d7fb0fd5`.
**Pull Request:** [#1 Sprint 001 — Application Foundations & Design System](https://github.com/SalvadorAndrade/qr-studio/pull/1).
**Estado:** PR abierto para revisión; no se ejecutó GitHub Actions remoto, no hay despliegue ni merge.

## Resumen

La aplicación React genera y previsualiza en el navegador QR estáticos para URL HTTP(S) y texto. El adaptador usa `qrcode`; el SVG se renderiza desde su matriz pública y contiene una quiet zone de cuatro módulos. SVG y PNG se ejercitaron técnicamente y fueron decodificados con `jsQR` en Chromium. El proyecto no envía contenido ni lo guarda en localStorage/sessionStorage.

El alcance se mantuvo en URL y texto para la UI. Email URI, teléfono URI, Wi-Fi y vCard son fixtures sintéticos para el spike; no existen builders ni formularios para ellos. La comparación de motores y el ADR propuesto se encuentran en este documento y en [ADR-0004](../decisions/ADR-0004-qr-engine.md).

## Versiones verificadas

| Herramienta/dependencia | Versión | Uso | Licencia |
|---|---:|---|---|
| Node.js | 24.22.3 | runtime fijado por `.nvmrc` y `engines` | MIT |
| npm | 11.19.1 | instalación reproducible con lockfile | Artistic-2.0 |
| React / React DOM | 19.3.1 | UI | MIT |
| Vite / plugin React | 8.4.0 / 6.3.0 | dev server y build | MIT |
| TypeScript | 5.9.3 | tipado estricto | Apache-2.0 |
| Tailwind CSS / plugin Vite | 4.3.5 / 4.3.5 | tokens y estilos utilitarios | MIT |
| ESLint / @eslint/js / typescript-eslint | 10.16.0 / 10.0.1 / 8.74.0 | lint | MIT |
| Vitest | 5.1.2 | pruebas unitarias | MIT |
| Testing Library React / jest-dom | 16.3.3 / 6.9.1 | pruebas de UI | MIT |
| Playwright | 1.65.1 | pruebas Chromium y capturas | Apache-2.0 |
| axe-core Playwright | 4.14.1 | revisión automatizada a11y | MPL-2.0 |
| `qrcode` | 1.5.4 | único encoder de producción | MIT |
| `qr-code-styling` | 1.9.2 (spike temporal) | candidato, no está en package.json/lockfile | MIT |
| `jsqr` | 1.4.0 | decoder independiente de test | Apache-2.0 |
| `pngjs` | 7.0.0 | lectura de PNG de prueba | MIT |
| Motion | 14.14.0 | microinteracción y entrada respetando reduced motion | MIT |
| lucide-react | 1.83.0 | iconografía | ISC |

La instalación reproducible final fue `npm ci` sobre Node 24.22.3/npm 11.19.1; npm reportó cero vulnerabilidades. npm mostró un aviso sobre scripts no aprobados de `fsevents` (dependencia opcional de tooling); no se habilitó ni se alteró una política global. La ejecución de desarrollo, pruebas y build funcionó.

## Comparación de encoders y decoder

Medición comparable de encoder: bundle ESM minificado con esbuild, desde una entrada que importa y exporta el módulo, sin gzip. También se reporta el tamaño desempacado del paquete publicado. El bundle completo de aplicación es una medición separada.

| Candidato | Versión/licencia | Paquete desempacado | Bundle minificado medido | Matriz / versiones / ECC | SVG, PNG y quiet zone | UTF-8 / ECI y prueba independiente | Evaluación |
|---|---|---:|---:|---|---|---|---|
| `qrcode` (node-qrcode) | 1.5.4 · MIT | 135,364 B en metadatos npm | 24,854 B | Matriz pública; versión automática QR 1–40; L/M/Q/H | API genera salida QR; adaptador genera SVG controlado, 4 módulos. Canvas convierte SVG a PNG. | `TextEncoder` UTF-8; no se encontró emisión ECI. `jsQR` recuperó seis fixtures exactos desde SVG/PNG, incluido Unicode. | **Seleccionado.** API de matriz estable, menor bundle medido y evidencia satisfactoria de round-trip para el alcance. |
| `qr-code-styling` | 1.9.2 · MIT | 515,630 B en metadatos npm | 48,614 B | Wrapper usa `qrcode-generator`; versión automática/ECC L/M/Q/H. Matriz vive en `_qr` privado, no en API pública estable. | SVG y PNG; margen en píxeles, formas, gradiente y logo disponibles. | SVG Q de URL ASCII decodificado por `jsQR`. La muestra Unicode `QR Studio sample — café, 東京, 🌱` no se recuperó en el spike. No se verificó ECI. | No seleccionar: el spike Unicode no pasó, el bundle fue más grande y el acceso a matriz no es público. No se conserva como dependencia. |
| `qrcode` + renderer SVG controlado | renderer interno; no implementa QR | no aplica | renderer incluido en bundle de aplicación | Consume la matriz de `qrcode`; no reimplementa cálculo QR. | Quiet zone explícita en el `viewBox`; SVG es el preview canónico; PNG solo en helper de test técnico. | Las mismas pruebas de `qrcode` | Usado como capa de presentación para mantener margen y vector controlados. |
| `jsQR` | 1.4.0 · Apache-2.0 | 279,741 B en metadatos npm | Solo se usa en Playwright, no se incluye en bundle de producción. | Decoder independiente, no generador. | Decodificó rasterizaciones SVG y PNG. | Recuperó contenido exacto de los seis fixtures y de cada nivel ECC. | Seleccionado como verificador; no se envía al cliente de producción. |

`qrcode-styling` se instaló temporalmente sin guardar cambios al manifest/lockfile, se probó contra Chromium y `jsQR`, se midió, y luego se restauró el árbol de dependencias con `npm ci`.

## Motor y formato

- Llamada de encoding: `QRCode.create(payload, { errorCorrectionLevel })` en `src/qr/engine.ts`.
- Los módulos salen de `qr.modules.data`, dimensión de `qr.modules.size`; versión de `qr.version`.
- Default de UI: corrección Q. El adaptador acepta L, M, Q y H para pruebas.
- El QR de versión `v` tiene matriz de `17 + 4v` módulos; el preview no codifica el payload en metadatos del SVG.
- `quietZoneModules` es 4. El SVG controlado dibuja un rectángulo blanco y un path de módulos oscuros. El color es fijo en este sprint.
- `renderPng(svg, pixelSize)` usa Canvas local y valida dimensiones entre 64 y 4096. En UI se muestra SVG. PNG no se ofrece como botón de descarga.
- No se genera JPG, PDF, WebP, EPS ni QR dinámico.
- UTF-8 se convierte a bytes mediante `TextEncoder`. `qrcode` no escribe un indicador ECI para declarar UTF-8 en el símbolo. `jsQR` recuperó el fixture Unicode exacto mediante su propia inferencia; esto no demuestra cómo interpretarán los bytes lectores físicos que usen otro charset predeterminado.
- La versión se selecciona automáticamente y el motor rechaza la sobrecapacidad. Prueba: 2,900 caracteres ASCII en nivel L genera; 3,000 rechaza.

## Remediación: validación URL y evaluación de cargas

- `validateUrlPayload` requiere un prefijo explícito `http://` o `https://` seguido por una autoridad no vacía antes de consultar `new URL`. Rechaza rutas relativas, formas como `https:host`, `https:///host`, autoridad vacía, credenciales, espacios, controles y barras inversas. Acepta mayúsculas de esquema y preserva el string original como payload; no usa la URL normalizada del parser.
- La validación y generación se memoizan juntas usando `[kind, value]`; un rerender con el mismo tipo y payload no vuelve a validar ni codificar. Una prueba de UI espía el encoder para verificar una sola llamada al rerender sin cambios.
- No se agregó límite preventivo de caracteres: el límite QR depende del modo/ECC y el motor ya rechaza la sobrecapacidad. Se midió el adaptador real en Chromium 159.0.8154.6 arm64 con `performance.now`; cada llamada incluye codificación y, cuando cabe, SVG. El bench local se ejecutó una vez; repeticiones y resolución se indican para distinguir medición de garantía.

| Payload ASCII | Repeticiones | Resultado | Latencia observada |
|---:|---:|---|---:|
| 256 chars | 5 | aceptado, versión 14 | 1.3–3.0 ms |
| 1,024 chars | 5 | aceptado, versión 31 | 4.2–4.7 ms |
| 1,500 chars | 5 | aceptado, versión 39 | 6.2–6.7 ms |
| 1,600 chars | 5 | aceptado, versión 40 | 6.3–6.6 ms |
| 1,700 chars | 5 | capacidad excedida | 0.0–0.2 ms |
| 10,000 chars | 1 | capacidad excedida | 0.1 ms |
| 100,000 chars | 1 | capacidad excedida | 0.6 ms |

Son muestras locales, no un presupuesto temporal para todos los dispositivos. El encoder rechazó sobrecapacidad con rapidez en esta medición; la aplicación todavía no impone un máximo de producto separado.

## Tipos de contenido y validación

| Tipo | UI implementada | Payload de test sintético | Validación/builders |
|---|---|---|---|
| URL | Sí | `https://qr.example.test/menu?table=7&campaign=autumn` | Prefijo HTTP(S) literal con `//` y autoridad no vacía; `URL` verifica parseo/protocolo/host; rechaza backslash, espacios, controles, credenciales y URL relativa; conserva input exacto. |
| Texto | Sí | `QR Studio sample — café, 東京, and 🌱` más saltos de línea | Rechaza vacío/solo whitespace; conserva Unicode, espacios internos y saltos. |
| Email | No | `mailto:studio@example.test?subject=Sample&body=Hello%20there` | Fixture de formato solamente; sin formulario ni validación dedicada. |
| Teléfono | No | `tel:+14155550123` | Fixture de formato solamente. |
| SMS | No | No separado | No implementado. |
| Wi-Fi | No | `WIFI:T:WPA;S:Studio Demo;P:quiet-sun-2048;;` | Fixture QR WIFI convencional, sin builder ni escape/validación de delimitadores. |
| vCard | No | vCard 4.0 sintética | Fixture solamente; sin builder/codificación de escape. |
| MeCard, ubicación, evento, redes sociales u otros | No | No | No implementado. |

La longitud máxima es la capacidad del QR y depende de nivel/modo; no hay límite de producto independiente ni normalización de URL. Los mensajes de campo viven en `src/payloads/validate.ts` y el error de capacidad se traduce en la UI.

## Personalización, archivos y seguridad

- Foreground/background: colores fijos de alto contraste; no hay controles de color ni gradientes de QR.
- Formas, colores por esquina, logo, redimensionamiento de logo, plantilla, borde y fondo: no implementados.
- `GlareHover` decora únicamente la superficie del preview y no afecta módulos QR. La animación se detiene para `prefers-reduced-motion`.
- No hay upload de archivos; por eso no hay allowlist MIME, límite de subida ni redimensionamiento de logo en esta versión. Ningún SVG arbitrario entra al DOM: el SVG es resultado del renderer interno y se presenta como data URI codificada.
- No se usa `dangerouslySetInnerHTML`; no hay backend, servicios de QR, trackers o persistencia.
- Un análisis axe de la vista inicial no reportó violaciones. Prueba E2E intercepta requests externos después de iniciar la navegación; al editar la URL no se observó ninguna petición externa.
- Riesgo pendiente: no existe límite preventivo de caracteres; el motor rechazó sobrecapacidad hasta 100,000 caracteres en 0.6 ms en esta medición local, pero otros dispositivos requieren prueba propia.
- Lectura en teléfono físico, lectores iOS/Android y compatibilidad ECI no se probaron. Antes del release, validar Unicode en lectores objetivo y decidir si hace falta ECI.

## Diseño, bibliotecas visuales y licencias

| Biblioteca | Componente | URL de origen | Ruta local | Ubicación | Adaptación | Licencia | Rendimiento |
|---|---|---|---|---|---|---|---|
| shadcn/ui | Input | [componente](https://ui.shadcn.com/docs/components/input) · [registro Tailwind v4](https://ui.shadcn.com/r/styles/new-york-v4/input.json) | `src/components/ui/Input.tsx` | Campo URL | Copiado y adaptado a tokens/focus/error; conserva API input nativa. | MIT; aviso incluido. | Sin runtime adicional. |
| Amicro | Fade Up | [GitHub oficial](https://github.com/Subhan-code/Amicro--Micro-transitions-/blob/main/registry/ui/entrance/fade-up.tsx) | `src/components/amicro/FadeUp.tsx` | Entrada del panel de contenido | Fuente adaptada a `motion/react` para compartir un solo motor; `useReducedMotion`; duración discreta. | MIT; aviso y atribución incluidos. | Usa Motion ya necesario; sin segundo motor. |
| React Bits | Glare Hover | [catálogo](https://reactbits.dev/c/animations) · [registro TS/CSS](https://reactbits.dev/r/GlareHover-TS-CSS.json) | `src/components/react-bits/GlareHover.tsx`, `.css` | Hover sutil de la tarjeta de preview | Variante sheen de baja opacidad, colores/tokens de QR Studio; ignora movimiento reducido. | MIT + Commons Clause; uso en producto permitido según licencia consultada; no vender componente por separado. Aviso íntegro incluido. | 12.3 kB de fuente TS/CSS (11,224 + 1,045 B); incluido en bundle app total de 402.86 kB; sin dependencias nuevas. |
| Aceternity UI | No integrado | [catálogo](https://ui.aceternity.com/components) · [Spotlight revisado](https://ui.aceternity.com/components/spotlight) | — | — | Fuente no copiada por duda de redistribución del código en repo público. El propietario respondió: “Busquemos alternativas no es necesario agregar”; se toma como excepción a integrar fuente Aceternity. | La licencia y términos consultados no dieron claridad suficiente para copiar source. No se redistribuye. | Sin impacto en bundle. |

La dirección del catálogo Amicro devolvió HTTP 429 en este entorno; el componente se comprobó en el repositorio oficial y su registro público. Los avisos/licencias de componentes integrados están bajo `third-party-licenses/` y la procedencia completa en `THIRD_PARTY_NOTICES.md`.

## Resultados de calidad

Ejecuciones locales en Node 24.22.3/npm 11.19.1, browser Playwright Chromium 159.0.8154.6 (arm64):

| Comando | Resultado |
|---|---|
| `npm ci` | Correcto; lockfile reproducible; 0 vulnerabilidades en audit. |
| `npm run lint` | Correcto. |
| `npm run typecheck` | Correcto. |
| `npm test` | 3 archivos, 27 pruebas correctas. |
| `npm run build` | Correcto. |
| `npm run test:e2e` | 6 pruebas correctas: UI/errores, seis fixtures decodificados desde SVG y PNG, L/M/Q/H/capacidad, 360/768/1440 sin overflow, teclado/axe/red/almacenamiento y reduced-motion. |
| `git diff --check` | Ejecutado antes del commit de remediación; sin errores. |

Las primeras pasadas detectaron import sin uso/regex, una importación equivocada, el nombre accesible de marca y texto secundario con contraste insuficiente. También se corrigió el test de axe para evaluar el estado visual completo con reduced-motion en vez de ocultar por accidente el contenido durante la animación. Todo se corrigió y la pasada final está verde. No se ejecutó GitHub Actions remoto.

## Build y capturas

Salida medida por Vite para `npm run build`:

- JavaScript: **402.86 kB** sin comprimir; **131.09 kB gzip**.
- CSS: **19.13 kB** sin comprimir; **5.34 kB gzip**.
- HTML: **0.57 kB** sin comprimir; **0.35 kB gzip**.

Las capturas se realizaron en Chromium con `prefers-reduced-motion: reduce`, usando el QR sintético por defecto y full page:

- Escritorio 1440 px: [desktop.png](desktop.png)
- Móvil 390 px: [mobile.png](mobile.png)

## Riesgos y deuda

1. La compatibilidad Unicode depende de inferir UTF-8 sin ECI explícito; se necesitan pruebas con lectores/dispositivos objetivo antes de prometer interoperabilidad general.
2. La matriz y SVG son de alto contraste/estilo básico. No se deben habilitar logos, gradientes ni formas sin revalidar con decoder independiente.
3. No hay descarga en la UI: SVG/PNG existen solo para preview/spike técnico.
4. No se integra Aceternity por excepción indicada por el propietario; las otras tres fuentes sí aportan componentes visibles. No se agregaron alternativas que simulen procedencia Aceternity.
5. CI es manual y no se ejecutó remotamente, por restricción de sprint.
6. La descarga de browsers de Playwright y la obtención de metadatos npm ocurrieron solo para evaluación local; la app no consulta esos servicios en runtime.

## Criterios CA-01 a CA-10

| Criterio | Estado | Evidencia / limitación |
|---|---|---|
| CA-01 | PASS | `npm ci`, lint, typecheck, unit, build y E2E locales. |
| CA-02 | PASS CON EXCEPCIÓN DEL PROPIETARIO | Componentes reales visibles de shadcn/ui, Amicro y React Bits. Integración Aceternity exceptuada tras respuesta del propietario “no es necesario agregar”; licencias/procedencia documentadas. |
| CA-03 | PASS | Playwright 360, 768 y 1440 sin overflow; capturas desktop/móvil. |
| CA-04 | PASS | Tab/Enter, labels y focus; axe sin violaciones; E2E verifica `prefers-reduced-motion`. La revisión automática no sustituye evaluación de usuario asistivo. |
| CA-05 | PASS | Unit y E2E prueban URL HTTP(S) con autoridad explícita, variantes malformadas, texto, errores e invalidación de preview. |
| CA-06 | PASS CON LIMITACIÓN DOCUMENTADA | `jsQR` recupera seis payloads y L/M/Q/H; capacidad probada; el encoder no declara ECI y faltan lectores físicos. |
| CA-07 | PASS | SVG y PNG del mismo diseño decodificables; quiet zone 4 módulos. |
| CA-08 | PASS | No requests externos al generar/editar; local/session storage vacíos; inspección de código. |
| CA-09 | PASS | Un encoder de producción, comparación medida y ADR propuesto. |
| CA-10 | PASS | PR #1 abierto con resultados, limitaciones, capturas e instrucciones; workflow solo `workflow_dispatch` con `contents: read` y `persist-credentials: false`. CI remoto no ejecutado. |
