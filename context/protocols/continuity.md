# Continuidad documental de QR Studio

Decisión del propietario: QR Studio es independiente. Se sustituye la integración experimental previa por un flujo exclusivamente Git + Markdown, sin CLI externa ni nuevos requisitos de infraestructura.

## Recuperación
Leer AGENTS.md; consultar main, PR activo y HEAD remoto. Leer docs/operations/checkpoint.md de la rama autorizada y seguir sus referencias al sprint, ADR y evidencias. Verificar existencia y relación de commits; si hay cambios posteriores, revisar su impacto. No asumir estado del checkout local desde GitHub. Si hay ambigüedad de rama o autorización, detener la operación afectada.

## Persistencia
Actualizar checkpoint.md en hitos de implementación, revisión, aceptación y entrega. Registrar repositorio, rama, PR, commit de contexto anterior al checkpoint, alcance autorizado, decisiones, estado de criterios, evidencia ejecutada/verificada/reportada/pendiente, restricciones, responsables y siguiente acción. Git conserva historial; no se requiere digest separado ni JSON. No incluir secretos, datos privados ni transcripciones. Publicar en rama autorizada; verificar HEAD remoto. No hacer merge ni iniciar otro sprint sin autorización. La ausencia de herramientas externas no es un bloqueo.
