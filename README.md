# QR Studio

A client-first QR code design studio by Maginova Lab. Create, customize, preview, and export static QR codes in the browser without accounts or a QR-generation backend.

> Project status: Sprint 001 is merged. Sprint 002 adds the six MVP content builders on `sprint/002-content-engine`; review evidence is tracked in [the Sprint 002 report](docs/evidence/sprint-002-results.md).

See [README.es.md](README.es.md) for the Spanish project overview and [AGENTS.md](AGENTS.md) for the engineering rules that apply to coding agents.

## Product direction

- Static QR codes generated locally in the browser.
- No account, backend, database, tracking, or server-side storage in the MVP.
- Typed payload builders separated from the QR engine, visual renderer, and exporters.
- SVG as the canonical output; PNG export with explicit dimensions.
- Design controls must preserve contrast and scan reliability; visual styling never overrides correctness.
- QRcdr 5.3.0 is a functional reference only. Its PHP/jQuery implementation is not a migration base.

## Documentation

- Product: `docs/product/`
- Architecture and decisions: `docs/architecture/`, `docs/decisions/`
- Design and UX: `docs/design/`
- Legacy research: `docs/research/`
- Security and testing: `docs/security/`, `docs/testing/`
- Planning: `docs/planning/`

## Development status

The browser-only editor supports URL, plain text, email, phone, Wi-Fi, and vCard payloads. Payload builders are separated from form state and the approved QR engine. SVG preview and technical PNG rasterization are checked locally; there are no download controls, advanced design controls, persistence, or backend in this sprint.

## Local development

Use Node.js 24.22.3 and npm 11.x:

~~~sh
npm ci
npm run dev
~~~

Quality commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. See the [Sprint 002 evidence report](docs/evidence/sprint-002-results.md) for payload rules, verification results, and interoperability limitations.

## Brand

QR Studio is a product of **Maginova Lab**.
