# CACCP — QR Studio

Adopción autorizada por el propietario el 2026-11-28. Adaptado de SpecForge, commit 3360a4abd7f2227f5dea2d3473dafaa3759a8dbf, context/protocols/continuity.md. No se publica código, esquemas ni artefactos privados de SpecForge. Este documento es normativo para QR Studio; no afirma que su CLI esté instalada o sea compatible.

## Reglas
- CACCP-001/002: Git y artefactos versionados son fuente de verdad; ninguna conversación debe ser indispensable.
- CACCP-003: recuperar contexto antes de planificar o modificar.
- CACCP-004/005: persistir checkpoints en hitos significativos y antes de transferir trabajo cuando sea posible, no por cada mensaje.
- CACCP-006: handoffs neutrales al proveedor; no lanzan agentes.
- CACCP-007: verificar identidad, rama, PR, HEAD remoto, relaciones Git, digest del checkpoint y referencias.
- CACCP-008: distinguir evidencia ejecutada (por el actor), verificada (comprobación independiente), reportada (por otro actor), pendiente (sin comprobación).
- CACCP-009: los artefactos no conceden autorización; verificar aprobación del PO y permisos efectivos.
- CACCP-010: registrar siguiente acción, alcance, restricciones, bloqueos, pendientes y responsables.
- CACCP-011/012: minimizar datos, excluir secretos y transcripciones, permitir recuperación independiente.

## Recuperación
1. Confirmar repositorio SalvadorAndrade/qr-studio, remoto, rama, PR y HEAD; consultar main y rama activa por separado. En checkout local, preservar cambios y hacer fetch autorizado; nunca reset/stash automático.
2. Leer AGENTS.md y estado operativo; resolver rama autorizada con PR y aprobación. Si hay candidatos ambiguos, consultar al PO.
3. Leer .specforge/context/current.json en esa rama, checkpoint referenciado, handoff y documentos vinculados. Verificar SHA-256 de bytes exactos, integridad de handoff y ascendencia del commit de contexto. Verificar que el commit que contiene el checkpoint está publicado; no exigir que un checkpoint contenga su propio SHA futuro.
4. Si CLI SpecForge está disponible y validada para este repo, ejecutar restore --json, context-audit --json y handoff show ID --json. No asumir compatibilidad ni instalar por iniciativa propia.
5. Con GitHub solamente, verificar refs y artefactos remotos; no afirmar acceso al checkout local ni ejecución de pruebas. Si no se pueden verificar bytes exactos, indicar pendiente y no declarar READY.
6. Continuar solo dentro de autorización vigente. READY de contexto no equivale a aceptación del sprint.

## Persistencia
Usar Context Engine de SpecForge cuando se demuestre compatibilidad, sin copiar su implementación. Historial inmutable; no editar JSON generados a mano. Checkpoint captura commit anterior a su persistencia, referencias y digests, evidencia y pendientes. Handoff vincula checkpoint vigente y digest; no transmite autoridad. Publicar ambos en rama autorizada; no cambiar main ni fusionar sin autorización. Ver [operaciones](../../docs/operations/context-engine.md) y [handoff](handoff.md).
