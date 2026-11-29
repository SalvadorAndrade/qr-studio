# Checkpoint — Sprint 003 remediation

- Repository: `SalvadorAndrade/qr-studio`.
- Authorized branch: `sprint/003-creative-editor`; update PR #3 to `main`.
- Authorized reference before work: `5a2c37e74855816abee3191ad0762267872333f1`.
- Verified `main` base: `3572570782b0b84a6b8666ee78ea4f7219422783`.
- Implementation commit: `f585e99` (`fix: remediate QR editor contrast and logo geometry`).
- Status: QR-003-01 through QR-003-06 implemented, verified locally, and published on the authorized branch; Sprint 003 remains open. Product Owner visual review is still mandatory before acceptance.
- Scope: authorized remediations only. No dependency or lockfile changes, merge, remote CI, deployment, or Sprint 004 work.

## Evidence

- **Executed locally:** Node 24.22.3 / npm 11.10.1; `npm ci`, lint, typecheck, unit tests, production build, Playwright E2E, offline npm audit, and `git diff --check`.
- **Verified locally:** 6 Vitest files / 89 tests; 19 Playwright E2E tests; 18 Axe runs (six forms × 360/768/1440 px), zero reported violations; independent `jsQR` decoding regressions for valid and rejected designs; no remote browser requests or local/session storage in the privacy scenario.
- **Visually inspected:** regenerated running-app captures at 1440, 768, and 360 px, including mobile preview reachability, preset gallery, gradient, applied replacement logo, and warning state. Screenshots use synthetic content.
- **Measured:** JS 448.57 kB (144.85 kB gzip), CSS 44.57 kB (9.71 kB gzip), HTML 0.57 kB (0.34 kB gzip); JS gzip is +9.67 kB against the Sprint 002 135.18 kB baseline and within the approved +25 kB budget. Local Chromium performance figures and methodology are in [Sprint 003 results](../evidence/sprint-003-results.md).
- **Pending / not claimed:** PO visual acceptance, physical iOS/Android reader checks, and ECI interoperability. No remote CI was run.

## Remediation status

- QR-003-01: reject light-on-dark polarity and under-contrast foreground samples, including mixed gradients; transparent background evaluates against white.
- QR-003-02: compare the complete rendered logo plate against each functional module using shared SVG-quantized geometry; only positive-area overlap is blocked.
- QR-003-03: require matrix and design ECC levels to match; the renderer fails closed without implicitly re-encoding.
- QR-003-04: use accessible native disclosures, keep warnings visible, and maintain preview reachability across desktop, tablet, and mobile layouts.
- QR-003-05: keep preset text readable and make replacement logo selection transactional, cancelable, and recoverable on rejected input.
- QR-003-06: reconcile final build outputs, baseline delta, and budget in the evidence report.

See [architectural review](../evidence/sprint-003-review.md), [sprint results](../evidence/sprint-003-results.md), and [ADR-0005](../decisions/ADR-0005-controlled-svg-renderer.md). ADR-0005 remains **Proposed**; ADR-0004 remains the approved encoder decision.

## Handoff

Implementer -> architect / Product Owner: review the published code and evidence through PR #3. The final remote head is recorded in that PR and was verified after publication. The next gates are independent architecture review and the Product Owner's visual review; do not mark Sprint 003 accepted before the latter. No merge, deployment, remote CI, or Sprint 004.
