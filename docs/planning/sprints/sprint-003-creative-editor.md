# Sprint 003 — Creative Editor

**Estado:** CERRADO — aceptación técnica y visual del PO, ADR-0005 aceptado y squash merge PR #3 el 2026-11-28.
**Base funcional:** Sprint 002 cerrado por squash PR #2, 4f400dcff5e8a1167cc36890845aa2b29b80500b.
**Rama autorizada:** sprint/003-creative-editor; Codex puede crearla desde main tras verificar el commit de autorización.

## GoalSpec
Transformar el editor funcional de seis tipos de QR en un estudio creativo Light Premium SaaS, con controles reales, presets atractivos y preview reactivo fiel al SVG canónico. Maximizar impacto de demostración sin comprometer privacidad ni legibilidad. No publicar ni exponer descargas UI (S004).

## Decisiones aprobadas
- DC-014: separar QRStudioApp en ContentPanel/Form, CreativePanel, PresetGallery, PreviewPanel y hooks de estado; cambios acotados a responsabilidades, preservar seis builders y contratos. No router ni store global. Diseño responsive de tres zonas en desktop (contenido, preview, estilo), dos en tablet según ancho y móvil con secciones accesibles, preview alcanzable sin scroll excesivo. No paneles ficticios. Mantener identidad, inglés inicial, shadcn/ui, Amicro, React Bits existentes; motion selectivo, reduced-motion y licencias; no Aceternity ni nuevos paquetes sin aprobación.
- DC-015: modelo QRDesign tipado, normalizado e inmutable: foreground sólido o gradiente lineal de dos colores, fondo sólido o transparente condicionado, dataModuleStyle square/rounded/dot, finderFrameStyle square/rounded y finderCenterStyle square/rounded, ECC L/M/Q/H, quiet zone fija 4, logo opcional raster normalizado. Estado temporal solamente. Reset de estilo no borra payload. Preset aplica diseño, no contenido ni logo de usuario. No undo/redo, persistencia ni editor libre de SVG.
- DC-016: separar encodeMatrix(payload,ECC) de renderSvg(matrix,design); único encoder qrcode, usar matriz pública y máscara de módulos reservados si API verificable. Preservar íntegros timing, alignment, separators, format/version info y dark module. Finder eyes decorados únicamente mediante geometría controlada que conserva patrón/área funcional; si no se puede demostrar seguridad, dejar cuadrados. Nunca inferir máscara funcional por color. Si API de máscara no soportada, documentar y pedir decisión; no acceder a privados sin aprobación ni reinventar encoder. Memoizar matriz por payload/ECC; cambio visual no re-encode. SVG único para preview y rasterización técnica; conservar adaptador compatible con tests previos.
- DC-017: colores hex normalizados #RRGGBB; gradiente lineal 0/45/90/135 grados, dos extremos; evaluar contraste mínimo 4.5:1 como política conservadora, no garantía QR ni estándar específico. Mantener módulos funcionales sólidos oscuros, sin gradiente en patrones críticos. Fondo transparente solo con superficie blanca prevista y advertencia visible; quiet zone siempre libre de gráficos. En S004 impedir descarga si falla gate crítico; S003 mostrar estado inválido y no presentar preview como listo. Contraste sobre extremos y muestras suficientes; no aceptar colores invertidos ni valores SVG arbitrarios.
- DC-018: logo local PNG/JPEG/WebP, máximo 2 MiB y 2048x2048 píxeles decodificados; comprobar bytes/firma, MIME y dimensiones antes de rasterizar cuando sea posible, limitar decodificación, normalizar por Canvas a PNG <=256 px, descartar metadatos; no SVG/GIF remoto/URL, revocar object URLs. Tamaño inicial 12% y máximo 18% del ancho de matriz sin quiet zone, incluyendo padding claro; ECC H requerido para logo con aviso de cambio explícito (no modificar silenciosamente). No cubrir módulos funcionales, incluido alignment central; rechazar combinación si colisiona. No prometer escaneabilidad por ECC. Si no hay combinación segura, informar y ofrecer quitar logo.
- DC-019: galería de seis presets originales (Classic, Indigo, Ocean, Forest, Sunset, Monochrome Rounded), diseñados con alto contraste y sin logos externos; cada miniatura usa matriz de fixture sintético fijo y renderer real, no QR falso ni payload usuario. Presets válidos pasan decoder; nombres/colores propuestos ajustables bajo restricciones. Swatches y muestras de formas, feedback sutil, controles de color accesibles con entrada hex, selección de gradiente y dirección, reset, panel logo con drop/select y remove; no recursos externos.
- DC-020: guardas deterministas de diseño y pruebas de decodificación independientes (jsQR dev-only); estado UI distingue configuración válida por guardas, advertencia y configuración rechazada, no etiqueta "scan verified" sin comprobación real. Decoder runtime no se añade en S003; S004 debe resolver gate de exportación crítica del MVP con autorización explícita si requiere decoder runtime. Probar fixtures, ECC, densidades y combinaciones representativas; pruebas físicas/ECI en S005. Si estilo no supera matriz automatizada, restringirlo o reportar bloqueo antes de aceptación.
- DC-021: presupuesto de rendimiento aprobado: sin encoder adicional, no nuevas dependencias sin PO, registrar delta bundle vs S002 135.18 kB JS gzip, objetivo incremento <=25 kB gzip sin excepción aprobada; medir encoding/render/edición representativa, cambios de diseño no re-encode, evitar DOM por módulo cuando paths agrupados sirven, no animar matriz ni recalcular en cada frame; no afirmar latencia universal. Validar móvil modesto en S005. Límites de logo se aplican desde S003.

## Bloques de trabajo
T1. Contratos QRDesign/QRMatrix, normalización, guardas, separación renderer/encoder, compatibilidad regresiones S001/S002. ADR propuesto para renderer.
T2. Renderer SVG canónico con estilos, ojos, fondo sólido/transparente, gradiente controlado y protección módulos funcionales; raster PNG técnico preserva diseño y transparencia (adaptar helper de fondo blanco si necesario). Test de geometría y escape, no SVG de entrada arbitraria.
T3. Editor de colores/formas/ECC/presets, layout premium con preview central, separar formularios y componentes; controles accesibles, estados vacíos/errores, microinteracciones útiles, reset de diseño.
T4. Logo raster local con validación de tamaño, firma, dimensiones, normalización, límites, ECC y colisión; mensajes claros y recuperación. Nada de fetch/upload. Pruebas de archivos válidos/malformados, exceso de tamaño y eliminación/reemplazo.
T5. Matriz de decodificación independiente: seis tipos en baseline, seis presets y cada estilo/gradiente/ojos/ECC en combinaciones representativas de densidad baja/media/alta; incluir logo permitido, límites y colisión, transparencia compuesta sobre blanco; SVG y PNG a tamaños técnicos 512/1024 y tamaño pequeño representativo documentado. Comparar payload exacto; registrar casos rechazados y motivos, no ocultar fallos. Mantener todos los tests S002 y privacidad.
T6. Calidad visual: capturas reales editor desktop, tablet y móvil; galería de seis diseños y al menos un caso logo permitido, con fixtures sintéticos. Evidencias seleccionadas sin inflar repo, no imágenes de marketing generadas ni GIF final (S006). Revisar layout 360/768/1440, contraste UI, teclado, Axe, reduced-motion, foco, controles reales. No sacrificar usabilidad móvil por desktop.
T7. Ejecutar npm ci, lint, typecheck, unit, build, E2E, audit y git diff --check origin/main...HEAD local. Registrar versiones, métricas, matriz de diseños, evidencias, licencias y checkpoint. Publicar PR sin merge ni CI remoto conforme a la autorización vigente.

## Criterios de aceptación aprobados
| ID | Criterio |
|---|---|
| CA-003-01 | Seis tipos y privacidad/regresiones S002 conservados; editor dividido sin cambio de contratos. |
| CA-003-02 | QRDesign tipado, validado, reset y estado temporal; matriz memoizada por payload/ECC; prueba de no re-encode al editar apariencia. |
| CA-003-03 | Colores sólidos, gradiente y fondo transparente condicionado; SVG seguro y guardas de contraste; no declarar escaneabilidad universal. |
| CA-003-04 | Tres estilos de módulos y variantes de ojos realmente renderizados o limitaciones explícitas aprobadas; patrones funcionales preservados y quiet zone 4. |
| CA-003-05 | L/M/Q/H reales, Q default, capacidad recuperable; logo exige H y confirmación explícita. |
| CA-003-06 | Logo raster local validado/normalizado, límites, sin colisión con funciones, quitar/reemplazar recuperable; SVG arbitrario y archivos no válidos rechazados. |
| CA-003-07 | Seis presets originales operativos, miniaturas reales y datos sintéticos; aplicar no altera payload; reset restaura diseño. |
| CA-003-08 | Matriz independiente de decodificación exacta SVG/PNG para diseños habilitados y casos límite documentados; fallos críticos bloquean aceptación del diseño. |
| CA-003-09 | Preview y SVG canónico coherentes, PNG técnico fiel, incluido fondo transparente; sin botones de descarga activos. |
| CA-003-10 | UI premium, responsive 360/768/1440, labels, teclado, focus, Axe, reduced-motion, capturas reales; revisión visual PO antes de aceptación. |
| CA-003-11 | Sin requests externos/persistencia/logs sensibles, archivos locales, object URLs revocadas; presupuesto bundle y mediciones documentados. |
| CA-003-12 | Batería local completa y diff check limpios, evidencias, ADR propuesto y checkpoint publicados en PR. |

## Remediación autorizada — 2026-11-28

PO autoriza exclusivamente QR-003-01 a QR-003-06 descritos en [revisión arquitectónica](../../evidence/sprint-003-review.md). Mantener DC-014 a DC-021 y CA-003-01 a CA-003-12. Actualizar PR #3 existente; revisión visual del propietario y aceptación de ADR-0005 siguen pendientes. No iniciar Sprint 004.

## Fuera de alcance
Descarga UI, PDF, QR dinámicos, backend, cuentas, tracking, almacenamiento, imágenes remotas, SVG subido, nuevos tipos, animación de QR, librería de encoder adicional, CI remoto, Render, implementación de Portfolio Showcase S006. No ampliar catálogo si retrasa entrega.

## Riesgos y límites
Decodificar un caso no garantiza todas las combinaciones; contrastes conservadores no sustituyen pruebas físicas. Logos y estilos son el mayor riesgo funcional: reducir alcance si necesario, previa decisión PO. No usar assets artificiales para representar funciones inexistentes. S004 resolverá gate de exportación real; S005 lectores físicos/ECI, rendimiento móvil y límites preventivos; S006 demo y presentación profesional. Revisión visual real es requisito, no solo capturas automáticas.

## Entrega
Codex recupera main y checkpoint, verifica autorización y crea rama autorizada, ejecuta T1–T7, publica PR y docs/evidence/sprint-003-results.md, capturas y checkpoint. Responder estado, PR, HEAD y bloqueos. No merge ni S004.

## Autorización PO — 2026-11-28

El propietario aprueba el diseño y DC-014 a DC-021, autoriza implementar T1–T7 y cumplir CA-003-01 a CA-003-12, priorizando calidad visual, rendimiento y escaneabilidad. La revisión visual real del producto es obligatoria antes de aceptación. Los límites aprobados son guardas conservadoras, no garantías universales de lectura. Cualquier cambio material, dependencia nueva o excepción requiere autorización adicional. No iniciar S004, desplegar, fusionar ni ejecutar CI remoto.

## Cierre — 2026-11-28

PO confirma haber revisado personalmente la aplicación, aprueba visualmente el Creative Editor, acepta ADR-0005 y limitaciones, autoriza squash merge PR #3 y planificación S004, no implementación. HEAD revisado 746d6fd70e70a060fc8783a09c5398bed3409f18; merge 64d85908d30fbe8ce4485e1bf659f3127e127a12. QR-003-01 a 06 resueltos por revisión estática; arquitecto inspeccionó cuatro capturas finales, no interactuó con app ni reprodujo pruebas. Codex reportó 89 unit, 19 E2E, 18 Axe sin infracciones, audit offline sin vulnerabilidades, JS 144.85 kB gzip (+9.67 vs S002). CA-003-10 visual aceptado por PO; CA-003-08 con limitaciones físicas/ECI aceptadas. Gates S005 vigentes. No CI remoto, despliegue ni implementación S004.
