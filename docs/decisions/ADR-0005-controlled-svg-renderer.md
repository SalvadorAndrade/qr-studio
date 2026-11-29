# ADR-0005 — Separate QR encoding from the controlled SVG renderer

**Status:** Accepted by Product Owner on 2026-11-28 following favorable static architecture review and personal visual review; implementation follows approved DC-016.
**Date:** 2026-11-28.

## Context

Sprint 002 used `createQrArtifact(payload, ECC)` to encode and draw a square SVG in one operation. Creative editing needs color, geometry, quiet-zone, background, and logo changes without re-encoding the same payload. It also needs explicit protection for QR function modules and a single canonical visual artifact shared by the preview and technical PNG rasterizer.

## Accepted decision

Keep `qrcode@1.5.4` as the sole production encoder. `encodeMatrix(payload, ECC)` copies its QR data and its public `modules.isReserved(row, column)` mask into an immutable-facing `QRMatrix`. `renderSvg(matrix, QRDesign)` normalizes and validates the typed design, applies conservative quality guards, and emits a restricted SVG assembled only from validated hex colors, fixed geometry, QR matrix bits, and a browser-normalized PNG logo data URI. `renderPng(svg, size)` remains a browser-only technical helper and rasterizes the same canonical SVG. The app memoizes the matrix by payload and ECC; appearance updates only call the renderer.

The legacy-compatible `createQrArtifact` wrapper remains available for existing tests and callers. It delegates to the two-stage adapter and does not add another encoder.

### Sprint 003 remediation invariants

- Quality validation compares every solid/gradient foreground sample against the effective background. QR modules must remain strictly darker as well as meet the 4.5:1 contrast policy; the ratio helper itself stays symmetric.
- The `QRMatrix` error-correction level must exactly match `QRDesign.errorCorrection` at validation and render boundaries. A mismatch fails closed and never triggers an implicit re-encode.
- The logo backing geometry is computed once by the shared logo-geometry helper, quantized to the same three decimal places emitted in SVG, and used by both rendering and collision checks. Any positive-area intersection with a reserved unit module rejects the design; exact edge contact is allowed with a `1e-9` module-unit numerical tolerance.
- Visual controls use native accessible disclosures. The preview stays sticky on wide desktop and remains directly reachable through the sticky section navigation on tablet and mobile. Logo replacement is a candidate/apply transaction; canceling or rejecting a candidate retains the applied image.

## Alternatives considered

1. **Use `qr-code-styling` as encoder and renderer:** not proposed. ADR-0004 records that it does not expose a stable public matrix for protected function-module styling and its Unicode fixture did not round-trip in the prior spike.
2. **Use `qrcode` for the full SVG:** it preserves the external encoder but does not give the controlled geometry, function-mask policy, and preview/raster consistency required by DC-016.
3. **Implement the QR algorithm:** rejected. It would duplicate a mature encoder and increase correctness and security risk.

## Consequences and limits

- Only `qrcode` encodes. `jsQR@1.4.0` is development-only and independently checks generated samples; it is not a runtime scanner or a universal readability guarantee.
- The renderer can suppress invalid or low-contrast designs and can keep function modules square/dark. A passing automated decode is evidence for that specific fixture and renderer, not a guarantee across phone cameras, print processes, surfaces, sizes, or readers.
- Current UTF-8 byte encoding does not set an explicit ECI segment. `jsQR` returns exact Unicode fixtures; physical-reader behavior remains a release limitation.
- `qrcode` matrix and `isReserved` behavior must be checked on any future library upgrade. If the function mask is unavailable, creative output must fail closed; do not infer function modules from their visible color.
- Logo safety is bounded by file/header checks, normalized raster dimensions, ECC H, collision checks, and independent tests. It does not establish universal scan reliability.
- The stricter dark-on-light rule and conservative area-intersection check can reject reverse-polarity or near-edge logo designs that might decode in particular readers; this follows the approved design contract and avoids rendering unsupported combinations as ready.

## References

- [qrcode README and API](https://github.com/soldair/node-qrcode/blob/master/README.md)
- [qrcode v1.5.4 bit-matrix implementation](https://github.com/soldair/node-qrcode/blob/v1.5.4/lib/core/bit-matrix.js)
- [TypeScript BitMatrix definition](https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/types/qrcode/index.d.ts)
- [ADR-0004 — approved QR engine](ADR-0004-qr-engine.md)
- [Sprint 003 — approved DC-014–DC-021](../planning/sprints/sprint-003-creative-editor.md)

## Acceptance

The implementation and QR-003-01–06 remediation evidence are available in [`docs/evidence/sprint-003-results.md`](../evidence/sprint-003-results.md). The Product Owner accepted ADR-0005 and its documented limitations on 2026-11-28. PR #3 was merged after the static architecture review and owner visual approval. S005 interoperability gates remain; this decision does not authorize a runtime decoder until the S004 proposal is approved.
