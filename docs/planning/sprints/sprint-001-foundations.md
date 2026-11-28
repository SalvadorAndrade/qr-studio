# Sprint 001 — Application foundations & design system

**Estado:** CERRADO — aceptado por el propietario y fusionado mediante squash en PR #1 el 2026-11-28.
**Fecha:** 2026-11-28.
**Propietario:** Salvador Martínez Andrade.
**Base:** alcance MVP aprobado (seis tipos, SVG/PNG, generación local). Stack y motor sujetos a validación técnica.

## Objetivo

Entregar una base React reproducible, un editor Light Premium SaaS con identidad QR Studio by Maginova Lab y una prueba funcional de generación y decodificación local de QR de URL y texto. El resultado debe ser demostrable en local, sin simular capacidades futuras.

## Decisiones aprobadas (DC-001 a DC-007)

| ID | Decisión | Justificación |
|---|---|---|
| DC-001 | React + TypeScript estricto + Vite + npm, Node 24.x | SPA estática, reproducibilidad y menor complejidad operativa |
| DC-002 | Tailwind CSS 4, uso efectivo de componentes shadcn/ui, Amicro y React Bits; Aceternity exceptuada; Lucide y Motion selectivo | UI accesible, personalización y control del bundle |
| DC-003 | Comparar qrcode y qr-code-styling; decoder independiente (ZXing o jsQR); elegir una sola ruta de codificación | Evitar duplicación y comprobar fidelidad, licencias y lectura |
| DC-004 | Estado React local; sin router ni store global hasta necesidad demostrada | Un editor, menor acoplamiento |
| DC-005 | SVG canónico; quiet zone mínima 4 módulos, corrección Q inicial | Diseño consistente y lectura; no prometer escaneabilidad universal |
| DC-006 | CI manual inicialmente, permisos mínimos, sin deploy | Control de costes y ejecuciones; validación local obligatoria |
| DC-007 | Diseño original, sin recursos QRcdr ni imágenes generadas; inglés inicial, textos centralizados para español posterior | Identidad propia y facilidad de mantenimiento |

El propietario aprobó expresamente el diseño y DC-001 a DC-007 el 2026-11-28. DC-003 autoriza la evaluación y la integración provisional de una ruta viable para este sprint; la selección definitiva del motor queda sujeta a revisión de la evidencia. Si las pruebas fallan o requieren cambiar arquitectura, detenerse y reportar.

## Entregables

### T1 — Bootstrap
Crear Vite React TS desde una rama sprint/001-foundations. Node 24.x fijado mediante .nvmrc (patch estable verificado), engines, lockfile npm, .gitignore, scripts dev/build/preview/lint/typecheck/test/test:e2e. ESLint, Vitest, React Testing Library, Playwright. No framework SSR. No placeholders de secretos ni .env innecesario. Registrar versiones y licencias.

### T2 — Design system
Tokens CSS centralizados: superficies, texto, acento, estados, focus, spacing, radio, sombras y movimiento. Paleta propuesta (ajustable con contraste comprobado): fondo #F7F8FC, superficie #FFFFFF, texto #172033, muted #526079, primary #4338CA, accent #0E7490. QR foreground/background independientes. Wordmark tipográfico QR Studio y firma discreta by Maginova Lab; sin afirmar que sea logo oficial. Tipografía local o system stack. Componentes Button, Input, Label, Tabs/segmented control, Card, Tooltip y feedback únicamente según necesidad. No incorporar imágenes legacy. Uso efectivo obligatorio de componentes de shadcn/ui (https://ui.shadcn.com/), Amicro (https://amicro.dev/) y React Bits (https://reactbits.dev/). Incorporar al menos un componente real, integrado y visible de cada uno de estos tres catálogos, adaptado a los tokens de QR Studio; no basta citar o imitar. Aceternity UI queda expresamente exceptuada por el propietario para Sprint 001, sin obligación de reemplazarla; no incorporar su fuente mientras su licencia de redistribución no esté aclarada. Seleccionar código compatible con React/Vite y licencia que permita publicación; conservar avisos y atribución. No instalar catálogos completos ni duplicar motores de animación. Si una fuente no es accesible o su licencia/compatibilidad impide usarla, documentar evidencia y solicitar excepción al propietario; no inventar procedencia ni sustituirla silenciosamente. Motion selectivo, reduced-motion, teclado, contraste y rendimiento siguen siendo obligatorios.

### T3 — Editor shell
Desktop: encabezado compacto, panel de contenido a la izquierda, preview central, panel de diseño/exportación a la derecha. Móvil: flujo vertical con preview visible y controles agrupados. Mostrar URL y Text como opciones operativas; Email, Phone, Wi-Fi y vCard pueden aparecer identificadas como próximas, sin formularios falsos. Estados vacío, inválido, válido y error de generación. No botones de exportación o personalización que parezcan activos sin estar implementados. Incluir al menos dos microinteracciones útiles (transición de selección, feedback de actualización) con reduced-motion. Sin efectos pesados en la matriz QR. Sin landing separada ni navegación ficticia.

### T4 — Spike QR y vertical slice
Evaluar candidatos en aislamiento: versión exacta, licencia, mantenimiento, tamaño medido con build comparable, API de matriz, UTF-8/ECI, L/M/Q/H, estilos/ojos/logo, margen, SVG, PNG y decodificación independiente. Probar fixtures sintéticos de los seis formatos (sin implementar sus formularios/builders completos). Incluir Unicode, delimitadores, longitud límite y error de capacidad. Guardar matriz de resultados y recomendación; distinguir probado de inspeccionado. No mantener dos motores en producción. Si no hay ruta viable, detener la integración y reportar. Si existe, construir adaptador interno y render básico negro/blanco con margen de cuatro módulos, URL HTTP(S) explícita y texto no vacío, preservando texto exacto. Preview SVG real, sin imágenes de QR falsas. Export SVG/PNG se prueba técnicamente en el spike; UI de descarga corresponde a sprint posterior. No implementar algoritmos QR desde cero.

### T5 — Calidad y entrega
CI manual workflow_dispatch, checkout sin persistir credenciales, permissions contents: read, timeout razonable, npm ci, lint, typecheck, unit, build y E2E smoke en entorno aprobado; no ejecutar CI remoto sin autorización. E2E de URL/texto, cambio de tipo, invalidación, viewport móvil y teclado. Prueba de red tras carga: ningún payload ni petición a terceros al editar/generar; no persistir contenido. Capturas reales desktop/móvil con datos sintéticos. README actualizado con estado real, comandos y limitaciones. Registro de evidencia y ADR de motor propuesto, pendiente de revisión.

## Criterios de aceptación

| ID | Criterio verificable | Evidencia |
|---|---|---|
| CA-01 | npm ci reproducible en Node 24, lint/typecheck/test/build exitosos | logs y versiones |
| CA-02 | UI Light original con tokens y firma Maginova Lab; sin assets antiguos; al menos un componente real visible de cada uno de los tres catálogos requeridos; Aceternity exceptuada por el PO | capturas, rutas de código, inventario de procedencia/licencia y revisión |
| CA-03 | Editor usable a 360, 768 y 1440 px, sin overflow horizontal ni controles falsamente activos | Playwright y capturas |
| CA-04 | Navegación por teclado, labels, focus visible, contraste WCAG AA de UI, reduced-motion | pruebas y checklist; reportar límites de auditoría automática |
| CA-05 | URL HTTP(S) y texto generan QR real; vacío/esquema inválido no dejan preview antigua como resultado vigente | pruebas unitarias y E2E |
| CA-06 | Decoder independiente recupera payload exacto en casos de URL, texto Unicode y fixtures sintéticos de seis tipos; probar niveles L/M/Q/H y capacidad; documentar ECI | matriz de resultados y tests; no ocultar incompatibilidades |
| CA-07 | Spike demuestra SVG y PNG decodificables desde mismo diseño básico; quiet zone >=4 módulos | archivos sintéticos y tests |
| CA-08 | No transmisión de datos, almacenamiento persistente, trackers ni servicios de generación | interceptación de red y revisión |
| CA-09 | Una sola ruta de motor integrada; dependencias y tamaños justificados, ADR con alternativas | informe y lockfile |
| CA-10 | CI exclusivamente manual; PR con resultados, limitaciones, capturas y documentación | workflow y PR; no afirmar CI verde si no se ejecutó |

Todos los CA aplicables deben pasar antes de solicitar cierre. Un fallo de interoperabilidad, privacidad o capacidad bloquea la selección del motor. Una comprobación no ejecutada debe aparecer como pendiente, no como aprobada.

## Aclaración del propietario — 2026-11-28

DC-002 y CA-02 se precisan por instrucción del propietario: los cuatro catálogos eran inicialmente fuentes de componentes de uso efectivo, no meras referencias. No cambia el alcance funcional ni se autoriza CI remoto, merge o deploy. La excepción de Aceternity fue ratificada posteriormente; permanecen tres catálogos requeridos.

## Remediación autorizada por el propietario

El PO ratifica la excepción de Aceternity UI y autoriza exclusivamente la remediación registrada en el [checkpoint](../../operations/checkpoint.md): URL HTTP(S) explícita y regresiones, memoización estable y evaluación de entradas grandes, reconciliación de bundle y diff --check, documentación ECI/lectores físicos, repetición de pruebas locales y actualización de evidencias. Publicar en el PR #1 existente. La aceptación de ADR-0004 y el cierre se concedieron posteriormente. No merge, CI remoto, deploy ni Sprint 002.

## Fuera del sprint

Builders completos de email/teléfono/Wi-Fi/vCard; editor avanzado de colores/gradientes/logos/ojos; plantillas, undo/redo, descarga en UI, PDF/WebP; backend, cuentas, persistencia, analítica, QR dinámicos; despliegue Render; generación de imágenes de marketing. No modificar legado.

## Riesgos y mitigación

- Motor de styling puede esconder matriz o distorsionar módulos funcionales: comparar APIs y decodificación antes de adoptar.
- Unicode/ECI varía entre lectores: documentar bytes y pruebas, no prometer compatibilidad universal.
- Exceso de animaciones: limitar efectos, medir bundle y respetar reduced-motion.
- CI consume minutos: manual inicialmente; ejecutar validaciones locales y pedir autorización para remoto.
- Scope creep: controles no implementados se identifican como futuros.

## Protocolo para Codex

Leer AGENTS.md, PRD, alcance, arquitectura, motor QR, design-system, seguridad y estrategia de pruebas. Verificar remoto y main, trabajar en rama de sprint, no modificar historial ni main. La autorización de implementación ya fue concedida; se permite crear la rama e instalar dependencias necesarias y justificadas para este sprint. Ejecutar T1–T5 en orden, registrar desviaciones y detenerse si requieren cambiar alcance. Abrir PR sin merge ni deploy. Entregar SHA base/head, archivos, decisiones, CA por estado, comandos/resultados, tamaños de build, riesgos, capturas y siguiente acción. No iniciar Sprint 002.

## Cierre y aceptación — 2026-11-28

PO acepta ADR-0004, las limitaciones documentadas y cierre. PR #1 fusionado mediante squash, HEAD revisado 7c04b36148694b5c2375d4c9a1adb9eb01771e3e, commit main edb0afb7caff1c2948263b72450ccace08300548. Evidencias locales reportadas: 27 unit, 6 E2E, lint/typecheck/build/audit/diff check satisfactorios; revisión arquitectónica estática, no reproducción independiente ni inspección visual de capturas. CA-02 aceptado con excepción de Aceternity, CA-06 con limitación ECI; restantes criterios aceptados sobre evidencia publicada. CI remoto no ejecutado. Pendientes antes del release: lectores físicos iOS/Android, decisión ECI, rendimiento en móviles modestos y límites preventivos de payload. No despliegue ni implementación Sprint 002 autorizados.
