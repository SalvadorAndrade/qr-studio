# Checkpoint — Sprint 001, revisión arquitectónica

- Repositorio: SalvadorAndrade/qr-studio.
- Rama: sprint/001-foundations; PR #1 abierto hacia main.
- Base: 43fa0177bc7be1892d441f29a06a6d12d7fb0fd5.
- Commit de contexto antes de esta actualización: 05b05bd8327f5837542860d0db06321f77c2953b.
- Estado: remediación autorizada; revisión final pendiente; no cerrado.
- Autorización: propietario aprobó continuar QR Studio independiente, autorizó remediación del Sprint 001 y ratificó excepción de Aceternity UI. No merge, CI remoto, despliegue ni Sprint 002.

## Evidencia
- Verificada por arquitecto vía GitHub: PR abierto y mergeable al consultar; engine.ts usa qrcode y SVG controlado; validadores URL/texto; editor React; pruebas E2E presentes; workflow manual; manifest con un encoder de producción.
- Reportada por implementador: 19 unit y 6 E2E, lint/typecheck/build, resultados de spike, capturas y tamaños; ver [evidencia](../evidence/sprint-001-results.md). No reproducidos por arquitecto.
- [ADR-0004](../decisions/ADR-0004-qr-engine.md) pendiente de aceptación final.

## Revisión y pendientes
1. URL: new URL acepta variantes sin // (por ejemplo https:example.com); el contrato exige esquema explícito HTTP(S). Añadir comprobación de prefijo/autoridad y regresiones; evitar normalización silenciosa de payload. Implementador.
2. useMemo depende de objeto validation recreado cada render; usar dependencia estable por tipo/valor o eliminar memo innecesario, y evaluar límite preventivo de entrada/latencia con casos grandes. Implementador.
3. Excepción Aceternity ratificada por PO; DC-002/CA-02 y normas actualizados. No incorporar fuente sin licencia. Verificar los tres catálogos restantes.
4. Reconciliar bundle ADR vs informe y registrar git diff --check realmente ejecutado. Implementador.
5. ECI y lectores físicos: documentar limitación y criterio de validación previo a release. Arquitecto/implementador.
6. CI remoto no ejecutado; no afirmar resultado verde. Capturas presentes según árbol previo, no inspeccionadas visualmente en esta revisión.

## Handoff
Arquitecto -> implementador: ejecutar remediación acotada de puntos 1, 2, 4 y documentar punto 5, repetir pruebas locales, actualizar evidencias y checkpoint en el mismo PR. No introducir funcionalidades nuevas. Siguiente acción: Codex sincroniza rama y ejecuta remediación autorizada; después arquitecto revisa y PO decide aceptación de ADR-0004, limitación ECI y merge. Mantener PR abierto.
