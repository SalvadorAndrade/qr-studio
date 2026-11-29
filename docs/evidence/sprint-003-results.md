# Sprint 003 — Creative Editor results

**Delivery status:** READY FOR REVIEW. QR-003-01 through QR-003-06 have been remediated and verified locally. The Product Owner's real visual review remains required before Sprint 003 acceptance.
**Branch:** `sprint/003-creative-editor`.
**Authorized base:** `3572570782b0b84a6b8666ee78ea4f7219422783`.
**Scope:** T1–T7 and CA-003-01–CA-003-12 only. No new packages, backend, persistence, downloads, deployment, merge, remote CI, or Sprint 004 work.

## Summary

The six Sprint 002 content builders now feed a modular creative editor. QR creation remains local and uses the approved `qrcode` encoder. The QR matrix is memoized by payload and error-correction level, then rendered separately as a controlled SVG. Appearance controls, logo edits, and presets do not re-encode an unchanged payload. Invalid designs suppress the QR preview and display the reason.

The editor includes six original presets, solid and linear foregrounds, four gradient directions, solid and transparent backgrounds, square/rounded/dot modules, finder frame and center styling, L/M/Q/H correction, and locally normalized logo images. Reset restores appearance while keeping content. Presets keep the content and user logo. There is no download action or persistent storage.

## Evidence status

- **Executed:** the local commands and browser tests listed below ran from the authorized branch with Node 24.22.3 and npm 11.10.1.
- **Verified:** Vitest and Playwright assertions passed; `jsQR` independently recovered exact payload bytes from rendered preview and PNG samples; Axe reported no violations at the tested widths; the browser test observed no external requests and empty local/session storage.
- **Measured:** Vite build output, gzip budget delta, and local Chromium encode/render/appearance timings are recorded below. They are measurements from this environment, not universal performance claims.
- **Reported / still pending:** the Product Owner must review the UI visually before acceptance. No physical iOS/Android reader tests were performed.

## Authorized remediation results

| Finding | Change | Regression evidence |
|---|---|---|
| QR-003-01 — contrast and polarity | The quality gate now requires every sampled solid/gradient foreground value to be darker than the effective background (transparent means white), as well as meeting the 4.5:1 ratio. | Unit and browser regressions reject inverted white-on-dark and mixed-polarity gradients, keep transparent-on-white behavior, reject a below-threshold foreground, and recover to an independently decoded valid gradient. |
| QR-003-02 — logo/function geometry | Renderer and guard use the same logo plate/image geometry quantized to the SVG's three decimal places. Positive-area intersection with any reserved function module is rejected; exact edge contact is allowed. | Unit cases cover partial intersection without center overlap, exact edge contact, and the immediately overlapping cell. Browser regression still rejects a real alignment-pattern collision and recovers after logo removal. |
| QR-003-03 — ECC consistency | Design checks require matrix ECC to equal design ECC; `renderSvg` rejects an inconsistent pair and does not silently re-encode it, with or without a logo. | Unit cases assert mismatched Q/H pairs fail at both quality and renderer boundaries; a consistent H/H pair renders. The real editor's L/M/Q/H outputs remain independently decoded. |
| QR-003-04 — editor density and preview reachability | Four native, keyboard-operable disclosure sections compact the creative panel. Invalid-design alerts remain outside collapsed sections. The preview is sticky on desktop and section navigation remains reachable on tablet/mobile. | Playwright keyboard toggles and preview jumps pass at 360, 768, and 1440 px. Six real content forms were Axe-scanned at all three widths with all four sections open (18 scans; zero violations); no horizontal overflow was found. |
| QR-003-05 — preset readability and logo replacement | Preset descriptions wrap without truncation and use shorter legible copy. An applied logo can be replaced through a candidate/apply/cancel flow; the old logo remains until replacement is applied, and file selection is reset so the same file can be chosen again. | Updated real screenshots show the six presets and 360 px editor. Browser regressions cover replacement, cancellation, same-file reselection, successful application and exact decode, then invalid-file rejection without losing the applied logo. |
| QR-003-06 — bundle reconciliation | Build figures and their deltas below have been reconciled from the same final local production build. | Vite 8.4.0 output measured 448.57 kB JS (144.85 kB gzip) and 44.57 kB CSS (9.71 kB gzip); JS delta from Sprint 002 baseline is +9.67 kB, within the +25 kB budget. This is a measured build result, not an estimate. |

ADR-0005 remains **Proposed**; this remediation records implementation evidence without changing its decision status.

## Architecture and implementation

```mermaid
flowchart LR
  A[ContentPanel: six builders] --> B[useQrStudio: in-memory fields]
  B --> C[Payload validation and serialization]
  C --> D[encodeMatrix(payload, ECC)]
  D --> E[QRMatrix + reserved-function mask]
  E --> F[normalize QRDesign and quality guards]
  F --> G[renderSvg]
  G --> H[PreviewPanel]
  G --> I[renderPng: technical test helper]
  J[CreativePanel and PresetGallery] --> F
  K[Local raster file] --> L[Header checks + Canvas PNG normalization]
  L --> J
```

- `src/QRStudioApp.tsx`: responsive application shell and component orchestration.
- `src/hooks/useQrStudio.ts`: temporary content/design state, payload and matrix memoization, logo candidate/apply/remove/reset behavior.
- `src/components/editor/ContentPanel.tsx`: the existing six content forms and in-memory field switching.
- `src/components/creative/CreativePanel.tsx`: color, background, geometry, correction, logo, warnings, and reset controls.
- `src/components/creative/PresetGallery.tsx`: six thumbnails rendered from one fixed synthetic matrix through the real renderer.
- `src/components/preview/PreviewPanel.tsx`: canonical SVG preview, error/warning state, metadata, and privacy-gated payload inspection.
- `src/qr/design.ts`: typed design, normalization, defaults, and six presets.
- `src/qr/quality.ts`: contrast, transparency, dot-density, ECC, and logo-collision gates.
- `src/qr/logo.ts`: byte/header/MIME/dimension validation and local PNG normalization.
- `src/qr/engine.ts`: `encodeMatrix`, `renderSvg`, compatibility wrapper, and technical PNG rasterization.
- `src/qr/engine.test.ts`, `src/qr/design.test.ts`, `src/qr/logo.test.ts`, `src/QRStudioApp.test.tsx`, `tests/e2e/editor.spec.ts`: unit, UI, E2E, decoder, accessibility, privacy, and measurement coverage.

### Separation proposal

See [ADR-0005 — Separate QR encoding from the controlled SVG renderer](../decisions/ADR-0005-controlled-svg-renderer.md). It is proposed for architect review and does not replace accepted ADR-0004. Implementation follows the already approved DC-016.

## Engine selection and versions

The selected production path is **`qrcode@1.5.4` + the internal controlled SVG renderer**. It is the only encoder in production. The adapter reads the `QRCode.create` matrix, copies `modules.data`, and uses the library's `modules.isReserved(row, column)` mask; it does not infer function cells from dark color. The `QRMatrix` holds version, ECC, mask pattern, bits, and the function mask.

| Candidate | Version / license | Matrix and encoding | Output / styling | Decision |
|---|---|---|---|---|
| `qrcode` (`node-qrcode`) | 1.5.4 · MIT | Public `QRCode.create`, matrix data/size, auto version, L/M/Q/H; UTF-8 bytes, no explicit ECI segment | SVG/data URI and PNG support; current app uses its matrix with the internal SVG renderer; supports protected-function rendering | **Selected as sole encoder.** Lowest change from ADR-0004 and passes the tested Unicode and payload matrix. |
| `qr-code-styling` | 1.9.2 result retained in ADR-0004 · MIT | Does not expose a stable public matrix/function mask for this use; prior Unicode fixture did not round-trip in the cited spike | Built-in gradients, shapes, logo, SVG/PNG; larger isolated spike and less renderer control | **Not used.** See evidence and measured comparison in [ADR-0004](../decisions/ADR-0004-qr-engine.md). |
| Controlled SVG renderer | Internal TypeScript; no added package | Receives an already encoded matrix; does not encode QR | Groups SVG paths; solid and gradient data cells, reserved function cells and finder geometry, fixed quiet zone, optional normalized PNG logo, transparent background; PNG via Canvas helper | **Selected as renderer only.** Proposed architecture record: ADR-0005. |
| `jsqr` | 1.4.0 · Apache-2.0 | Independent decoder, not encoder | Decodes rasterized SVG/PNG samples in Playwright | **Development-only validation dependency already present.** Not shipped as a runtime scanner. |

Related runtime/dev versions were verified from the installed lockfile tree: React 19.3.1, React DOM 19.3.1, TypeScript 5.9.3, Vite 8.4.0, Tailwind CSS 4.3.5, Motion 14.14.0, Vitest 5.1.2, Playwright 1.65.1, `@axe-core/playwright` 4.14.1, and `pngjs` 7.0.0. `npm ci` completed without package or lockfile changes.

### Renderer rules

- SVG is generated only from validated `#RRGGBB` values, fixed numeric geometry, matrix bits, and base64 PNG produced by local Canvas normalization; uploaded SVG and remote image URLs are rejected/not supported.
- The data path can use square, rounded, or dot modules. Finder frame and center support square or rounded controlled geometry. Finder, timing, alignment, separator, format/version, and dark-module function cells are rendered as solid dark modules. A four-module quiet zone is fixed and left clear.
- Gradients use only two colors and 0°, 45°, 90°, or 135°. Function cells remain solid. Color guard samples 17 positions along a gradient and requires a 4.5:1 minimum against the selected/preview background. This is a conservative product gate, not a QR standard or read guarantee.
- Transparent background is shown on white with a visible warning. Technical PNG retains alpha; the transparent PNG was composited on white before independent decoding.

## Payload and validation matrix

Each real form was filled in the browser with synthetic content. Playwright inspected the exact encoded payload, rasterized the rendered preview, and used independent `jsQR@1.4.0` to compare the decoded result. The six baseline fixtures also decoded from technical PNG output at 256, 512, and 1024 pixels. The real app did not issue external requests or write local/session storage during the privacy scenario.

| Content type | Synthetic decoded payload |
|---|---|
| Website URL | `https://qr.example.test/menu?table=7&campaign=autumn` |
| Plain text | `QR Studio check — café, 東京, 🌱` followed by a line break and `Line 2` |
| Email | `mailto:studio%2Bdemo@example.test?subject=Caf%C3%A9%20%26%20tea&body=Hello%2C%20%E6%9D%B1%E4%BA%AC%0D%0ALine%202` |
| Phone | `tel:+14155550123` |
| Wi-Fi | `WIFI:T:WPA;S:Studio\, 東京;P:quiet\;sun\:2048;H:true;;` |
| vCard | `BEGIN:VCARD` / `VERSION:3.0` / `FN:Sample Contact` / `N:Contact;Sample;;;` / `ORG:Maginova Lab` / `TEL;TYPE=CELL:+14155550123` / `EMAIL;TYPE=INTERNET:person@example.test` / `URL:https://qr.example.test/contact` / `END:VCARD`, CRLF terminated |

Additional independent decoder cases:

- All six actual preset selections (Classic, Indigo, Ocean, Forest, Sunset, Monochrome Rounded), SVG preview and renderer PNG at 512 px; the original `https://example.com` content remains unchanged.
- Real editor controls for L/M/Q/H, square/rounded/dot module geometry, rounded finder frame + center, and gradient directions 0°/45°/90°/135°; exact Unicode fixture from preview and renderer PNG.
- Locally normalized PNG logo with explicit H application; exact payload from preview and renderer PNG.
- Canvas-generated PNG/JPEG/WebP logos through the UI, each normalized locally and checked by independent preview + renderer-PNG decode. A file larger than 2 MiB and an SVG MIME file are rejected.
- Transparent output has zero alpha at the quiet-zone corner in the PNG. After white compositing, `jsQR` recovered the exact URL.
- A synthetic 80-character payload encoded at H creates a version-8 matrix whose logo plate overlaps an alignment function pattern. The UI suppresses the preview, explains the collision, and restores generation after logo removal.
- Low-contrast `#EEEEEE` against white suppresses the preview and reports 1.16:1. A too-dense dot configuration is rejected by unit coverage. High correction is required before logo application.

**Interpretation limit:** successful `jsQR` decoding verifies only these generated fixtures and the `jsQR` implementation. It does not establish universal compatibility with phone readers, all print sizes/materials, camera focus, or lighting.

## Personalization, privacy, and security

- Foreground/background inputs accept normalized six-digit hex; any invalid value blocks the ready preview. Gradients are limited to approved angles, and functional modules stay dark and ungraduated.
- Logo inputs are local PNG/JPEG/WebP only, maximum 2 MiB and 2048×2048 decoded pixels. File MIME and signature/header are checked before `createImageBitmap`; browser-decoded dimensions are rechecked (including EXIF-rotated JPEG orientation). Canvas produces a metadata-free PNG no larger than 256 px per side. The normalized PNG is held in memory and embedded in SVG as a data URI; no object URL, upload, or network request is used.
- A logo begins at 12% of matrix width; the UI size range is 8–14% visible width, plus up to four percentage points of white backing (18% maximum total). The guard rejects contact with any reserved function cell, including central alignment patterns. Logo requires explicit apply and ECC H. H is not described as a scan guarantee.
- Wi-Fi password remains masked by default and resets visibility on type/security changes. Sensitive payload inspection requires explicit reveal and resets when content changes. Reset appearance retains the payload and removes logo/design state.
- No backend, account, analytics, telemetry, persistence, or download control is present. The E2E privacy test observed zero external requests and empty local/session storage.
- `npm audit --offline --audit-level=high` reported **0 vulnerabilities** after `npm ci` also reported zero.

## Third-party component provenance

No UI catalog package was installed for Sprint 003; existing adapted source components remain visible and in use. License texts and attribution are retained in [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md) and [`third-party-licenses/`](../../third-party-licenses/).

| Library | Component | Source URL | Local path | Visible location and adaptation | License | Performance impact |
|---|---|---|---|---|---|---|
| shadcn/ui | Input | [New York v4 Input registry](https://ui.shadcn.com/r/styles/new-york-v4/input.json) | `src/components/ui/Input.tsx` | Six content forms; existing component uses QR Studio spacing, focus, border, and error tokens. | MIT | No catalog runtime package or new dependency; local wrapper. |
| Amicro | Fade Up | [Official Amicro GitHub source](https://github.com/Subhan-code/Amicro--Micro-transitions-/blob/main/registry/ui/entrance/fade-up.tsx) | `src/components/amicro/FadeUp.tsx` | Content, preview, and creative zones; adapted to `motion/react` with reduced-motion handling. | MIT | Uses the already installed Motion runtime; entrance runs once, not per QR module. |
| React Bits | Glare Hover | [React Bits component](https://reactbits.dev/c/animations) · [registry source](https://reactbits.dev/r/GlareHover-TS-CSS.json) | `src/components/react-bits/GlareHover.tsx`, `src/components/react-bits/GlareHover.css` | Subtle pointer/focus sheen on the QR preview card; source reduced-motion guard retained. | MIT + Commons Clause; existing notice and restriction recorded in `THIRD_PARTY_NOTICES.md`. | No additional animation runtime; pointer effect is limited to one card. |

## Quality, bundle, and performance results

All commands ran with the lockfile's exact dependency versions under Node 24.22.3 and npm 11.10.1:

| Command | Result |
|---|---|
| `npm ci` | Passed; 253 packages added from lockfile; no package or lockfile diff; audit reported 0 vulnerabilities. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed (`tsc -b --pretty`). |
| `npm test` | Passed: 6 files, 89 tests. |
| `npm run build` | Passed: Vite 8.4.0 transformed 2,650 modules. |
| `npm run test:e2e` | Passed: 19 Playwright tests, including the six-form viewport/accessibility run, polarity and ECC regressions, logo collision and replacement, and exact independent decoding. |
| `npm audit --offline --audit-level=high` | Passed: 0 vulnerabilities. |
| `git diff --check origin/main` | Passed before commit; also verified on the final branch diff before publication. |

Build sizes from the final `vite build` output:

| Artifact | Minified size | Gzip |
|---|---:|---:|
| JS | 448.57 kB | 144.85 kB |
| CSS | 44.57 kB | 9.71 kB |
| HTML | 0.57 kB | 0.34 kB |

Sprint 002 baseline is 135.18 kB gzip JavaScript. The reconciled Sprint 003 build measures **+9.67 kB gzip JavaScript delta**, below the approved +25 kB budget (maximum 160.18 kB; 15.33 kB remaining). Compared with the prior Sprint 003 report's 144.32 kB gzip JS, the final build is +0.53 kB; CSS was also updated from the final build output. No dependency was added and the lockfile is unchanged.

Local browser timings were recorded with a Playwright performance harness in Chromium 159.0.8154.6 on this workstation. Payloads are synthetic; 31 samples were used for the median values:

| Operation | Fixture | Result |
|---|---|---:|
| `encodeMatrix` median | 69 UTF-8 bytes, 41×41 modules (version 6), ECC Q | 0.5 ms |
| `renderSvg` median | Same matrix; repeated solid/rounded/dot/gradient appearance variants | 0.2 ms |
| Dense `encodeMatrix` sample | 798 UTF-8 bytes, version 27, ECC Q | 4.7 ms |
| Actual editor preset update | 5 UI preset selections, median to next animation frame | 86.7 ms |

These are local browser measurements, not cross-device service-level objectives. No physical low-end phone test was performed.

### Accessibility and responsive checks

- Responsive browser runs at viewport widths 360, 768, and 1440 pixels for all six form types; no horizontal overflow.
- Axe ran at all three widths for all six form types: 18 scans with zero violations.
- Keyboard tests selected every content type and reached each form's first control by Tab. Interactive labels and buttons were checked.
- `prefers-reduced-motion: reduce` retained a visible, usable editor and prevented the React Bits sheen from moving.
- Screenshots below are actual Playwright captures from the running local Vite app. All QR fixtures and logo imagery were synthetic. They are evidence for review, not marketing artwork.

## Visual evidence

| Evidence | Capture |
|---|---|
| Full desktop editor (1440 px) | ![Desktop editor screenshot](sprint-003-editor-desktop.png) |
| Tablet editor (768 px) | ![Tablet editor screenshot](sprint-003-editor-tablet.png) |
| Mobile editor (360 px) | ![Mobile editor screenshot](sprint-003-editor-mobile.png) |
| Mobile preview reached from section navigation (360 px) | ![Mobile preview reachability screenshot](sprint-003-preview-reachability.png) |
| Gallery of six real preset miniatures | ![Preset gallery screenshot](sprint-003-presets-gallery.png) |
| Applied Ocean gradient example | ![Gradient example screenshot](sprint-003-gradient.png) |
| Locally normalized synthetic logo, ECC H | ![Allowed logo example screenshot](sprint-003-logo.png) |
| Rejected low-contrast state with no QR shown | ![Warning state screenshot](sprint-003-warning.png) |

## Acceptance matrix

| Criterion | Result | Evidence / limit |
|---|---|---|
| CA-003-01 | Verified | Six Sprint 002 payload forms and privacy regressions pass; `QRStudioApp` is decomposed into content, preview, creative, preset, and hook responsibilities. |
| CA-003-02 | Verified | Typed normalized `QRDesign`; matrix memoized by payload/ECC; unit regression confirms visual changes do not call `encodeMatrix`; reset preserves payload. |
| CA-003-03 | Verified | Solid/gradient, approved angles, solid/transparent background, 17-point gradient contrast guard, and invalid preview suppression tested. Threshold is product policy, not scan guarantee. |
| CA-003-04 | Verified | Square/rounded/dot modules and square/rounded finder frame/center render; reserved functional modules remain solid; preview + PNG decode checks pass. |
| CA-003-05 | Verified | L/M/Q/H controls reach actual encoder; Q default, capacity errors recover; logo apply explicitly selects H. |
| CA-003-06 | Verified | PNG/JPEG/WebP via picker and browser drag/drop; signatures, dimensions, size, MIME, local normalization and removal tested; SVG and oversized inputs rejected; version-8 alignment collision rejects preview and recovers on removal. |
| CA-003-07 | Verified | Six named presets use real renderer thumbnails and fixed synthetic data; all six decode and do not alter content/logo. Reset restores appearance. |
| CA-003-08 | Verified with stated limits | Exact `jsQR` decode for six actual forms, SVG/PNG 256/512/1024; six presets; ECC, module/finder styles, gradient directions, allowed logo and transparent PNG. Physical readers and ECI remain unverified. |
| CA-003-09 | Verified | Preview uses canonical SVG; technical PNG derives from that SVG, including alpha; no download button or alternate UI artifact. |
| CA-003-10 | Implemented; PO visual acceptance pending | Premium responsive editor; 360/768/1440, Axe, keyboard, reduced-motion, screenshots passed. Owner review is mandatory before acceptance. |
| CA-003-11 | Verified | No requests/storage observed in browser test; local logo handling; reconciled +9.67 kB gzip JavaScript delta below +25 kB; timings are workstation-specific. |
| CA-003-12 | Verified locally; publication recorded in PR | Lockfile install, lint, typecheck, unit, build, E2E, offline audit, evidence, ADR proposal, and diff checks. No remote CI run. |

## Limitations and remaining risks

1. **Unicode / ECI:** `qrcode` encodes UTF-8 bytes but does not emit an explicit ECI segment. `jsQR` recovered exact Unicode fixtures; physical readers can infer charsets differently. Confirm reader behavior and any ECI strategy before release.
2. **Scanability:** passing a specific independent software decoder does not guarantee all phones, print materials, sizes, lighting, contrast displays, or payload readers. No scan guarantee is shown in the UI.
3. **Logo geometry:** H correction and function-pattern collision checks lower risk but do not prove recovery capacity for every code. Conservative bounds remain product policy.
4. **Responsive hardware coverage:** viewport emulation and desktop Chromium were used; no physical iOS/Android devices were tested. S005 remains the planned device/reader interoperability gate.
5. **ADR-0005:** the renderer split is implemented per approved DC-016, while ADR-0005 awaits independent architecture review.
6. **Visual acceptance:** Product Owner review of the running design/captures remains mandatory. Do not mark Sprint 003 accepted solely from this automated report.

## Publication and controls

The implementation and evidence are published on [`sprint/003-creative-editor`](https://github.com/SalvadorAndrade/qr-studio/tree/sprint/003-creative-editor). Review through [PR #3 — Sprint 003 — Creative Editor](https://github.com/SalvadorAndrade/qr-studio/pull/3), targeting `main`. The PR description carries the verified remote head after the last publication update. The [project checkpoint](../operations/checkpoint.md) is the handoff pointer. No merge, remote CI, Render deployment, or Sprint 004 work is part of this delivery.
