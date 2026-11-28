# Integración operativa con SpecForge

Estado: bloqueado antes de la integración CLI; la evaluación local no encontró la CLI SpecForge. No se generaron checkpoint/handoff/puntero ni se ejecutaron restore/audit. Ver [evidencia del bloqueo](caccp-cli-blocker.md). SpecForge es privado y está en desarrollo. No copiar su código ni instalarlo como dependencia npm, publicar paquete, activar MCP, crear servicios o incurrir en gasto.

## Tarea local autorizada — PR #1
Verificar checkout y remoto, sincronizar sin descartar trabajo local. Inspeccionar CLI local de SpecForge si existe, su versión/commit, requisitos de manifest y esquema, comandos y capacidad para operar sobre un repositorio externo. Usar entorno aislado existente; no instalar dependencias, modificar SpecForge ni configuración global sin aprobación adicional. Si no existe CLI compatible, reportar bloqueo con evidencia y propuesta; no fabricar JSON ni implementar un segundo motor.

Si compatible, preparar seeds temporales fuera del repo, con referencias relativas a AGENTS.md, protocolo, alcance, sprint, ADR, evidencia, avisos de licencia y estado operativo. Commit de contexto debe ser limpio y anterior al commit de persistencia. Ejecutar comandos reales, confirmando sintaxis mediante ayuda local:
- specforge context status --json
- specforge checkpoint --input <seed> --json
- specforge handoff create --input <seed> --json
- specforge restore --json
- specforge context-audit --json
- specforge handoff show <id> --json

Usar roles implementer -> architect/reviewer, alcance Sprint 001 y adopción CACCP, allowed_operations vacío. Registrar PR #1 y restricciones. Clasificar pruebas históricas como reportadas salvo que el actor que las ejecutó registre evidencia propia identificable. Conservar pendientes de ECI/lectores físicos, revisión de excepción Aceternity, discrepancia de bundle y diff --check. No cerrar criterios por mera existencia de informe.

Persistir .specforge/context/current.json, checkpoints/<id>.json, handoffs/<id>.json y demás artefactos necesarios generados por CLI, más docs/operations/checkpoint.md. Revisar exclusión de seeds, secretos, rutas privadas y contenido propietario. Si hay journal necesario para integridad, conservarlo tras revisión. Verificar SHA-256 de bytes exactos y relaciones Git, ejecutar restore/audit nuevamente tras commit, publicar solo sprint/001-foundations sin force, verificar HEAD remoto y PR. Registrar comandos y resultados reales, limitaciones y estado de recuperación; actualizar PR con links a artefactos. No ejecutar CI remoto, merge, deploy ni Sprint 002. Si alguna verificación falla, no declarar READY ni ocultarla. No cambiar código de aplicación en esta tarea.
