# Sprint 006 — Portfolio Showcase

**Estado:** implementación autorizada por PO 2026-11-30. Último sprint de presentación. Rama `sprint/006-portfolio-showcase`; base `2cf2dbe157a1043aa98a368a552020559246991b` (PR #5 squash merge). Timebox de implementación total 90 minutos desde inicio sesión Codex, USD 0. Feature Freeze funcional. Render Static Site, publicación de demo y merge de S006 requieren autorización separada. No release de producción.

## GoalSpec

Un reclutador debe comprender QR Studio en dos minutos: problema, solución, calidad visual, arquitectura, decisiones técnicas, flujo de uso y contribución real de Salvador Martínez Andrade (Maginova Lab; dirección de producto, arquitectura y desarrollo asistido por IA). README inglés principal y español equivalente. Presentación premium Light coherente con UI existente. Usar evidencia real, no simular funcionalidades. Prioridad absoluta a presentación; si falta tiempo, omitir adornos secundarios y reportar pendientes.

## Entregables y aceptación

| ID | Entregable | Criterio verificable |
|---|---|---|
| S006-01 | Hero/banner original | Gráfico original SVG/PNG con marca, título y propuesta de valor; legible en GitHub, sin fuentes remotas, licencias dudosas ni falsa UI. |
| S006-02 | README.md inglés | Hero, descripción concisa, capturas, features, stack real comprobado en package.json, arquitectura, quickstart, calidad, limitaciones, rol/autor, enlaces reales. Demo marcada pendiente, sin URL ficticia. |
| S006-03 | README.es.md español | Equivalencia sustantiva y navegación EN/ES; misma evidencia y limitaciones. |
| S006-04 | Galería real | 5–7 capturas del build actual, incluyendo escritorio, móvil, editor, personalización y exportación; fixtures sintéticos, sin datos personales; QR de muestra decodificado cuando se presente como válido. Capturas reales, no mockups generados ni inventados. |
| S006-05 | GIF | Flujo real breve (creación, personalización, preview, verificación/exportación), alternativa estática y texto alternativo. Usar herramientas locales disponibles, sin instalar dependencias; si no es posible, documentar bloqueo y entregar secuencia estática sin fingir GIF. |
| S006-06 | Arquitectura visual | Diagrama Mermaid compatible con GitHub o SVG original: UI → payload/validation → QR adapter → SVG canónico → preview y PNG raster/worker → verificación exacta → descarga. Mostrar ausencia de backend y no confundir flujo SVG con PNG. |
| S006-07 | Caso de estudio | Documento breve para entrevista con problema, decisiones/ADR, trade-offs, evidencia histórica, metodología, contribución real y límites; sin métricas inventadas. |
| S006-08 | Render Static Site | Solo preparar instrucciones build/publish y headers equivalentes revisados; no crear servicio, dominio ni deploy. Estado DEFERRED hasta autorización independiente. |
| S006-09 | GitHub metadata | Proponer descripción, topics y enlace demo pendiente. No cambiar metadata remota ni presentar licencia open source si no existe autorización/licencia. |
| S006-10 | Revisión | Build y smoke de flujo normal (crear URL, personalizar, verificar y descargar SVG/PNG a resolución moderada). Revisar enlaces, imágenes, alt text, equivalencia bilingüe, assets optimizados y diff. Sin estrés/Docker/CI remoto. |

## Evidencia y límites

Leer [aceptación S005](../../evidence/sprint-005-portfolio-acceptance.md). Conservar resultados históricos: 129 unit y 18 harness negativos aprobados; última E2E 97 passed, 2 skips autorizados, 0 failed; auditoría online 0 hallazgos/295 paquetes en la fecha de ejecución; bundle 150.75 kB gzip Vite. Atribuir al run/commit histórico, no afirmar ejecución nueva. Último Docker global exit 1 por estrés WebKit fixture denso 1600 B a 2048 px, causa no aislada. Seis gates físicos/manuales no ejecutados; excluidos solo de aceptación showcase. No afirmar compatibilidad universal, release readiness, certificación, seguridad absoluta ni licencias inexistentes. Mantener fail-closed y QA opcional. No modificar src/, dependencias, lockfile, tests, harness, workflows, diseño funcional ni umbrales. No suprimir pruebas/evidencias. Solo docs, README y assets de portafolio separados del bundle (docs/portfolio/). No datos reales ni publicación de reportes privados.

## Timebox / entrega

90 minutos totales incluyendo sincronización, captura, autoría, build/smoke, documentación y PR. Distribución orientativa: 10 min inventario; 30 min capturas/GIF; 35 min README/arquitectura/caso; 15 min validación/entrega. Priorizar README y capturas; al límite detener trabajo nuevo, conservar avances y reportar pendientes; cleanup mínimo si excede, declarar exceso. Una revisión sin ciclos autónomos. Las pruebas generales preexistentes no se repiten para cambios puramente documentales por autorización PO específica; build y smoke únicamente. Si aparece defecto funcional, reportar sin corregir. Sin merge, deploy, release, CI remoto, nuevas dependencias, nuevos sprints. Abrir PR hacia main (sin merge), actualizar checkpoint y roadmap con estado real, registrar evidencia nueva y rutas; verificar HEAD, diff check, enlaces. Entregar informe breve por ID, duración, PR, HEAD y pendientes. 
