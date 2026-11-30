# Sprint 005 — Feature Freeze / corrección final

Autorización PO: 2026-11-30. PR #5 abierto, rama `sprint/005-quality-engineering`, HEAD autorizado al inicio `04e4f7c899ccb28bea571912a71ecb859a913e5b`; base `main` 5a927ae3e96654a3cce8e3090681a1fcf400909f. Presupuesto USD 0.

## Baseline
Corrida qa-20261130t010019125z-1fa30de9cb0343a68f569a17d0ab3b1b, código bd9ed783fa0c0a391e31556d887aff0207a23900: exit 1, 17/17 negativos PASS, E2E 96 pass/2 skips autorizados/1 timeout WebKit, estrés tres motores PASS, teardown PASS según Codex. Audit online cero hallazgos reportados pero stale: build frío QA 47 min 24 s, ventana 30 min. Matriz 0 PASS/6 FAIL/6 BLOCKED. Evidencia histórica no sustituye nueva corrida. Arquitecto verificó historial y documentación, no reprodujo pruebas ni inspeccionó ZIP.

## Alcance exclusivo
1. QR-005-14 audit stale: preparar imágenes/capas verificadas primero; ejecutar audit online fresco después del build y antes del runner aislado. Mantener ventana de 30 minutos, hash lockfile, Run ID, identidad de imágenes/checkout, validación estricta, no reutilizar evidencia anterior ni ampliar ventana. Prueba dirigida que reproduce build demorado y demuestra orden correcto y rechazo de stale.
2. Timeout WebKit tests/e2e/export.spec.ts, SVG gradiente seis payloads: reproducir caso dirigido en entorno Docker compatible, inspeccionar trace/log y fase Checking the final file; corregir únicamente causa demostrada. No aumentar timeout indiscriminadamente, omitir caso, introducir retries para ocultar fallo ni relajar fail closed. Registrar diagnóstico y regresión dirigida; si no reproducible, documentar y no inventar causa.
3. Ejecutar pruebas negativas del harness afectadas (conservar 17 casos existentes), y solo tras superar pruebas dirigidas, máximo una corrida completa final sobre commit limpio con imágenes/capas verificadas compatibles con código actual. Preservar hashes y comprobar identidad de dist; no reutilizar imagen obsoleta para evitar rebuild. Mantener batería, tres motores, estrés, auditoría, presupuestos, reporte portable saneado y teardown.

## Timebox y parada
60 minutos de reloj desde inicio de sesión de implementación, incluyendo diagnóstico, builds, pruebas, documentación y entrega. Registrar inicio, duración por fase y restante. Antes de iniciar corrida completa comprobar que cabe razonablemente en tiempo restante, reservando tiempo para cleanup y reporte. Si no cabe, no iniciarla; reportar BLOCKED. Al alcanzar límite, detener pruebas/procesos de forma segura, limpiar únicamente recursos propios, preservar evidencia parcial y publicar estado; solo cleanup y reporte mínimo si requieren tiempo adicional, declarar exceso. Sin segundo intento completo ni extensión autónoma. Si aparece defecto crítico ajeno, registrar bloqueo sin corregir fuera de alcance. No investigar ni remediar hallazgos no críticos nuevos.

## Entrega
Actualizar evidencia hardening, matriz, checkpoint y PR #5; registrar duración, resultados dirigidos, exit code, Run ID, reporte portable y hashes si se generó, bloqueos y diff check final. No afirmar PASS si no se ejecutó. Gates físicos CA-005-02/03/04/06/07/10 permanecen BLOCKED sin waiver. Sin dependencias nuevas, cambios de arquitectura, CI remoto, merge, despliegue, release, S006 o publicación pública. Mantener USD 0.

## Resultado de la autorización

La ejecución se documenta en [resultados Feature Freeze 2026-11-30](sprint-005-feature-freeze-results-2026-11-30.md). Se ejecutó una sola corrida completa, que cerró FAIL por una colisión `EEXIST` al reutilizar logs exclusivos durante la inspección post QA. La causa se corrigió y pasó la regresión dirigida, sin iniciar una segunda corrida. El documento de resultados incluye la auditoría fresca, el caso WebKit, hashes, reporte portable, límites y tiempos de fase.
