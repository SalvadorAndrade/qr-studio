# Instrucciones para agentes de ingeniería

Antes de iniciar cualquier sesión, leer [protocolo de continuidad](context/protocols/continuity.md) y [checkpoint](docs/operations/checkpoint.md). GitHub es la fuente de verdad. Verificar rama/PR y autorización vigente. QR Studio es independiente: no requiere CLI, framework externo ni artefactos JSON de continuidad. Los checkpoints no conceden permisos.

Estas reglas aplican a Codex y a cualquier agente que modifique este repositorio.

## 1. Autoridad y flujo de trabajo

- El propietario del producto es Salvador Martínez Andrade.
- ChatGPT administra la definición funcional, arquitectura, documentación, decisiones y revisión técnica.
- Codex implementa únicamente el alcance de un sprint expresamente aprobado.
- No iniciar sprints, ampliar alcance, fusionar PR ni desplegar por iniciativa propia.
- Antes de cambiar una decisión aprobada, presentar evidencia, impacto y alternativa; esperar autorización.
- Mantener los documentos actualizados cuando una implementación cambie contratos o comportamiento.

## 2. Límites del producto MVP

- Aplicación cliente-first para QR estáticos.
- La generación y el renderizado deben ocurrir en el navegador.
- No introducir backend, API propia, base de datos, autenticación, cuentas, tracking ni analítica en el MVP.
- No transmitir payloads, números telefónicos, credenciales Wi-Fi, datos vCard, imágenes de usuario ni contenido de QR a servicios externos.
- No añadir QR dinámicos, redirecciones administradas o métricas al MVP.
- QRcdr 5.3.0 solo es referencia funcional. No copiar ni migrar PHP, jQuery, Bootstrap, sesiones, endpoints AJAX ni escritura temporal.

## 3. Reglas de arquitectura

- Mantener separados: formularios/tipos de payload, validación, adaptador del motor QR, modelo de diseño, render SVG y exportadores.
- No implementar desde cero el algoritmo QR, Reed–Solomon, máscaras ni codificación de bajo nivel.
- Encapsular la biblioteca QR tras una interfaz propia para permitir reemplazarla.
- SVG es la salida canónica. PNG debe rasterizarse desde el mismo artefacto/modelo visual.
- La vista previa y los archivos exportados deben representar el mismo diseño.
- Evitar lógica de negocio dentro de componentes visuales.
- No añadir dependencias sin justificar mantenimiento, tamaño, licencia, seguridad y beneficio.

## 4. Calidad QR y seguridad

- El contenido correcto y la decodificación tienen prioridad sobre la estética.
- Probar el payload exacto, no solo la apariencia de la matriz.
- Mantener una zona de silencio adecuada; la referencia inicial es al menos cuatro módulos.
- No afirmar que un nivel de corrección o un logo garantiza que el código sea escaneable.
- Validar y escapar cada formato de payload según sus reglas; sanitizar HTML no es suficiente.
- Tratar archivos cargados como entrada no confiable. SVG arbitrario no se debe insertar directamente en el DOM ni incrustar sin sanitización.
- No registrar payloads, contraseñas Wi-Fi, datos personales o contenido de archivos.
- No usar APIs externas para generar, almacenar o analizar QR.

## 5. UX y diseño

- Dirección visual Light.
- Interfaz responsive, accesible y utilizable con teclado.
- La vista previa debe actualizarse con los cambios relevantes sin perder el contenido introducido.
- Mostrar errores junto al campo correspondiente y explicar cómo corregirlos.
- Advertir cuando colores, gradientes, logos, transparencia o formas reduzcan la legibilidad.
- No usar recursos visuales decorativos que oculten controles o reduzcan contraste.
- Uso efectivo obligatorio de componentes de shadcn/ui (https://ui.shadcn.com/), Amicro (https://amicro.dev/) y React Bits (https://reactbits.dev/). Incorporar al menos un componente real, integrado y visible de cada uno de estos tres catálogos, adaptado a los tokens de QR Studio; no basta citar o imitar. Aceternity UI queda expresamente exceptuada por el propietario para Sprint 001, sin obligación de reemplazarla; no incorporar su fuente mientras su licencia de redistribución no esté aclarada. Seleccionar código compatible con React/Vite y licencia que permita publicación; conservar avisos y atribución. No instalar catálogos completos ni duplicar motores de animación. Si una fuente no es accesible o su licencia/compatibilidad impide usarla, documentar evidencia y solicitar excepción al propietario; no inventar procedencia ni sustituirla silenciosamente. Motion selectivo, reduced-motion, teclado, contraste y rendimiento siguen siendo obligatorios.

## 6. Pruebas obligatorias

- Unit tests de validación y construcción de payloads por tipo.
- Pruebas de regresión para Unicode, caracteres reservados, saltos de línea y campos vacíos.
- Pruebas de decodificación de QR generado, SVG exportado y PNG exportado.
- Pruebas de accesibilidad y responsive para flujos principales.
- Ejecutar lint, typecheck, tests y build antes de solicitar revisión.
- No declarar una prueba ejecutada si solo se inspeccionó su configuración.

## 7. Git y entrega

- Trabajar en una rama de sprint; no desarrollar directamente en main.
- PR pequeño, con resumen, decisiones, pruebas ejecutadas, riesgos y capturas cuando aporten valor.
- No cambiar configuraciones de producción, dominios, secretos, hosting o permisos sin autorización.
- No agregar secretos, datos reales de clientes ni archivos personales.
- No hacer squash merge ni deploy: requieren autorización explícita del propietario.
