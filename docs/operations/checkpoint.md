# Checkpoint — Sprint 001, remediación para revisión arquitectónica

- Repositorio: SalvadorAndrade/qr-studio.
- Rama: `sprint/001-foundations`; PR #1 abierto hacia `main`.
- Base: `43fa0177bc7be1892d441f29a06a6d12d7fb0fd5`.
- Commit de contexto anterior a esta actualización: `0d2b9e8e4cd10951bbb6fd847eb6c1f72e918dad` (código, pruebas y evidencias de remediación).
- Estado: remediación implementada y validada localmente; publicación y revisión final pendientes. Sprint 001 permanece abierto.
- Autorización: el PO autorizó remediación acotada, actualización del checkpoint y del PR existente, y ratificó excepción de Aceternity UI. No merge, CI remoto, despliegue ni Sprint 002.

## Evidencia de esta remediación

- Verificada desde GitHub antes de editar: repositorio, rama autorizada, PR #1 abierto/no fusionado, HEAD de referencia `eb7e72911401ebc9aa78d38f7823333381a0fa6f` y `main` en `43fa0177bc7be1892d441f29a06a6d12d7fb0fd5`.
- Sincronizado por fast-forward desde el checkout limpio hasta el HEAD autorizado.
- Ejecutado en Node 24.22.3/npm 11.19.1: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (27 pruebas), `npm run build`, `npm run test:e2e` (6 pruebas) y `npm audit --audit-level=moderate` (0 vulnerabilidades).
- Ejecutado: `git diff --check` y `git diff --cached --check`; sin errores antes del commit de código/evidencia.
- Validación URL corregida: se exige esquema HTTP(S) explícito con `//` y autoridad no vacía, se preserva el payload original y se rechazan formas que `new URL` podría normalizar. Unit y E2E cubren variantes malformadas.
- Memoización: validación y generación dependen de `[kind, value]`; la regresión de UI confirma que un rerender sin cambios no vuelve a llamar al encoder.
- Cargas grandes medidas en Chromium 159.0.8154.6 arm64: 1,600 ASCII aceptados en versión 40 en 6.3–6.6 ms (5 muestras); 1,700 rechazados en 0.0–0.2 ms; 100,000 rechazados en 0.6 ms (una muestra). No se añadió un límite preventivo separado; alcance y metodología están en [evidencia de resultados](../evidence/sprint-001-results.md).
- Bundle reconciliado en un build Vite 8.4.0: JS 402.86 kB (131.09 kB gzip), CSS 19.13 kB (5.34 kB gzip), HTML 0.57 kB (0.35 kB gzip). El mismo resultado aparece en [ADR-0004](../decisions/ADR-0004-qr-engine.md) y el informe.
- ECI: `qrcode` genera bytes UTF-8, pero no declara ECI en el símbolo. `jsQR` recuperó el fixture Unicode mediante inferencia; no se probaron lectores físicos. Antes de release se debe ensayar Unicode en lectores iOS/Android objetivo y decidir si hace falta ECI.
- Evidencia histórica de la implementación inicial (seis E2E, capturas y spike de motores) sigue clasificada como reportada por el implementador original; no se atribuye de nuevo a este actor salvo las ejecuciones enumeradas arriba.

## Decisiones y pendientes

1. URL estricta, memoización, pruebas de regresión, mediciones de bundle y `git diff --check`: remediados en `0d2b9e8`.
2. Excepción Aceternity: ratificada por el PO. No integrar su fuente. Los tres componentes requeridos restantes permanecen visibles.
3. ADR-0004: recomendación `qrcode` documentada; aceptación definitiva pendiente del arquitecto/PO.
4. ECI: limitación documentada; interoperabilidad Unicode en lectores físicos sigue pendiente.
5. Bundle: discrepancia histórica reemplazada por una medición final única en ADR e informe.
6. CI remoto no se ejecutó. No se ha fusionado ni desplegado.

## Handoff

Implementador → arquitecto/revisor: recuperar directamente el commit publicado, verificar regresiones de URL y memoización, resultados locales, diff check y consistencia de bundle/ECI. El arquitecto/PO decide aceptación final de ADR-0004, compatibilidad Unicode y cierre del Sprint 001. Mantener PR #1 abierto; no iniciar Sprint 002.
