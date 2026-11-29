# Checkpoint — Sprint 003 Creative Editor

- **Repository:** `SalvadorAndrade/qr-studio` (`origin` points to the authorized repository).
- **Branch:** `sprint/003-creative-editor`.
- **Authorized base:** `main` at `3572570782b0b84a6b8666ee78ea4f7219422783`.
- **Pull request:** [#3 — Sprint 003 — Creative Editor](https://github.com/SalvadorAndrade/qr-studio/pull/3), open toward `main`.
- **Current work:** T1–T7 implemented, locally validated, and published on the authorized branch. Owner review and architecture review remain pending.
- **Acceptance:** Product Owner visual review is mandatory and still pending. Do not treat automated tests or screenshots as final visual acceptance.
- **Controls:** no merge, remote CI, Render deployment, or Sprint 004.

## Publication

- The authorized branch is published and tracked from `origin/sprint/003-creative-editor`; the open PR is the current review entry point.
- The PR description contains the final remote branch HEAD and validation summary. Its head is verified after publishing this checkpoint update.
- The Product Owner must review the running editor and evidence captures before acceptance.

## Verified state

- Node 24.22.3 / npm 11.10.1; `npm ci` succeeded with the lockfile and no package manifest or lockfile changes.
- lint, TypeScript, 85 Vitest tests, Vite build, and 16 Playwright E2E tests passed, including local logo drag-and-drop.
- Independent `jsQR` decoded exact payloads for six real forms, six presets, representative ECC/geometries/gradients, normalized logos, and transparent output composited on white.
- Axe had zero violations across the six forms at 360, 768, and 1440 px (18 scans). Keyboard, reduced motion, no external requests, and empty local/session storage were verified.
- `npm audit --offline --audit-level=high`: 0 vulnerabilities.
- Vite output: JS 447.27 kB / 144.32 kB gzip, CSS 37.68 kB / 8.62 kB gzip, HTML 0.57 kB / 0.35 kB gzip. JS gzip delta vs S002's 135.18 kB is +9.14 kB, within the +25 kB budget.
- Playwright Chromium performance sample: 69-byte URL fixture matrix 41×41; encode median 0.4 ms, renderer median 0.1 ms; 798-byte synthetic payload encode 5.3 ms; five preset update median 93.7 ms. Workstation-specific, not a universal target.
- No production dependency was added; `qrcode@1.5.4` remains the only encoder and `jsqr@1.4.0` remains test-only.

## Evidence and decisions

- [Sprint 003 results and CA-003-01–CA-003-12 matrix](../evidence/sprint-003-results.md)
- [Proposed ADR-0005: controlled SVG renderer](../decisions/ADR-0005-controlled-svg-renderer.md)
- Screenshots: `docs/evidence/sprint-003-editor-{desktop,tablet,mobile}.png`, `sprint-003-presets-gallery.png`, `sprint-003-gradient.png`, `sprint-003-logo.png`, `sprint-003-warning.png`.
- ADR-0004 and approved DC-014–DC-021 remain the source of truth. DC-016 is implemented through `encodeMatrix` + `renderSvg`; ADR-0005 is still proposed for architect review.

## Inherited context and limits

- Sprints 000–002 are closed. S002's six payload builders and privacy behavior remain covered.
- No backend, accounts, analytics, persistence, dynamic QR, or UI downloads.
- `qrcode` does not emit explicit ECI; software decoder tests do not replace physical reader testing. No universal scanability guarantee is made. Physical iOS/Android checks remain a later gate.
- User-selected images remain in browser memory only; PNG/JPEG/WebP are normalized to PNG, SVG is rejected, and function-pattern collision suppresses the preview.
- Existing component provenance and license texts remain in `THIRD_PARTY_NOTICES.md` and `third-party-licenses/`.

## Handoff

Architect: recover the current branch and [Sprint 003 results](../evidence/sprint-003-results.md) directly from GitHub after publication. Review the proposed renderer ADR, actual UI captures, QR decode evidence, and risks. Product Owner visual review is required before acceptance. Do not merge, run remote CI, deploy, or start Sprint 004 under this authorization.
