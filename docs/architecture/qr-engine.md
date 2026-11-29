# Motor QR y estrategia de codificación

## Objetivo

Consumir una biblioteca QR mantenida desde un adaptador interno y no acoplar la aplicación a APIs de terceros específicas.

## Candidatos iniciales

- **qrcode / node-qrcode:** candidato para codificación de matriz, niveles de corrección y exportación de datos.
- **qr-code-styling:** candidato para estilos y exportación SVG/Canvas.
- **Renderer SVG propio:** alternativa si la biblioteca de styling no ofrece control, consistencia o accesibilidad suficientes.

Selección definitiva del encoder: qrcode@1.5.4 mediante ADR-0004, aceptado en Sprint 001; las alternativas anteriores son históricas. Sprint 003 propone separar matriz y renderer sin sustituir el encoder. ECI continúa pendiente de gate S005.

## Interfaz conceptual

~~~ts
interface QREngine {
  encode(
    payload: string,
    options: QRGenerationOptions
  ): Promise<QRMatrix>;
}
~~~

El contrato real debe reflejar las capacidades verificadas de la biblioteca seleccionada. No exponer tipos internos de la dependencia al resto de la aplicación.

## Criterios de evaluación

1. Niveles L/M/Q/H.
2. Selección automática de versión.
3. Capacidad máxima y comportamiento con payload largo.
4. Codificación byte y compatibilidad Unicode.
5. Soporte ECI o estrategia documentada para lectores.
6. Control de quiet zone.
7. Generación determinista y exportación SVG.
8. Compatibilidad con logo, formas y colores.
9. Capacidad de decodificación posterior mediante una biblioteca independiente.
10. Licencia, actividad de mantenimiento, tamaño y vulnerabilidades conocidas.

## Unicode y payloads

No asumir que un string JavaScript implica compatibilidad universal. Probar acentos, caracteres no latinos, emoji, saltos de línea y caracteres reservados. Determinar si se necesita ECI y documentar la compatibilidad objetivo de los lectores.

## Corrección de errores y logos

L/M/Q/H son parámetros de codificación, no garantías de lectura. El logo cubre módulos de datos y puede invalidar el QR. El tamaño permitido debe derivarse de pruebas de decodificación y no copiar el rango heredado de 30–100%.

## Regla

No implementar algoritmos QR propios. La lógica específica de negocio vive en payload builders y la apariencia en un renderer independiente del motor.
