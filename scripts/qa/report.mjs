import { execFileSync } from 'node:child_process'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/gu, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
const safeNumber = (value) => Number.isFinite(value) ? value : null
const statusLabel = (status) => ({ passed: 'PASS', completed: 'PASS', measured: 'MEASURED', 'measured-with-command-failure': 'FAIL', failed: 'FAIL', blocked: 'BLOCKED', skipped: 'SKIPPED', 'not-run-in-host-mode': 'NOT RUN' }[status] ?? String(status ?? 'UNKNOWN').toUpperCase())

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch { return null }
}

function collectTests(suites = [], parentProject = 'unknown', rows = []) {
  for (const suite of suites) {
    const project = suite.projectName ?? suite.project?.name ?? parentProject
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const testProject = test.projectName ?? test.projectId ?? spec.projectName ?? project
        const results = test.results ?? []
        const latest = results.at(-1)
        const status = latest?.status ?? test.outcome ?? test.status ?? 'unknown'
        rows.push({ project: testProject, title: spec.title ?? test.title, status, durationMs: safeNumber(latest?.duration), retry: Math.max(results.length - 1, 0) })
      }
    }
    for (const test of suite.tests ?? []) {
      const results = test.results ?? []
      const latest = results.at(-1)
      const status = latest?.status ?? test.outcome ?? 'unknown'
      rows.push({ project, title: test.title, status, durationMs: safeNumber(latest?.duration), retry: results.length > 1 ? results.length - 1 : 0 })
    }
    collectTests(suite.suites ?? [], project, rows)
  }
  return rows
}

function percentile(values, fraction) {
  const ordered = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!ordered.length) return null
  return ordered[Math.min(ordered.length - 1, Math.floor((ordered.length - 1) * fraction))]
}

async function listArtifacts(root, base = root) {
  const results = []
  let entries
  try { entries = await readdir(root, { withFileTypes: true }) } catch { return results }
  for (const entry of entries) {
    const path = join(root, entry.name)
    if (entry.isDirectory()) results.push(...await listArtifacts(path, base))
    else results.push({ name: relative(base, path).split('\\').join('/'), bytes: (await import('node:fs/promises')).stat(path).then((metadata) => metadata.size).catch(() => null) })
  }
  return Promise.all(results.map(async (entry) => ({ ...entry, bytes: await entry.bytes })))
}

function runGitCheck(repoRoot) {
  try {
    const output = execFileSync('git', ['diff', '--check', 'origin/main...HEAD'], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { status: 'passed', command: 'git diff --check origin/main...HEAD', output: output.trim() }
  } catch (error) {
    return { status: 'failed', command: 'git diff --check origin/main...HEAD', exitCode: error.status ?? null, output: String(error.stderr ?? '').trim().slice(0, 1000) }
  }
}

function deriveGates(run, tests, audit, docker, gitCheck, repoRoot) {
  const projectNames = new Set(tests.map((test) => test.project))
  const e2ePassed = run.steps.find((step) => step.id === 'e2e-three-engines')?.status === 'passed'
  const browserMatrix = ['chromium', 'firefox', 'webkit'].every((name) => projectNames.has(name))
    && ['chromium', 'firefox', 'webkit'].every((name) => run.browsers?.[name]?.status === 'available')
  const stressPass = run.memorySessions?.length === 3 && run.memorySessions.every((session) => session.stress?.status === 'passed')
  const cgroupObserved = run.memorySessions?.length === 3 && run.memorySessions.every((session) => ['measured', 'measured-with-command-failure'].includes(session.status))
  const budgetPass = run.bundle?.budgets?.initialStatus === 'passed' && run.bundle?.budgets?.deferredStatus === 'passed'
  const auditPass = audit?.audit?.status === 'passed' && (audit?.audit?.totals?.total ?? 0) === 0
  const e2ePrivacyPass = (run.privacy?.externalRequestsInStress ?? []).every((entry) => entry.count === 0)
  const docPaths = [
    'docs/evidence/sprint-005-results.md', 'docs/evidence/sprint-005-release-gates.md',
    'docs/operations/release-candidate-checklist-s005.md', 'docs/operations/checkpoint.md',
    'docs/testing/docker-qa.md', 'docs/testing/sprint-005-physical-protocol.md',
    'docs/testing/sprint-005-physical-results-template.md',
  ]
  const docsPresent = docPaths.every((path) => existsSync(join(repoRoot, path)))
  const automated = run.steps.filter((step) => !['npm-version', 'npm-ci-at-image-build'].includes(step.id))
  const localTestsPass = automated.length > 0 && automated.every((step) => step.status === 'passed')
  const dockerPassed = docker?.compose?.run?.status === 'passed'
  const dockerBlocked = docker?.compose?.run?.status === 'blocked' || docker?.compose?.appBuild?.status === 'blocked'
  const gates = [
    { criterion: 'CA-005-01', status: e2ePassed ? 'PASS' : 'FAIL', evidence: 'Production-build E2E regression suite and exact artifact decoding.', limitation: 'Playwright environments only.' },
    { criterion: 'CA-005-02', status: browserMatrix && dockerPassed ? 'BLOCKED' : dockerBlocked || !browserMatrix ? 'BLOCKED' : 'BLOCKED', evidence: 'Playwright versions and Docker report; physical browser inventory remains absent.', limitation: 'No iPhone Safari or Android Chrome evidence.' },
    { criterion: 'CA-005-03', status: 'BLOCKED', evidence: 'Physical protocol only; no scan results submitted.', limitation: 'Six payload types need real device readers.' },
    { criterion: 'CA-005-04', status: 'BLOCKED', evidence: 'Automated UTF-8 decoder is not camera ECI evidence.', limitation: 'No physical Unicode/ECI result or PO decision.' },
    { criterion: 'CA-005-05', status: run.steps.some((step) => step.id === 'unit-tests' && step.status === 'passed') && e2ePassed ? 'PASS' : 'FAIL', evidence: 'Unit and production E2E guard regressions.', limitation: 'Automated synthetic fixtures only.' },
    { criterion: 'CA-005-06', status: 'BLOCKED', evidence: 'Container cgroup report, if available, measures Linux QA service only.', limitation: 'Total device/browser/GPU memory on physical phones is not observed.' },
    { criterion: 'CA-005-07', status: 'BLOCKED', evidence: stressPass ? 'Automated per-engine stress run.' : 'No passing complete three-engine stress result.', limitation: 'Linux automation does not establish device stability.' },
    { criterion: 'CA-005-08', status: stressPass && cgroupObserved && budgetPass ? 'PASS' : 'BLOCKED', evidence: 'Per-engine stress, cgroup observations and measured bundle, when executed.', limitation: 'Cgroup scope is not browser page or physical device total.' },
    { criterion: 'CA-005-09', status: auditPass && e2ePrivacyPass ? 'PASS' : 'BLOCKED', evidence: 'Online npm audit and isolated E2E request assertions.', limitation: 'License inventory uses package-declared metadata; not legal advice.' },
    { criterion: 'CA-005-10', status: 'BLOCKED', evidence: 'Axe/keyboard/responsive automation where E2E passes; manual protocol.', limitation: 'Real 200% zoom and VoiceOver/TalkBack remain manual.' },
    { criterion: 'CA-005-11', status: localTestsPass && gitCheck.status === 'passed' ? 'PASS' : 'FAIL', evidence: 'Recorded command results plus committed-range diff check.', limitation: 'Remote CI intentionally not run.' },
    { criterion: 'CA-005-12', status: docsPresent && gitCheck.status === 'passed' ? 'PASS' : 'BLOCKED', evidence: 'Versioned evidence, gate matrix, checklist and checkpoint.', limitation: 'PO review/acceptance remains pending.' },
  ]
  return { gates, summary: { pass: gates.filter((gate) => gate.status === 'PASS').length, fail: gates.filter((gate) => gate.status === 'FAIL').length, blocked: gates.filter((gate) => gate.status === 'BLOCKED').length, waiverApproved: 0 } }
}

function htmlReport(data) {
  const gateRows = data.gates.map((gate) => `<tr><th scope="row">${escapeHtml(gate.criterion)}</th><td><span class="pill ${escapeHtml(gate.status.toLowerCase().replaceAll(' ', '-'))}">${escapeHtml(gate.status)}</span></td><td>${escapeHtml(gate.evidence)}</td><td>${escapeHtml(gate.limitation)}</td></tr>`).join('')
  const stepRows = data.run.steps.map((step) => `<tr><th scope="row">${escapeHtml(step.id)}</th><td>${escapeHtml(statusLabel(step.status))}</td><td>${escapeHtml(step.exitCode ?? '—')}</td><td>${escapeHtml(step.durationMs === undefined ? '—' : `${step.durationMs} ms`)}</td><td><a href="../${escapeHtml(step.log)}">log</a></td></tr>`).join('')
  const browserRows = Object.entries(data.run.browsers ?? {}).map(([name, browser]) => {
    const project = data.browserSummary[name] ?? { passed: 0, failed: 0, skipped: 0, total: 0 }
    return `<tr><th scope="row">${escapeHtml(name)}</th><td>${escapeHtml(browser.version ?? statusLabel(browser.status))}</td><td>${project.passed}</td><td>${project.failed}</td><td>${project.skipped}</td><td>${escapeHtml(browser.status)}</td></tr>`
  }).join('')
  const stressRows = data.run.memorySessions.map((session) => {
    const metrics = session.stress
    const hasSessionCgroupPeak = session.observed?.cgroupPeakBytes !== null && session.observed?.cgroupPeakBytes !== undefined
    const memory = hasSessionCgroupPeak ? session.observed.cgroupPeakBytes : session.observed?.sampledCurrentPeakBytes
    const exportTimes = metrics ? [
      ...(metrics.repeated4096 ?? []).map((entry) => entry.wallMs),
      ...(metrics.resolutionExports ?? []).map((entry) => entry.wallMs),
      ...(metrics.cancelRetry ?? []).map((entry) => entry.retry?.wallMs),
      ...(metrics.inFlightChanges ?? []).map((entry) => entry.retry?.wallMs),
    ].filter(Number.isFinite) : []
    const memoryLabel = memory === null || memory === undefined ? 'unavailable' : `${(memory / (1024 * 1024)).toFixed(1)} MiB${hasSessionCgroupPeak ? ' cgroup peak' : ' sampled current max'}`
    return `<tr><th scope="row">${escapeHtml(session.project)}</th><td>${escapeHtml(statusLabel(metrics?.status ?? session.status))}</td><td>${metrics?.repeated4096?.filter((entry) => entry.artifact?.decodedExactly).length ?? 0}/10</td><td>${metrics?.cancelRetry?.filter((entry) => entry.canceled && entry.retry?.artifact?.decodedExactly).length ?? 0}/5</td><td>${metrics?.inFlightChanges?.filter((entry) => entry.canceled && entry.retry?.artifact?.decodedExactly).length ?? 0}/5</td><td>${escapeHtml(memoryLabel)}</td><td>${exportTimes.length ? `${Math.round(percentile(exportTimes, 0.5))} / ${Math.round(percentile(exportTimes, 0.95))} ms` : '—'}</td></tr>`
  }).join('')
  const bundle = data.run.bundle
  const bundleBlock = bundle ? `<table><caption>Production bundle, measured from dist after build</caption><thead><tr><th scope="col">Class</th><th scope="col">Raw bytes</th><th scope="col">gzip level 9</th><th scope="col">Files</th><th scope="col">Gate</th></tr></thead><tbody><tr><th scope="row">Initial JS</th><td>${bundle.initial.rawBytes}</td><td>${bundle.initial.gzipBytes} B (${bundle.initial.gzipKB} kB)</td><td>${escapeHtml(bundle.initial.files.join(', '))}</td><td>${escapeHtml(statusLabel(bundle.budgets.initialStatus))}</td></tr><tr><th scope="row">Deferred JS</th><td>${bundle.deferred.rawBytes}</td><td>${bundle.deferred.gzipBytes} B (${bundle.deferred.gzipKB} kB)</td><td>${escapeHtml(bundle.deferred.files.join(', '))}</td><td>${escapeHtml(statusLabel(bundle.budgets.deferredStatus))}</td></tr><tr><th scope="row">CSS</th><td>${bundle.css.rawBytes}</td><td>${bundle.css.gzipBytes} B (${bundle.css.gzipKB} kB)</td><td>${escapeHtml(bundle.css.files.join(', '))}</td><td>INFO</td></tr></tbody></table><p class="muted">${escapeHtml(bundle.measuredFrom)}</p>` : '<p class="pill blocked">BLOCKED — production build did not produce dist metrics.</p>'
  const screenshots = data.artifacts.filter((artifact) => artifact.name.startsWith('screenshots/sprint-005') && artifact.name.endsWith('.png'))
  const screenshotList = screenshots.length ? `<ul>${screenshots.map((artifact) => `<li><a href="../${escapeHtml(artifact.name)}">${escapeHtml(basename(artifact.name))}</a> — ${artifact.bytes} B</li>`).join('')}</ul>` : '<p>No screenshots were emitted in this run.</p>'
  const dependency = data.run.dependencyAudit ?? {}
  const vulnerabilities = dependency.totals?.total
  const licenseCount = dependency.licenses?.packagesScanned
  const env = data.run.environment ?? {}
  const dockerStatus = data.docker?.compose?.run?.status ?? data.docker?.compose?.appBuild?.status ?? 'not-run'
  const blocker = data.docker?.blocker ?? null
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR Studio QA — ${escapeHtml(data.run.runId)}</title><style>
:root{color-scheme:light;--ink:#18302d;--muted:#5c706c;--line:#d8e2df;--paper:#f6f9f7;--surface:#fff;--brand:#157c68;--pass:#176b4d;--pass-bg:#e7f5ed;--fail:#a32929;--fail-bg:#fceaea;--blocked:#79591b;--blocked-bg:#fff4d6}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}header,main,footer{max-width:1160px;margin:auto;padding:24px}header{padding-top:42px;padding-bottom:12px}h1,h2{line-height:1.2}h1{font-size:clamp(1.8rem,4vw,2.6rem);margin:0 0 .4rem}h2{font-size:1.3rem;margin:0 0 1rem}h3{font-size:1rem}p{max-width:78ch}section{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px;margin:18px 0}nav{display:flex;gap:12px;flex-wrap:wrap;margin-top:16px}nav a{color:var(--brand);font-weight:650}a{color:#116654}a:focus-visible{outline:3px solid #b15a22;outline-offset:3px}.meta{color:var(--muted)}.pill{display:inline-block;border-radius:999px;padding:3px 9px;font-size:.76rem;font-weight:750;white-space:nowrap}.pass,.measured{color:var(--pass);background:var(--pass-bg)}.fail{color:var(--fail);background:var(--fail-bg)}.blocked,.partial,.not-run,.unknown{color:var(--blocked);background:var(--blocked-bg)}table{width:100%;border-collapse:collapse;display:block;overflow-x:auto;margin:12px 0 18px}caption{text-align:left;font-weight:700;padding:.5rem 0}th,td{padding:9px 10px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}thead th{font-size:.83rem;color:var(--muted)}tbody th{min-width:130px}ul{padding-left:1.3rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.metric{padding:12px;border:1px solid var(--line);border-radius:10px}.metric strong{display:block;font-size:1.15rem}.muted,small{color:var(--muted)}code{overflow-wrap:anywhere}footer{color:var(--muted);font-size:.9rem}@media(max-width:600px){header,main,footer{padding:16px}section{padding:16px}.grid{grid-template-columns:1fr}}
</style></head><body><header><p class="meta">QR Studio · Sprint 005 · Offline QA Dashboard</p><h1>Containerized Quality Engineering</h1><p class="meta">Run <code>${escapeHtml(data.run.runId)}</code> · commit <code>${escapeHtml(data.run.commit)}</code></p><p><span class="pill ${escapeHtml(data.run.status)}">${escapeHtml(statusLabel(data.run.status))}</span> · Started ${escapeHtml(data.run.startedAt)} · Ended ${escapeHtml(data.run.endedAt)}</p><nav aria-label="Report sections"><a href="#environment">Environment</a><a href="#checks">Checks</a><a href="#browsers">Browsers</a><a href="#bundle">Bundle</a><a href="#stress">Stress and memory</a><a href="#security">Security</a><a href="#gates">Release gates</a><a href="#artifacts">Artifacts</a></nav></header><main>
<section id="environment"><h2>Environment and run identity</h2><div class="grid"><div class="metric"><strong>${escapeHtml(env.containerOsRelease ?? `${env.host?.platform ?? 'unknown'} ${env.host?.release ?? ''}`)}</strong><span>OS / host</span></div><div class="metric"><strong>${escapeHtml(env.node ?? 'unknown')} · npm ${escapeHtml(env.npm ?? 'unknown')}</strong><span>Runtime</span></div><div class="metric"><strong>${escapeHtml(env.playwright ?? 'unknown')}</strong><span>Playwright package</span></div><div class="metric"><strong>${escapeHtml(env.host?.architecture ?? 'unknown')} · ${escapeHtml(env.host?.cpusVisible ?? 'unknown')} CPUs</strong><span>Architecture / CPUs visible to Node</span></div></div><p>Target: <code>${escapeHtml(env.baseUrl ?? 'unknown')}</code>; server revision header: <code>${escapeHtml(env.appRevisionHeader ?? 'unavailable')}</code>; working tree state: <code>${escapeHtml(env.workingTreeDirtyAtStart)}</code>.</p><p>Docker Compose execution: <span class="pill ${escapeHtml(statusLabel(dockerStatus).toLowerCase())}">${escapeHtml(statusLabel(dockerStatus))}</span>. ${blocker ? escapeHtml(blocker) : ''}</p><p>Docker engine: <code>${escapeHtml(data.docker?.dockerServer?.summary ?? 'not queried')}</code>; Compose ${escapeHtml(data.docker?.composeVersion?.summary ?? 'not queried')}; daemon resources: <code>${escapeHtml(data.docker?.dockerResources?.summary ?? 'not observed')}</code>.</p><p class="muted">Image references configured: <code>${escapeHtml(JSON.stringify(env.configuredImageBases ?? {}))}</code>. Resource settings: app memory ${escapeHtml(env.limits?.appMemory ?? 'not exposed')}, app CPUs ${escapeHtml(env.limits?.appCpus ?? 'not exposed')}, QA memory ${escapeHtml(env.limits?.qaMemory ?? 'not exposed')}, QA CPUs ${escapeHtml(env.limits?.qaCpus ?? 'not exposed')}, shared memory ${escapeHtml(env.limits?.qaShm ?? 'not exposed')}.</p></section>
<section id="checks"><h2>Executed checks</h2><table><caption>Commands launched by the QA runner</caption><thead><tr><th scope="col">Check</th><th scope="col">Result</th><th scope="col">Exit</th><th scope="col">Duration</th><th scope="col">Log</th></tr></thead><tbody>${stepRows || '<tr><td colspan="5">No command steps were recorded.</td></tr>'}</tbody></table></section>
<section id="browsers"><h2>Browser matrix</h2><table><caption>Actual Playwright launches and E2E results</caption><thead><tr><th scope="col">Project</th><th scope="col">Runtime version</th><th scope="col">Passed</th><th scope="col">Failed</th><th scope="col">Skipped</th><th scope="col">Availability</th></tr></thead><tbody>${browserRows || '<tr><td colspan="6">No browser launch results.</td></tr>'}</tbody></table><p class="muted">Automated browser engines are Linux/Playwright environments; this does not claim physical iOS Safari or Android Chrome coverage.</p></section>
<section id="bundle"><h2>Bundle size</h2>${bundleBlock}</section>
<section id="stress"><h2>Stress and Linux memory observation</h2><table><caption>One row per browser project; latency is p50 / p95 across recorded exports</caption><thead><tr><th scope="col">Project</th><th scope="col">Run</th><th scope="col">4096 px exact</th><th scope="col">Cancel/retry</th><th scope="col">In-flight changes</th><th scope="col">Session peak or sampled max</th><th scope="col">Export ms</th></tr></thead><tbody>${stressRows || '<tr><td colspan="7">No stress run was recorded.</td></tr>'}</tbody></table>${data.run.memorySessions.map((session) => `<details><summary>${escapeHtml(session.project)} cgroup method and limits</summary><pre>${escapeHtml(JSON.stringify({ status: session.status, scope: session.scope, baseline: session.baseline, observed: session.observed, afterCommand: session.afterCommand, afterRecovery: session.afterRecovery, limits: session.limits, sampling: session.actualSampleIntervalMs, durationMs: session.commandDurationMs }, null, 2))}</pre></details>`).join('')}<p class="muted">Cgroup numbers describe the QA service container only. If <code>memory.peak</code> could not be reset, the table uses the per-session sampled maximum of <code>memory.current</code>; sampling can miss shorter spikes, and the lifetime peak is retained separately. These values are not memory exclusive to a web page and omit GPU allocations or separate app-service memory. Linux/container observations do not replace physical phone stability or memory tests.</p></section>
<section id="security"><h2>Security, privacy, dependencies</h2><div class="grid"><div class="metric"><strong>${escapeHtml(statusLabel(dependency.status ?? 'blocked'))}</strong><span>Online npm audit status</span></div><div class="metric"><strong>${escapeHtml(vulnerabilities ?? 'not available')}</strong><span>Advisory total</span></div><div class="metric"><strong>${escapeHtml(licenseCount ?? 'not available')}</strong><span>Package license metadata entries</span></div><div class="metric"><strong>${escapeHtml(data.run.privacy?.userContentUploaded === false ? 'No' : 'Unknown')}</strong><span>Application content uploaded</span></div></div><p>Audit registry: <code>${escapeHtml(dependency.registry ?? 'not recorded')}</code>; audit completed: <code>${escapeHtml(dependency.auditTimestamp ?? 'not recorded')}</code>. Severity counts: <code>${escapeHtml(JSON.stringify(dependency.totals ?? {}))}</code>. No auto-fix or dependency update was applied.</p><p>${escapeHtml(dependency.licenses?.limitation ?? 'License inventory unavailable.')}</p><p>Application requests outside the configured application origin observed during stress: <code>${escapeHtml(JSON.stringify(data.run.privacy?.externalRequestsInStress ?? []))}</code>.</p><details><summary>License inventory by declared identifier</summary><pre>${escapeHtml(JSON.stringify(dependency.licenses?.byLicense ?? [], null, 2))}</pre></details></section>
<section id="gates"><h2>Acceptance and release gate matrix</h2><table><caption>CA-005-01 through CA-005-12, derived from this run and known physical evidence requirements</caption><thead><tr><th scope="col">Criterion</th><th scope="col">Status</th><th scope="col">Evidence basis</th><th scope="col">Limit / next action</th></tr></thead><tbody>${gateRows}</tbody></table><p>Gate counts: ${data.gateSummary.pass} PASS, ${data.gateSummary.fail} FAIL, ${data.gateSummary.blocked} BLOCKED, 0 WAIVER APPROVED. Physical gates stay blocked until actual device/manual evidence exists.</p></section>
<section id="artifacts"><h2>Captures and artifacts</h2><h3>Captures</h3>${screenshotList}<h3>Browser traces and videos</h3>${data.traceArtifacts.length ? `<ul>${data.traceArtifacts.map((artifact) => `<li><a href="../${escapeHtml(artifact.name)}">${escapeHtml(artifact.name)}</a> — ${artifact.bytes} B</li>`).join('')}</ul>` : '<p>No trace or video artifact was produced or retained in this run.</p>'}<p>Playwright report: <a href="../${escapeHtml(data.run.paths?.playwrightHtml ?? 'playwright-html')}/index.html">offline HTML test report</a>; test JSON: <a href="../${escapeHtml(data.run.paths?.playwrightJson ?? 'playwright-results.json')}">playwright-results.json</a>.</p><p>Machine report: <a href="report.json">report.json</a>; Markdown summary: <a href="summary.md">summary.md</a>; raw runner facts: <a href="../run.json">run.json</a>. Large artifacts stay in the ignored local <code>.qa-artifacts</code> directory.</p></section>
</main><footer>Generated locally from captured run metadata. This report performs no network calls and does not assert tests or evidence that were not recorded.</footer></body></html>`
}

export async function generateReport(runPath = process.env.QA_RUN_JSON ?? '.qa-artifacts/run.json') {
  const absoluteRunPath = resolve(runPath)
  const run = await readJson(absoluteRunPath)
  if (!run) throw new Error(`QA run input not found or invalid: ${absoluteRunPath}`)
  const artifactRoot = dirname(absoluteRunPath)
  const outputDirectory = join(artifactRoot, 'reports')
  const repoRoot = process.cwd()
  const playwrightResults = await readJson(join(artifactRoot, 'playwright-results.json'))
  const tests = collectTests(playwrightResults?.suites ?? [])
  const browserSummary = Object.fromEntries(['chromium', 'firefox', 'webkit'].map((name) => {
    const projectTests = tests.filter((test) => test.project === name)
    return [name, { total: projectTests.length, passed: projectTests.filter((test) => test.status === 'passed').length, failed: projectTests.filter((test) => test.status === 'failed').length, skipped: projectTests.filter((test) => test.status === 'skipped' || test.status === 'interrupted').length }]
  }))
  const audit = await readJson(process.env.QA_IMPORTED_AUDIT ?? join(artifactRoot, 'audit/latest.json'))
  const docker = await readJson(join(artifactRoot, 'docker-execution.json'))
  const gitCheck = runGitCheck(repoRoot)
  const derived = deriveGates(run, tests, audit, docker, gitCheck, repoRoot)
  const allArtifacts = await listArtifacts(artifactRoot)
  const traceArtifacts = allArtifacts.filter((artifact) => /\.(?:zip|webm|trace)$/iu.test(artifact.name) || /trace|video/iu.test(artifact.name))
  const screenshots = allArtifacts.filter((artifact) => artifact.name.startsWith('screenshots/sprint-005') && artifact.name.endsWith('.png'))
  const machine = {
    schemaVersion: 1,
    run: { runId: run.runId, commit: run.commit, status: run.status, startedAt: run.startedAt, endedAt: run.endedAt, environment: run.environment, browsers: run.browsers },
    commands: run.steps,
    browserTests: { total: tests.length, summary: browserSummary, tests: tests.map(({ project, title, status, durationMs, retry }) => ({ project, title, status, durationMs, retry })) },
    bundle: run.bundle,
    stressAndMemory: run.memorySessions,
    security: run.dependencyAudit?.status && run.dependencyAudit.status !== 'blocked' ? run.dependencyAudit : audit ? {
      status: audit.audit?.status,
      totals: audit.audit?.totals,
      dependencyCounts: audit.audit?.dependencyCounts,
      vulnerabilities: audit.audit?.vulnerabilities,
      licenses: { packagesScanned: audit.licenses?.packagesScanned, packagesWithUndeclaredLicense: audit.licenses?.packagesWithUndeclaredLicense, byLicense: audit.licenses?.byLicense, byScope: audit.licenses?.byScope, limitation: audit.licenses?.limitation },
      auditTimestamp: audit.completedAt,
      registry: audit.registry,
      mode: audit.mode,
    } : run.dependencyAudit,
    docker,
    gates: derived.gates,
    gateSummary: derived.summary,
    gitDiffCheck: gitCheck,
    artifacts: { screenshots, traces: traceArtifacts },
    privacy: run.privacy,
    limitations: [
      'This automated report does not represent physical iPhone or Android testing.',
      'Linux cgroup memory includes allocations visible to the QA container and is not total browser/GPU/device memory.',
      'The declared license inventory is metadata triage, not a legal opinion.',
      'No ECI compatibility is inferred from software decoder results.',
    ],
  }
  await import('node:fs/promises').then(({ mkdir }) => mkdir(outputDirectory, { recursive: true }))
  await writeFile(join(outputDirectory, 'report.json'), JSON.stringify(machine, null, 2) + '\n')
  const markdown = [
    '# QR Studio — QA run summary', '',
    `- Run: \`${run.runId}\``, `- Commit: \`${run.commit}\``, `- Run status: **${statusLabel(run.status)}**`,
    `- Docker Compose QA: **${statusLabel(docker?.compose?.run?.status ?? docker?.compose?.appBuild?.status ?? 'not-run')}**`,
    `- npm audit: **${statusLabel(run.dependencyAudit?.status ?? 'blocked')}** (${run.dependencyAudit?.totals?.total ?? 'unknown'} advisories)`,
    `- Bundle: initial ${run.bundle?.initial?.gzipKB ?? 'unavailable'} kB gzip; deferred ${run.bundle?.deferred?.gzipKB ?? 'unavailable'} kB gzip.`,
    `- Release gates: ${derived.summary.pass} PASS, ${derived.summary.fail} FAIL, ${derived.summary.blocked} BLOCKED; no waivers.`,
    '', '## Command results', '', '| Check | Status | Exit | Duration |', '| --- | --- | ---: | ---: |',
    ...run.steps.map((step) => `| ${step.id} | ${statusLabel(step.status)} | ${step.exitCode ?? '—'} | ${step.durationMs ?? '—'} ms |`),
    '', '## Browser results', '', '| Browser | Version | Passed | Failed | Skipped |', '| --- | --- | ---: | ---: | ---: |',
    ...Object.entries(run.browsers ?? {}).map(([name, browser]) => `| ${name} | ${browser.version ?? browser.status} | ${browserSummary[name]?.passed ?? 0} | ${browserSummary[name]?.failed ?? 0} | ${browserSummary[name]?.skipped ?? 0} |`),
    '', '## Release gates', '', '| Criterion | Status | Limitation |', '| --- | --- | --- |',
    ...derived.gates.map((gate) => `| ${gate.criterion} | ${gate.status} | ${gate.limitation} |`),
    '', 'Physical/manual gates remain blocked until evidence is collected on real target devices. Automated Linux QA does not substitute for that evidence.',
    '', 'Full offline dashboard: `index.html`. Machine-readable report: `report.json`.',
  ].join('\n') + '\n'
  await writeFile(join(outputDirectory, 'summary.md'), markdown)
  const auditSummary = machine.security
  await writeFile(join(outputDirectory, 'index.html'), htmlReport({ run: { ...run, dependencyAudit: auditSummary }, tests, browserSummary, audit: auditSummary, docker, gates: derived.gates, gateSummary: derived.summary, artifacts: allArtifacts, screenshots, traceArtifacts }))
  return { html: join(outputDirectory, 'index.html'), json: join(outputDirectory, 'report.json'), markdown: join(outputDirectory, 'summary.md'), gitCheck, browserSummary, gates: derived.gates }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const result = await generateReport(process.argv[2])
  process.stdout.write(JSON.stringify({ html: result.html, json: result.json, markdown: result.markdown, diffCheck: result.gitCheck.status }) + '\n')
}
