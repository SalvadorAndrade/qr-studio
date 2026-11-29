# ADR-0005 — Separate QR encoding from the controlled SVG renderer

**Status:** Proposed for architecture review; implementation follows approved DC-016 in Sprint 003.
**Date:** 2026-11-28.

## Context

Sprint 002 used `createQrArtifact(payload, ECC)` to encode and draw a square SVG in one operation. Creative editing needs color, geometry, quiet-zone, background, and logo changes without re-encoding the same payload. It also needs explicit protection for QR function modules and a single canonical visual artifact shared by the preview and technical PNG rasterizer.

## Proposal

Keep `qrcode@1.5.4` as the sole production encoder. `encodeMatrix(payload, ECC)` copies its QR data and its public `modules.isReserved(row, column)` mask into an immutable-facing `QRMatrix`. `renderSvg(matrix, QRDesign)` normalizes and validates the typed design, applies conservative quality guards, and emits a restricted SVG assembled only from validated hex colors, fixed geometry, QR matrix bits, and a browser-normalized PNG logo data URI. `renderPng(svg, size)` remains a browser-only technical helper and rasterizes the same canonical SVG. The app memoizes the matrix by payload and ECC; appearance updates only call the renderer.

The legacy-compatible `createQrArtifact` wrapper remains available for existing tests and callers. It delegates to the two-stage adapter and does not add another encoder.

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

## References

- [qrcode README and API](https://github.com/soldair/node-qrcode/blob/master/README.md)
- [qrcode v1.5.4 bit-matrix implementation](https://github.com/soldair/node-qrcode/blob/v1.5.4/lib/core/bit-matrix.js)
- [TypeScript BitMatrix definition](https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/types/qrcode/index.d.ts)
- [ADR-0004 — approved QR engine](ADR-0004-qr-engine.md)
- [Sprint 003 — approved DC-014–DC-021](../planning/sprints/sprint-003-creative-editor.md)

## Review required

The implementation is available for review with local decode, performance, and security evidence in [`docs/evidence/sprint-003-results.md`](../evidence/sprint-003-results.md). This ADR remains proposed until the architect records acceptance or a revision.
