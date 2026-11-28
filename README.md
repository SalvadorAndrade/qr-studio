# QR Studio

A client-first QR code design studio by Maginova Lab. Create, customize, preview, and export static QR codes in the browser without accounts or a QR-generation backend.

> Project status: documentation and product definition. No application code has been implemented yet.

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

The repository is being initialized. The first implementation sprint must be explicitly approved after the product owner reviews the MVP scope, architecture decisions, and acceptance criteria.

## Brand

QR Studio is a product of **Maginova Lab**.
