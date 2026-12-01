# Sprint 005 — Docker QA

This guide describes the local, offline-after-build Quality Engineering environment for QR Studio. It does not configure production infrastructure or replace physical iPhone/Android gates.

## Architecture and isolation

- `Dockerfile` builds the real Vite production distribution and serves it with the small Node static server in `scripts/qa/serve-dist.mjs`.
- `Dockerfile.qa` installs the existing lockfile with `npm ci`, installs the Playwright browsers and system libraries, then runs `scripts/qa/run.mjs`. It does not start a second application server.
- `compose.yaml` attaches `app` and `qa` to an internal-only bridge network. The QA runner accesses the static app at `http://qr-studio.test:4173`; the alias avoids browser HSTS behavior associated with the `.app` suffix.
- No host ports are published. Containers run as the invoking UID/GID, read-only, with dropped capabilities, `no-new-privileges`, resource limits and temporary filesystems. Neither container is privileged and neither receives the Docker socket.
- The QA container writes to a host artifact directory. Use a location Docker Desktop can share; a repository beneath `/Applications` may not be a valid bind mount. No application payload or uploaded image is sent to a service.
- Compose's internal network has no external route. The host-side npm audit is an explicit, separate online request to the public npm registry; its JSON result is mounted as evidence. An isolated Docker configuration can be used if the local Docker credential helper is unavailable; do not copy credentials into the project or container.

## Versions and reproducibility

The images use the official multi-architecture Node 24.22.3 Bookworm slim manifest pinned by digest:

`node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530`

The verified arm64 child manifest was `sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824`. `package-lock.json` fixes npm package versions, including `@playwright/test` 1.65.1. Playwright downloads the matching Chromium, Firefox and WebKit binaries from that pinned package. Linux browser system libraries are installed by `npx playwright install-deps chromium firefox webkit` from Debian Bookworm repositories during image build. The Node base and browser package are fixed; Debian repository package versions are not snapshot-pinned, which is a remaining source of image rebuild variation. Record image IDs/digests and actual browser versions from each run.

No npm package was added or updated for the QA harness. The build and QA images are local. A clean checkout needs Docker Engine/Desktop, the Compose v2 plugin, network access to pull the official Node image and install Playwright/browser dependencies during the first image build, and enough disk/CPU/RAM for browser images and the configured limits. No paid service or CI minutes are required.

## Run locally

Use a clean checkout of the authorized branch and a supported local Node version (24.22.3 for the recorded run). First run the online audit on the host if authorized and network access is available:

```sh
npm ci
node scripts/qa/dependency-audit.mjs
```

The audit records registry results and declared license metadata in ignored `.qa-artifacts/audit/latest.json`. It does not modify the lockfile or apply updates. The license inventory is metadata triage, not legal advice.

Set `QA_ARTIFACTS_HOST_DIR` to a Docker-shared absolute directory if the repository path is not shareable. For manual Compose commands, copy the actual audit result into that mount so the isolated runner can read it:

```sh
mkdir -p "$QA_ARTIFACTS_HOST_DIR/audit"
cp .qa-artifacts/audit/latest.json "$QA_ARTIFACTS_HOST_DIR/audit/latest.json"
```

Then run:

```sh
docker compose up -d --build app
docker compose run --rm qa
docker compose down
```

The QA service rebuilds its image (`pull_policy: build`) and uses the already-running production app. It runs lockfile installation at image build, lint, typecheck, unit tests, a production build, all E2E tests on Chromium/Firefox/WebKit, and serial stress tests for each engine. Stress defaults are ten 4096 px exports, five effective cancel/retries, five in-flight changes, and checks at 512/1024/2048 px plus a dense fixture. Settings can be adjusted only for authorized repeat runs with the `QA_*` variables defined in `compose.yaml`; record any overrides.

For a single command that records Docker preflight, builds, executes, captures image IDs, tears down and refreshes the offline report even after partial failure, use:

```sh
node scripts/qa/docker-execution.mjs
```

This orchestrator follows the same Compose services. It does not create or publish a remote workflow. To regenerate the report from a real runner JSON after a partial run:

```sh
node scripts/qa/report.mjs .qa-artifacts/docker-run-<run-id>/run.json
```

The command emits `reports/index.html`, `reports/report.json` and `reports/summary.md`. The report is offline and derives status from run artifacts; it does not synthesize successful results. Open `index.html` locally. All generated logs, downloaded artifacts, Playwright reports, screenshots and traces remain in ignored `.qa-artifacts/`; do not commit large traces, recordings, browser binaries or payloads. Retain selected synthetic screenshots only when required as versioned evidence.

## Audit freshness and cold browser-image builds

The runner binds audit JSON to the Run ID, lockfile SHA-256, registry result and a 30-minute freshness window. The recorded hardening run queried npm successfully and observed zero findings across 295 dependencies, but the cold Playwright image build took 47 minutes 24 seconds; the complete orchestration took 66 minutes 37 seconds. The runner therefore marked the online audit BLOCKED and exited nonzero. This is the expected fail-closed outcome; do not edit the saved audit JSON or report to change the result.

When a pinned browser image must be downloaded, allow the authorized cold build to finish, then use a new run with a fresh audit and isolated Run ID. If the audit expires before runner validation again, retain BLOCKED and investigate the orchestration order in an authorized change. The previous run and its evidence must remain untouched.

## Memory and resource interpretation

The QA container is limited by default to 5 GiB, 4 CPUs and 512 MiB shared memory. The app container has a separate 512 MiB / 1 CPU limit. cgroup v2 records the QA process-tree baseline, sampled `memory.current`, `memory.peak` where resettable, events, swap and CPU; the requested sample period is 100 ms and observed intervals are reported. The process tree includes the browser processes in the QA container. It does not include the separate app service, Docker Desktop VM total, GPU allocations, host memory pressure or a physical phone.

When a read-only cgroup rejects resetting `memory.peak`, report that lifetime peak separately and use the per-session sampled maximum only as an observed lower bound. A sample can miss short spikes. A container memory limit is not a measurement of exclusive browser-tab memory. None of these Linux measurements satisfies physical memory gate CA-005-06.

## Security and privacy

Use synthetic fixtures only. Do not mount home directories, credential stores, `.env` files, personal data, the Docker socket or production data. The `.dockerignore` excludes Git metadata, dependencies, local build output, audit/test artifacts, common secrets and key files. Keep Docker artifacts local and review sanitized logs before sharing. The audit host request is the only expected external service access for the audit step; Playwright content stays on the internal Compose network. Do not expose the Vite server or QA report on the public Internet.

## Troubleshooting

- **Docker daemon unavailable:** do not install Docker with elevated privileges; record the exact preflight error and keep container execution BLOCKED.
- **Image pull or Playwright download fails:** retry only with authorized network access. Do not replace the pinned base, browser engine or package versions without approval.
- **Bind mount is not shared:** choose a Docker Desktop shared path such as a local cache directory and set `QA_ARTIFACTS_HOST_DIR` to that absolute directory. The orchestrator copies the actual host audit JSON into that mount before the isolated run.
- **Online audit is absent:** the runner marks the audit BLOCKED and returns nonzero. Run `node scripts/qa/dependency-audit.mjs` on the host and repeat; never fabricate or hand-edit audit JSON.
- **WebKit fails or takes longer:** keep the recorded engine failure and environment; do not classify it as physical Safari iOS.
- **Cgroup peak cannot be reset:** keep the reset error and lifetime peak, report sampled current maximum separately, and retain the physical memory gate as BLOCKED.
- **QA exits nonzero:** inspect `.qa-artifacts/logs/`, the run JSON, Playwright result JSON, per-engine stress JSON and generated partial report. A report is still expected for partial runs.

## Teardown and future remote use

Always stop local resources with `docker compose down`. Verify no `qr-studio-s005-qa` containers or network remain. Do not delete evidence until it has been reviewed and retained through an approved local process.

Any future remote runner requires separate authorization and a host already approved by the Product Owner. If a private host is authorized later, access must use SSH with a loopback-only tunnel/bind; do not publish the app or report on a public interface. No remote host was confirmed or accessed in this sprint. A reviewed secretless workflow, controlled artifact retention and a documented cost/security assessment are also required before that work. This guide and Sprint 005 do not enable remote CI, deployment, public report hosting or production infrastructure.
