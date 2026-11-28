# Modelo de dominio

Este modelo describe conceptos y contratos lógicos, no tablas de base de datos. El MVP no tiene persistencia remota.

## Entidades y valores

### PayloadDefinition

- type: identificador del tipo (url, text, email, phone, wifi, vcard, etc.).
- fields: campos tipados del formulario.
- validate(fields): errores estructurados por campo.
- build(fields): payload serializado exacto.
- describe(fields): resumen legible que no sustituye al payload.

### QRPayload

- type: tipo de contenido.
- value: cadena exacta codificada.
- encoding: estrategia de caracteres utilizada.
- metadata: información no sensible necesaria para pruebas o render, sin duplicar datos privados.

No registrar ni enviar value a telemetría.

### QRGenerationOptions

- errorCorrection: L, M, Q o H.
- version: automática en el MVP salvo que una necesidad técnica justifique exponerla.
- margin: módulos de zona silenciosa.
- encoding/ECI: política definida por el adaptador QR.

### QRDesign

- foreground: color o gradiente.
- background: color, transparente o imagen local normalizada.
- dotStyle: estilo seleccionado.
- eyeFrameStyle / eyeCenterStyle: estilos de marcadores.
- logo: imagen normalizada y configuración limitada.
- frame: preset opcional.
- quietZone: margen validado.

### QRArtifact

- matrix: matriz QR producida por el motor.
- design: QRDesign validado.
- svg: artefacto vectorial canónico.
- warnings: avisos de legibilidad.
- validation: resultados de las comprobaciones.

### ExportRequest

- format: svg o png en el MVP.
- widthPx / heightPx: dimensiones raster cuando corresponda.
- filename: nombre saneado y no ejecutable.

## Invariantes

- El payload se valida antes de codificar.
- El renderizador recibe una matriz QR válida y un diseño normalizado.
- La zona silenciosa no se reduce por debajo del mínimo aprobado.
- El mismo QRArtifact alimenta preview y export.
- No se persisten ni transmiten datos del usuario en el MVP.
