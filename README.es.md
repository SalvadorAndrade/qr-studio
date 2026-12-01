<p align="center"><a href="README.md">English</a> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="docs/portfolio/assets/hero-es.svg" alt="QR Studio de Maginova Lab — crea, diseña, verifica y comparte códigos QR estáticos desde tu navegador" width="100%"></p>

<p align="center">
  <img alt="React 19.3.1" src="https://img.shields.io/badge/React-19.3.1-20232A?logo=react">
  <img alt="TypeScript 5.9.3" src="https://img.shields.io/badge/TypeScript-5.9.3-3178C6?logo=typescript&logoColor=white">
  <img alt="Vite 8.4.0" src="https://img.shields.io/badge/Vite-8.4.0-646CFF?logo=vite&logoColor=white">
  <img alt="Tailwind CSS 4.3.5" src="https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Encoder QR qrcode 1.5.4" src="https://img.shields.io/badge/QR_encoder-qrcode_1.5.4-5147D8">
</p>

<p align="center">
  <img alt="Playwright" src="https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright">
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-Unit_tests-729B1B?logo=vitest&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-QA-2496ED?logo=docker&logoColor=white">
  <img alt="Web Workers" src="https://img.shields.io/badge/Web_Workers-Local_processing-5147D8">
  <img alt="GitHub Actions" src="https://img.shields.io/badge/GitHub_Actions-Manual_QA-2088FF?logo=githubactions&logoColor=white">
</p>

<p align="center"><a href="#resumen">Resumen</a> · <a href="#funcionalidades">Funciones</a> · <a href="#capturas">Capturas</a> · <a href="#arquitectura">Arquitectura</a> · <a href="#evidencia-de-ingeniería">Ingeniería</a> · <a href="#iniciar-en-local">Ejecutar</a> · <a href="#sobre-el-autor">Autor</a></p>

## Resumen

**QR Studio** es un estudio en el navegador para crear, personalizar, previsualizar y exportar códigos QR estáticos. Reúne seis formatos de contenido y un editor visual en un flujo local. Resuelve la brecha entre convertir contenido en un archivo QR con buen acabado y tener confianza en que el archivo exportado aún corresponde al payload previsto.

Es un proyecto independiente de portafolio de **Salvador Martínez Andrade**, presentado bajo la marca **Maginova Lab**. La aplicación no requiere cuenta ni backend para generar QR. Un código QR es estático: su contenido queda fijado al crearlo.

> **Demo pública:** pendiente de una autorización independiente de despliegue. Aún no hay una URL pública de demo.

<p align="center"><a href="docs/portfolio/assets/screenshots/01-editor-desktop.png"><img src="docs/portfolio/assets/screenshots/01-editor-desktop.png" alt="Vista real del editor de QR Studio" width="100%"></a></p>

## Funcionalidades

- Crear payloads para URL web, texto plano, email, teléfono, Wi-Fi y vCard.
- Personalizar colores sólidos, gradientes, formas de módulos y marcadores, corrección de errores y un logo raster procesado localmente.
- Partir de seis presets originales y conservar la zona de silencio de cuatro módulos.
- Previsualizar el diseño y exportar SVG o PNG con una resolución seleccionada.
- Verificar localmente el archivo final contra el payload exacto antes de habilitar la descarga.

La validación aumenta la confianza en el archivo generado; no garantiza que todas las cámaras o lectores físicos puedan escanear cualquier diseño.

## Capturas

Son capturas de la aplicación en ejecución con contenido sintético. La galería de presets muestra seis vistas QR generadas por la aplicación a partir de su texto de muestra fijo.

| Editor de escritorio | Editor móvil |
|---|---|
| <img src="docs/portfolio/assets/screenshots/01-editor-desktop.png" alt="Editor de QR Studio en escritorio con formulario de contenido, vista previa QR, seis presets y controles de exportación" width="100%"> | <img src="docs/portfolio/assets/screenshots/02-editor-mobile.png" alt="Editor responsive de QR Studio en móvil con selector de contenido y vista previa QR generada" width="100%"> |

| Galería de presets | Personalización con gradiente |
|---|---|
| <img src="docs/portfolio/assets/screenshots/03-preset-gallery.png" alt="Seis vistas QR reales de los presets Classic, Indigo, Ocean, Forest, Sunset y Monochrome Rounded" width="100%"> | <img src="docs/portfolio/assets/screenshots/04-gradient-editor.png" alt="QR Studio con una vista QR real y controles editables para el gradiente de color" width="100%"> |

| Vista con logo local | Exportación verificada |
|---|---|
| <img src="docs/portfolio/assets/screenshots/05-logo-applied.png" alt="Vista de QR Studio con logo raster sintético, corrección alta y advertencia visible sobre escaneabilidad" width="100%"> | <img src="docs/portfolio/assets/screenshots/06-export-verified.png" alt="Export Studio después de verificar localmente un PNG y confirmar el payload exacto" width="100%"> |

## Recorrido del producto

La animación muestra la entrada de contenido, un cambio de preset y gradiente, y después la verificación local y el inicio de la descarga PNG. Se ensambló a partir de capturas reales de la aplicación en ejecución; la captura estática de escritorio anterior es una alternativa.

<p align="center"><img src="docs/portfolio/assets/qr-studio-demo.gif" alt="Secuencia animada: crear un QR de texto, aplicar un diseño, verificar el PNG localmente e iniciar la descarga" width="88%"></p>

## Arquitectura

```mermaid
flowchart LR
  subgraph Browser["Navegador — procesamiento local"]
    UI["Editor React<br/>seis formularios"] --> Builders["Constructores tipados<br/>validación y serialización"]
    Builders --> Encoder["Adaptador qrcode<br/>matriz QR"]
    Encoder --> Renderer["Renderizador SVG controlado<br/>diseño y zona de silencio"]
    Renderer --> Preview["Vista previa SVG"]
    Renderer --> Artifact["Artefacto SVG canónico"]
    Artifact --> Format{"SVG o PNG"}
    Format -->|SVG| Verify["Worker bajo demanda<br/>rasterizado local y comprobación jsQR"]
    Format -->|PNG| Raster["Worker bajo demanda<br/>rasterizado PNG"]
    Raster --> Verify
    Verify -->|payload exacto| Download["Descarga del archivo verificado"]
  end
```

La construcción de payloads, codificación QR, renderizado SVG y verificación de exportación son responsabilidades separadas. El encoder es `qrcode`; `jsqr` es un decoder independiente que se carga con el worker de exportación al preparar un archivo. La aplicación no tiene backend, base de datos, cuentas ni telemetría.

## Stack tecnológico

Las API nativas del navegador (SVG, Canvas, OffscreenCanvas, Web Workers y Blob) permiten renderizar y verificar archivos localmente. Docker Compose proporciona QA opcional y GitHub Actions ofrece un workflow manual no ejecutado remotamente.

Las versiones siguientes están fijadas en `package.json` / `package-lock.json` del repositorio.

| Tecnología | Versión | Uso en QR Studio |
|---|---:|---|
| React / React DOM | 19.3.1 / 19.3.1 | Interfaz de edición, vista previa y exportación basada en componentes. |
| TypeScript | 5.9.3 | Contratos tipados estrictos para contenido, diseño QR y exportación. |
| Vite / `@vitejs/plugin-react` | 8.4.0 / 6.3.0 | Servidor de desarrollo, compilación de producción e integración con React. |
| Tailwind CSS / `@tailwindcss/vite` | 4.3.5 / 4.3.5 | Estilos utilitarios mediante Vite, junto al CSS propio del producto. |
| `qrcode` | 1.5.4 | Único encoder QR, usado detrás del adaptador interno de matriz. |
| `jsqr` | 1.4.0 | Decoder local independiente para verificar el archivo final exportado. |
| Motion / Lucide React | 14.14.0 / 1.83.0 | Transiciones de interfaz e iconos. |
| Vitest / jsdom | 5.1.2 / 29.0.0 | Pruebas unitarias y entorno similar al navegador. |
| `@testing-library/react` / `@testing-library/jest-dom` | 16.3.3 / 6.9.1 | Pruebas de componentes React y aserciones sobre el DOM accesible. |
| `@playwright/test` / `@axe-core/playwright` | 1.65.1 / 4.14.1 | E2E en Chromium, Firefox y WebKit; descargas, responsive y accesibilidad. |
| ESLint / typescript-eslint | 10.16.0 / 8.74.0 | Análisis estático de JavaScript y TypeScript. |
| `@eslint/js` / `globals` | 10.0.1 / 17.14.0 | Reglas base de ESLint y definiciones de globales. |
| `pngjs` | 7.0.0 | Decodificación PNG e inspección de píxeles en herramientas de pruebas de navegador. |
| Paquetes de tipos TypeScript | `@types/node` 24.10.1; `@types/qrcode` 1.5.6; `@types/react` 19.3.0; `@types/react-dom` 19.3.0 | Declaraciones de tipos para las herramientas y bibliotecas de la aplicación. |
| Node.js / npm | `>=24.22.3 <25` / `>=11.0.0` | Toolchain local soportado, según `package.json`. |

La tabla incluye todas las dependencias directas de ejecución y desarrollo; las transitivas están fijadas en `package-lock.json`. `npm run test:qa-harness` ejecuta las pruebas del contrato del runner QA. Docker Compose es opcional para el harness QA aislado y no se necesita para compilar o usar el producto.

## Evidencia de ingeniería

La última corrida automatizada registrada es del **2026-11-30**, Run ID `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5`, contra el commit `813610c87f53dc0219ada813de503c7260e5f7d0`. El código de aplicación de ese commit coincide con `main`; los cambios posteriores fueron solo de documentación.

| Evidencia | Resultado registrado |
|---|---|
| Pruebas unitarias | 129 pasaron en 10 archivos. |
| Pruebas negativas del QA harness | 18 pasaron. |
| E2E de producción | 97 pasaron, 2 skips autorizados, 0 fallidas en Chromium, Firefox y WebKit. |
| Auditoría de dependencias | 0 vulnerabilidades reportadas en 295 paquetes al momento de la consulta. |
| JavaScript inicial | 150.75 kB gzip reportados por Vite; presupuesto aprobado 154.85 kB. |
| Worker y decoder diferidos | 48,574 B gzip nivel 9; objetivo aprobado 75,000 B. |
| Corrida Docker completa | **Exit 1.** El estrés WebKit no verificó el fixture de 1,600 bytes, versión 40, a 2048 px (`2048:Error`) y alcanzó el timeout de 180 segundos. La causa no quedó aislada. |

El Product Owner excluyó ese caso extremo de estrés WebKit de la aceptación del showcase. La evidencia conserva el fallo y no lo cambia a PASS. Los seis gates físicos/manuales no se ejecutaron y siguen bloqueados. Estos resultados son evidencia de ingeniería, no una certificación de producción ni una afirmación de compatibilidad universal de escaneo. Consulta la [matriz de gates](docs/evidence/sprint-005-release-gates.md) y la [decisión de aceptación de portafolio](docs/evidence/sprint-005-portfolio-acceptance.md).

## Iniciar en local

Requisitos: Node.js 24.22.3 y npm 11.x.

```sh
git clone https://github.com/SalvadorAndrade/qr-studio.git
cd qr-studio
npm ci
npm run dev
```

Compilar y previsualizar el bundle de producción:

```sh
npm run build
npm run preview
```

Comandos de calidad:

```sh
npm run lint
npm run typecheck
npm test
npm run test:qa-harness
npx playwright install chromium firefox webkit  # solo para la primera ejecución E2E
npm run test:e2e
```

El harness Docker de QA es opcional y requiere Docker Compose y recursos locales para las imágenes de navegador. Su auditoría de dependencias consulta los metadatos del registro público de npm. No se necesita para compilar o usar QR Studio. Consulta la [guía Docker QA](docs/testing/docker-qa.md).

## Método y decisiones de arquitectura

El proyecto usa incrementos cortos y documentados con Architecture Decision Records. Las decisiones principales son generación QR estática client-first, límites separados entre payload/motor/renderizador/exportación, un encoder externo y un renderizador SVG controlado, además de la verificación local fail-closed del archivo final. El algoritmo QR no se reimplementa.

- [ADR-0001 — Producto estático y client-first](docs/decisions/ADR-0001-static-client-first.md)
- [ADR-0002 — Límites de arquitectura](docs/decisions/ADR-0002-architecture-boundaries.md)
- [ADR-0003 — Stack base](docs/decisions/ADR-0003-stack-baseline.md)
- [ADR-0004 — Motor QR](docs/decisions/ADR-0004-qr-engine.md)
- [ADR-0005 — Renderizador SVG controlado](docs/decisions/ADR-0005-controlled-svg-renderer.md)
- [ADR-0006 — Gate de verificación runtime de exportación](docs/decisions/ADR-0006-runtime-export-verification-gate.md)

El [caso de estudio del proyecto](docs/portfolio/case-study.md) resume el problema, decisiones y trade-offs. Las [notas de assets](docs/portfolio/assets/README.md) registran procedencia y optimización de capturas. La [preparación para un sitio estático](docs/portfolio/render-static-site.md) y la [propuesta de metadatos del repositorio](docs/portfolio/github-metadata-proposal.md) son notas de planificación; no representan una demo desplegada ni cambios en los ajustes del repositorio.

## Sobre el autor

**Salvador Martínez Andrade** — Technical Project Manager · Arquitectura de software · Ingeniería asistida por IA. Creador de **Maginova Lab**.

- [LinkedIn](https://www.linkedin.com/in/salvador-martinez-andrade-473836145/)
- [GitHub](https://github.com/SalvadorAndrade)
- Demo pública: **pendiente de autorización independiente de despliegue**.

## Licencia

El repositorio no declara una licencia open source. El proyecto se presenta como trabajo de portafolio; no presupongas permiso para reutilizar o redistribuir el código o sus assets.
