# Checkpoint — Sprint 002, remediación QR-002-01 a QR-002-04

- Repositorio: SalvadorAndrade/qr-studio.
- Rama autorizada: `sprint/002-content-engine`; PR #2 abierto hacia `main`.
- Main base autorizado: `df26b0f13ef75e31932213b0340c004dbfd4e6f9`.
- HEAD autorizado al iniciar la remediación: `0a641bdfce66cfe24b83970374ca1ec55a48b838`.
- Alcance autorizado: protección de contraseña Wi-Fi, validación de teléfono vCard, robustez Unicode/serialización y cobertura responsive/accesibilidad de los seis tipos.
- Estado: cuatro remediaciones implementadas y verificadas; PR #2 actualizado y abierto. El HEAD local, la rama remota y el HEAD del PR se verificaron iguales después de publicar este checkpoint.
- DC-008 a DC-013, CA-002-01 a CA-002-10 y ADR-0004 permanecen vigentes. No se cambió motor QR, dependencia, lockfile ni código fuera del alcance.
- No merge, CI remoto, despliegue ni Sprint 003.

## Evidencia ejecutada localmente

- `npm ci`: pass; 253 paquetes instalados, 260 auditados, cero vulnerabilidades. npm mostró una advertencia no bloqueante del script opcional de `fsevents@2.3.3`.
- `npm run lint`: pass.
- `npm run typecheck`: pass.
- `npm test`: 71 pruebas en 4 archivos, pass.
- `npm run build`: pass; Vite 8.4.0. JavaScript 417.08 kB / 135.18 kB gzip; CSS 21.10 / 5.73 kB; HTML 0.57 / 0.35 kB.
- `npm run test:e2e`: 7 pruebas Chromium, pass. Los seis formularios se verifican a 360/768/1440 px; Axe se ejecuta para cada uno a 360 y 1440 px; controles, labels y navegación por teclado cubiertos.
- `npm audit --audit-level=high`: cero vulnerabilidades.
- `git diff --check` sobre los cambios de remediación pasa. La revisión de todo el diff `origin/main`→rama detecta un espacio final preexistente en `docs/evidence/sprint-002-review.md:22`, fuera de los cuatro hallazgos autorizados; se dejó intacto.
- Capturas desktop y móvil actualizadas desde el Playwright local con datos sintéticos en `docs/evidence/sprint-002-desktop.png` y `docs/evidence/sprint-002-mobile.png`.
- Las regresiones verifican que WPA→nopass→WPA retenga el valor solo en memoria, vuelva a ocultar el password, cierre el inspector sensible y omita `P:` en la red abierta.
- Los builders rechazan sustitutos UTF-16 aislados con errores por campo y aceptan Unicode válido. JSDOM entrega los code units aislados con `fireEvent.change`; una prueba adicional simula `URIError` del builder para verificar el límite de recuperación de UI. El QR previo se limpia y el mensaje de serialización se mantiene separado del error de capacidad.
- vCard rechaza números opcionales sin dígitos, con `+` repetido/interno, puntuación malformada o paréntesis incompletos; acepta separadores comunes sin normalizar; vacío omite `TEL`.
- Cobertura automatizada de Axe y teclado; no se realizó auditoría manual de lector de pantalla ni prueba con cámaras físicas.
- Ver detalles, limitaciones y matriz actualizada en [evidencia Sprint 002](../evidence/sprint-002-results.md).

## Limitaciones y pendientes

- ECI sigue sin emitirse. La decodificación exacta de jsQR prueba round-trip de bytes en este entorno, no interoperabilidad Unicode con cámaras o lectores físicos.
- La interpretación semántica de `mailto:`, `tel:`, `WIFI:` y vCard tampoco se probó en dispositivos físicos.
- No se ejecutó CI remoto, no se desplegó y no se fusionó el PR. La decisión de cierre de Sprint 002 corresponde al Product Owner tras revisión.
- CA-002-10 queda pendiente de revisión por ese hallazgo de formato preexistente, aunque todos los comandos de instalación, lint, tipo, unidad, build, E2E y audit pasan localmente.

## Handoff

Implementador -> arquitecto: revisar exclusivamente QR-002-01 a QR-002-04, confirmar el diff y la evidencia actualizada en PR #2, y validar el HEAD remoto reportado al finalizar. El motor ADR-0004 y los criterios aprobados se conservaron. No iniciar Sprint 003 ni cerrar/mergear PR #2.
