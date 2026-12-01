# QR Studio — portfolio case study

## At a glance

QR Studio is a client-side studio for creating, styling, previewing, verifying, and exporting static QR codes. The portfolio goal is to show product thinking, React and TypeScript architecture, visual design, and quality engineering in one coherent project.

**Author:** Salvador Martínez Andrade · **Brand:** Maginova Lab · **Demo:** pending separate deployment authorization.

## The problem

Creating a QR code is easy; getting from a content type to a polished file while keeping the encoded content correct is less cohesive. QR Studio combines six typed payload builders, a live visual editor, and an independent local check of the final export. The application runs in the browser and does not require an account or QR-generation service.

## Architecture and decisions

The code separates form state, payload construction/validation, QR encoding, visual rendering, and export preparation. The `qrcode` package is the single encoder; the application controls SVG rendering and its four-module quiet zone. An on-demand worker rasterizes and checks the final SVG or PNG with `jsqr`, comparing the decoded result with the original payload before allowing the download.

- **ADR-0001:** static, client-first product.
- **ADR-0002:** typed boundaries between content, engine, renderer, and export.
- **ADR-0003:** React, TypeScript, Vite, and supporting toolchain.
- **ADR-0004:** `qrcode@1.5.4` behind an internal adapter.
- **ADR-0005:** controlled SVG renderer.
- **ADR-0006:** fail-closed runtime verification of the final export.

The QR encoding algorithm is delegated to the library. Visual options are checked for deterministic constraints; design warnings do not promise scanability on all materials or readers.

## Trade-offs

- A controlled SVG renderer gives the product direct control of quiet zone, finder geometry, and design mapping, at the cost of owning renderer and cross-browser regression coverage.
- An independent decoder checks the exported artifact rather than only trusting the preview. High-resolution verification costs time and memory; failures block downloads.
- A browser-only architecture avoids sending QR payloads or user images to an application server, but does not solve reader-specific interpretation or physical-device validation.
- `qrcode@1.5.4` does not emit explicit ECI. Software round-trip tests do not establish how every physical scanner interprets Unicode.

## Engineering evidence

The latest recorded QA evidence is run `qa-20261130t154122090z-059cc926d2b34108a7b65d78911a88d5` on commit `813610c87f53dc0219ada813de503c7260e5f7d0` (2026-11-30):

- 129 unit tests and 18 negative QA-harness tests passed.
- Production E2E recorded 97 passed, 2 authorized skips, and 0 failed across Chromium, Firefox, and WebKit.
- The online dependency audit reported 0 vulnerabilities across 295 packages at that time.
- Vite reported 150.75 kB gzip for the initial JavaScript (154.85 kB budget); the deferred worker and decoder were 48,574 B gzip level 9 (75,000 B objective).
- The complete Docker contract exited 1. WebKit stress failed the 1,600-byte/version-40 fixture at 2048 px (`2048:Error`) and reached its 180-second timeout. The root cause was not isolated.

The Product Owner excluded that extreme stress scenario from showcase acceptance. This does not turn its recorded status into PASS. The physical iOS/Android, camera-reader, ECI, total device memory, and manual screen-reader gates were not run and remain blocked. This work is a portfolio showcase, not a production certification.

See the [versioned run report](../evidence/sprint-005-feature-freeze-results-2026-11-30.md), [gate matrix](../evidence/sprint-005-release-gates.md), and [portfolio acceptance](../evidence/sprint-005-portfolio-acceptance.md).

## Contribution and method

Salvador Martínez Andrade led the product direction, architecture, interface design, React/TypeScript implementation, and quality strategy under Maginova Lab, using an AI-assisted development workflow. Work was organized into documented sprints and Architecture Decision Records. Browser tests use synthetic data and an independent decoder; release evidence keeps execution results, physical-test gaps, and failure states distinct.

## Interview discussion

1. Why keep one QR encoder and build a controlled SVG renderer around its matrix API?
2. How does checking the final downloaded artifact differ from checking a preview?
3. What does fail-closed behavior protect, and what trade-offs does it create for performance?
4. Why do an independent JavaScript decoder and a successful browser E2E suite still not prove that every camera reads Unicode QR payloads correctly?

The public demo remains pending separate deployment authorization. No runtime feature was added for this showcase closeout.
