# Sprint 002 — Revisión arquitectónica y remediación autorizada

Fecha: 2026-11-28. PR #2, rama sprint/002-content-engine, HEAD revisado 63ab22ed302e691705de1d2e040291f51f9b3026, base df26b0f13ef75e31932213b0340c004dbfd4e6f9. Resultado: NEEDS MINOR REMEDIATION. PO autorizó exclusivamente QR-002-01 a QR-002-04. No merge ni Sprint 003.

## Hallazgos y criterios de regresión
### QR-002-01 — Wi-Fi: restablecer ocultación de contraseña (media)
En src/QRStudioApp.tsx passwordVisible se reinicia al alternar tipo de QR, pero no al alternar seguridad WPA/nopass. Si se revela, cambia a abierta y vuelve a WPA, reaparece visible. Restablecer ocultación cuando cambie seguridad; mantener valor en memoria según DC-008 y omitir P: en red abierta. Regresión UI: revelar, cambiar a abierta, confirmar ausencia del campo y P:, volver a WPA, confirmar type=password y que solo una nueva acción explícita revela. Mantener inspección de payload sensible cerrada ante cambios. CA-002-04/09.

### QR-002-02 — vCard: validar teléfono opcional (media)
En src/payloads/vcard.ts isValidVCardPhone admite solo puntuación/espacios (ej. +++, (), ---). Rechazar entradas no vacías sin dígitos, signos + repetidos o internos, y puntuación malformada; aceptar números locales/internacionales razonables con separadores habituales sin normalizar silenciosamente. No exigir E.164 a vCard ni verificar asignación. Campo vacío sigue opcional; conservar límite existente. Documentar reglas y pruebas positivas/negativas, incluida ausencia de TEL para vacío, sin cambiar DC-010 de Phone. CA-002-05.

### QR-002-03 — Serialización robusta (media)
encodeURIComponent en shared.ts puede lanzar URIError con sustitutos UTF-16 aislados; buildPayload se ejecuta antes del try/catch de generación en QRStudioApp.tsx. Rechazar Unicode malformado con error estructurado por campo en builders relevantes (no sustituir silenciosamente por U+FFFD), conservar Unicode válido y bytes exactos. Proteger límite de serialización en UI con error recuperable y limpieza del preview anterior; no confundir error de serialización con capacidad. Unit: sustitutos alto/bajo aislados en asunto/cuerpo y casos válidos con pares/emoji; revisar otros builders para consistencia. UI test de fallo de serialización y recuperación al corregir entrada (mock si navegador no permite introducir esos code units, documentar método). CA-002-02/06/07.

### QR-002-04 — Responsive/accesibilidad en seis formularios (baja)
E2E actual mide overflow y axe principalmente en URL. Ampliar pruebas a todos los tipos en 360/768/1440 px, con datos sintéticos representativos y estados relevantes; verificar etiquetas, navegación/focus por teclado, controles de Wi-Fi y campos extensos de vCard. Ejecutar axe por tipo al menos en móvil y escritorio, sin ocultar contenido mediante animaciones; conservar reduced-motion y privacidad. Documentar alcance real, no declarar auditoría manual de lector de pantalla si no ejecutada. CA-002-08/09.

## Entrega
Repetir npm ci, lint, typecheck, unit, build, test:e2e, audit y git diff --check origin/main...HEAD. Registrar resultados y métricas reales, regresiones específicas, matriz CA actualizada y capturas sintéticas aplicables en sprint-002-results.md; actualizar checkpoint y PR #2. Mantener motor ADR-0004, dependencias y alcance. No refactor general ni nuevo sprint. ECI/lectores físicos, rendimiento móvil y límites preventivos continúan como gates de Sprint 005.

## Evidencia y límites del revisor
Verificada: HEAD/base/PR, diff, código builders y UI, pruebas versionadas. Reportada por Codex: 46 unit, 7 E2E, 0 vulnerabilidades, bundle, capturas y resultados locales. No ejecutados por revisor: pruebas, inspección visual de capturas, CI remoto. La separación futura de componentes de QRStudioApp.tsx es recomendación para planificación posterior, no parte de esta remediación.

## Revisión final — 2026-11-28

El arquitecto revisó el HEAD de remediación 7555fe9d2530472564ac9d99f4b59fe8d9723519. Los cuatro hallazgos se consideran resueltos por inspección estática de código y regresiones. Los resultados 71 unit, 7 E2E y 12 escaneos Axe son reportados por Codex; no reproducidos por arquitecto. El PO autorizó corregir el espacio final de este documento y reconciliar evidencias; se elimina el espacio identificado. La comprobación del diff textual remoto es independiente de ejecutar git diff --check en un checkout; esta última no se ha repetido tras la corrección. No merge ni Sprint 003. ECI y lectores físicos siguen como gates de release.
