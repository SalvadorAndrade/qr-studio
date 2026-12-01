# Checkpoint — Sprint 006 Portfolio Showcase

- **Status:** Portfolio presentation accepted by PO for squash merge; [PR #7](https://github.com/SalvadorAndrade/qr-studio/pull/7).
- **Repository:** `SalvadorAndrade/qr-studio`.
- **Authorized branch:** `sprint/006-portfolio-showcase`.
- **Base:** `main` at `7d29a24a5758a710262160510eb36cbab8cfa462`.
- **Scope:** README.md / README.es.md, `docs/portfolio/`, Sprint 006 evidence, checkpoint, and roadmap only. No product runtime, dependencies, lockfile, tests, QA harness, or workflows changed.
- **Evidence:** [Sprint 006 results](../evidence/sprint-006-results.md), [English README](../../README.md), [Spanish README](../../README.es.md).
- **Verification performed:** Existing local production build and normal browser smoke flow passed before README-only edits. Local Markdown/image references resolve and `git diff --check` passed. No new automated tests, Docker run, physical-device validation, deployment, remote CI, merge, or GitHub metadata update was performed.
- **Known limitations preserved:** Historical Docker run exited 1 on the dense WebKit 2048 px stress fixture; its root cause was not isolated. The six physical/manual gates remain BLOCKED and are excluded only from portfolio acceptance, not recast as passing. Public demo remains pending separate deployment authorization.
- **PR:** [Sprint 006 — Portfolio Showcase](https://github.com/SalvadorAndrade/qr-studio/pull/7), open against `main`. The remote branch head is verified during final delivery.
- **Next action:** Authorized squash merge of PR #7; public demo and deployment remain pending separate authorization. Editorial review inspected six PNGs, two SVG sources and GIF binary signature; no new tests. Historical QA evidence unchanged.
