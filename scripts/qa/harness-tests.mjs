import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { evaluateAuditEvidence, REGISTRY } from './audit-contract.mjs'
import { evaluateBundleBudgets, initialJavaScriptFiles, normalizeDistAsset, parseViteGzipRows } from './bundle-contract.mjs'
import { evaluateRunContract, REQUIRED_STEPS, validatePlaywrightEvidence, validatePrivacyEvidence, validateStressEvidence } from './harness-contract.mjs'
import { composeProjectForRun, createRunDirectory, createRunId, sha256File } from './run-identity.mjs'
import { runProcess } from './process-runner.mjs'
import { runOnlineAudit } from './dependency-audit.mjs'
import { verifyEvidenceHashes, executeDockerQa, HOST_HARNESS_PREFLIGHT_LOG, QA_RUN_ARGS } from './docker-execution.mjs'
import { generatePortableReview, inspectPortableHtml, sanitizePortableValue } from './portable-report.mjs'
import { createModel } from './report.mjs'

const runId = 'qa-20261129t220000000z-012345abcdef'
const commit = 'a'.repeat(40)
const lockHash = 'b'.repeat(64)
const startedAt = '2026-11-29T22:00:00.000Z'
const completedAt = '2026-11-29T22:00:10.000Z'
const severityCounts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 }

function auditEvidence(overrides = {}) {
  return {
    schemaVersion: 2, executed: true, runId, commit, startedAt, completedAt,
    node: 'v24.22.3', npmVersion: '11.19.1', registry: REGISTRY,
    lockfileSha256: lockHash, mode: 'online',
    audit: { status: 'passed', processExitCode: 0, totals: { ...severityCounts }, dependencyCounts: { total: 20 }, vulnerabilities: [], error: null },
    licenses: { packagesScanned: 1, packagesWithUndeclaredLicense: 0, entries: [{ license: 'MIT' }] },
    ...overrides,
  }
}

function browserResults({ failed = false, missingEngine = null, wrongRunId = false, extraSkip = false, identity = runId, revision = commit } = {}) {
  const suites = ['chromium', 'firefox', 'webkit'].filter((engine) => engine !== missingEngine).map((engine) => ({
    projectName: engine,
    specs: Array.from({ length: 33 }, (_, index) => ({
      title: index === 0 && engine !== 'chromium' ? 'captures the production editor at desktop and mobile sizes' : `synthetic case ${index}`,
      tests: [{ results: [{ status: failed && index === 0 ? 'failed' : index === 0 && engine !== 'chromium' ? 'skipped' : 'passed', duration: 1 }] }],
    })).concat(extraSkip && engine === 'chromium' ? [{ title: 'unexpected skip', tests: [{ results: [{ status: 'skipped' }] }] }] : []),
  }))
  return { config: { metadata: { qaRunId: wrongRunId ? `${identity}-old` : identity, commit: revision } }, suites }
}

function validStress(engine = 'chromium', identity = runId, revision = commit) {
  const exact = { artifact: { decodedExactly: true, width: 4096, height: 4096 } }
  return {
    runId: identity, commit: revision, project: engine, status: 'passed', errors: [], externalRequestCount: 0,
    repeated4096: Array.from({ length: 10 }, () => structuredClone(exact)),
    cancelRetry: Array.from({ length: 5 }, () => ({ canceled: true, retry: { artifact: { decodedExactly: true } } })),
    inFlightChanges: Array.from({ length: 5 }, () => ({ canceled: true, retry: { artifact: { decodedExactly: true } } })),
    resolutionExports: [512, 1024, 2048].map((resolution) => ({ resolution, artifact: { decodedExactly: true } })),
    denseGuard: { resolution512Blocked: true, verification1024: true, verification2048: true },
  }
}

function validPrivacy(identity = runId) {
  return Object.fromEntries(['chromium', 'firefox', 'webkit'].map((engine) => [engine, {
    runId: identity, project: engine, requestsObserved: true, externalRequestCount: 0,
    localStorage: [], sessionStorage: [], worker: true, offscreenCanvas: true, imageBitmap: true, download: true,
  }]))
}

function validContractFixture(identity = runId, revision = commit) {
  const distSha = 'd'.repeat(64)
  const imageIds = { app: 'sha256:' + '1'.repeat(64), qa: 'sha256:' + '2'.repeat(64) }
  const evidencePaths = ['audit.json', 'playwright-results.json', 'privacy/chromium.json', 'privacy/firefox.json', 'privacy/webkit.json', 'stress/chromium.json', 'stress/firefox.json', 'stress/webkit.json', 'screenshots/sprint-005-production-desktop.png', 'screenshots/sprint-005-production-mobile.png']
  const run = {
    runId: identity, commit: revision, startedAt, endedAt: completedAt, packageLockSha256: lockHash,
    steps: REQUIRED_STEPS.map((id) => ({ id, status: 'passed', exitCode: 0 })),
    environment: { workingTreeDirtyAtStart: false, appRevisionHeader: revision, appRunId: identity, servedDistSha256: distSha, qaDistSha256: distSha },
    bundle: { budgets: { initial: { status: 'passed' }, deferred: { status: 'passed' } } },
    memorySessions: ['chromium', 'firefox', 'webkit'].map((project) => ({ project, status: 'measured', observed: { sampleCount: 1 }, afterRecovery: { events: { oom: 0, oom_kill: 0 } } })),
  }
  const audit = auditEvidence({ runId: identity, commit: revision })
  const manifest = {
    runId: identity, commit: revision, baseCommit: 'c'.repeat(40), packageLockSha256: lockHash, auditSha256: 'a'.repeat(64),
    workspace: { clean: true }, appImageId: imageIds.app, qaImageId: imageIds.qa,
    dist: { appSha256: distSha, qaSha256: distSha }, appRunId: identity, appRevision: revision,
    evidence: evidencePaths.map((path) => ({ path, bytes: 1, sha256: 'e'.repeat(64) })), evidenceVerification: { passed: true },
  }
  const docker = {
    runId: identity, commit: revision, compose: { privateNetworkConfigured: true, publishedPortsConfigured: false, resourcesStillRunning: false },
    images: Object.fromEntries(['app', 'qa'].map((kind) => [kind, { id: imageIds[kind], labels: { 'com.qrstudio.qa.run-id': identity, 'org.opencontainers.image.revision': revision } }])),
    steps: Object.fromEntries(['preflight', 'resources', 'composeVersion', 'configuration', 'appBuild', 'qaImageBuild', 'qaRun', 'teardown', 'imageInspect', 'negativeHarnessTests', 'runnerManifestIntegrity', 'auditEvidenceIntegrity', 'evidenceHashVerification'].map((id) => [id, { status: 'passed', exitCode: 0 }])),
  }
  return { run, docker, audit, playwright: browserResults({ identity, revision }), stressByEngine: Object.fromEntries(['chromium', 'firefox', 'webkit'].map((engine) => [engine, validStress(engine, identity, revision)])), privacy: validPrivacy(identity), manifest, diffCheck: { status: 'passed', exitCode: 0, output: '', baseCommit: manifest.baseCommit } }
}

async function makeTestRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'qrqa-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, '.gitignore'), '.qa-artifacts/\n')
  await writeFile(join(root, 'package-lock.json'), '{"name":"qa-test","lockfileVersion":3,"packages":{}}\n')
  await writeFile(join(root, 'compose.yaml'), 'services:\n  app:\n    networks: [qa-private]\n  qa:\n    networks: [qa-private]\nnetworks:\n  qa-private:\n    internal: true\n')
  return { root, sha: 'unknown' }
}

function blockedAuditStub() {
  return async ({ outputPath, runId: currentRunId, commit: currentCommit }) => {
    const runStart = new Date().toISOString()
    const evidence = auditEvidence({ runId: currentRunId, commit: currentCommit, startedAt: runStart, audit: { status: 'blocked', processExitCode: null, totals: null, dependencyCounts: null, vulnerabilities: [], error: 'synthetic registry failure' } })
    await writeFile(outputPath, `${JSON.stringify(evidence)}\n`, { flag: 'wx' })
    return { evidence, status: 'blocked', exitCode: 2 }
  }
}

function dockerStub({ build = 'passed', qaImageBuild = 'passed', qa = 'passed', down = 'passed', leaveResources = false, runId: dockerRunId = runId, commit: dockerCommit = commit } = {}) {
  return async (_command, args) => {
    if (args[0] === '--test') return { status: 'passed', exitCode: 0, output: 'negative harness suite passed', logPath: null }
    if (args[0] === 'version') return { status: 'passed', exitCode: 0, output: '28.3.2', logPath: null }
    if (args[0] === 'info') return { status: 'passed', exitCode: 0, output: 'linux/arm64; CPUs=8; memory=8589934592; cgroup=2', logPath: null }
    if (args[0] === 'network') return { status: 'passed', exitCode: 0, output: '', logPath: null }
    if (args[0] === 'image' && args[1] === 'inspect') {
      const kind = args.at(-1).includes('-app:') ? 'app' : 'qa'
      return { status: 'passed', exitCode: 0, output: `sha256:${kind === 'app' ? '1'.repeat(64) : '2'.repeat(64)}|${JSON.stringify({ 'com.qrstudio.qa.run-id': dockerRunId, 'org.opencontainers.image.revision': dockerCommit })}`, logPath: null }
    }
    if (args[0] === 'compose' && args.includes('version')) return { status: 'passed', exitCode: 0, output: '2.38.2', logPath: null }
    if (args[0] === 'compose' && args.includes('config')) return { status: 'passed', exitCode: 0, output: '', logPath: null }
    if (args[0] === 'compose' && args.includes('up')) return { status: build, exitCode: build === 'passed' ? 0 : 1, output: '', logPath: null }
    if (args[0] === 'compose' && args.includes('build')) return { status: qaImageBuild, exitCode: qaImageBuild === 'passed' ? 0 : 1, output: '', logPath: null }
    if (args[0] === 'compose' && args.includes('run')) return { status: qa, exitCode: qa === 'passed' ? 0 : 1, output: '', logPath: null }
    if (args[0] === 'compose' && args.includes('down')) return { status: down, exitCode: down === 'passed' ? 0 : 1, output: '', logPath: null }
    if (args[0] === 'compose' && args.includes('ps')) return { status: 'passed', exitCode: 0, output: leaveResources ? 'qr-s005-owned-container' : '', logPath: null }
    return { status: 'blocked', exitCode: 1, output: 'unexpected synthetic command', logPath: null }
  }
}

test('run IDs are unique, directories are exclusive, and a prior PASS cannot seed a blocked run', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'qrqa-identity-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const firstId = createRunId(new Date(startedAt), '01234567-89ab-cdef-0123-456789abcdef')
  const secondId = createRunId(new Date(startedAt), 'fedcba98-7654-3210-fedc-ba9876543210')
  assert.notEqual(firstId, secondId)
  assert.notEqual(composeProjectForRun(firstId), composeProjectForRun(secondId))
  const previous = await createRunDirectory(base, firstId)
  const previousRun = { runId: firstId, status: 'passed', steps: [{ id: 'production-build', status: 'passed', exitCode: 0 }] }
  await writeFile(join(previous, 'run.json'), JSON.stringify(previousRun))
  const [one, two] = await Promise.allSettled([createRunDirectory(base, secondId), createRunDirectory(base, secondId)])
  assert.equal([one, two].filter((item) => item.status === 'fulfilled').length, 1)
  assert.equal([one, two].filter((item) => item.status === 'rejected').length, 1)
  const newDirectory = one.status === 'fulfilled' ? one.value : two.value
  assert.deepEqual(await (await import('node:fs/promises')).readdir(newDirectory), [])
  assert.equal(await readFile(join(previous, 'run.json'), 'utf8'), JSON.stringify(previousRun))
  assert.notEqual(newDirectory, previous)
})

test('Compose QA uses the prebuilt local image with supported run options', async () => {
  assert.deepEqual(QA_RUN_ARGS, ['run', '--rm', 'qa'])
  assert.equal(QA_RUN_ARGS.includes('--no-build'), false)
  const compose = await readFile(new URL('../../compose.yaml', import.meta.url), 'utf8')
  assert.match(compose, /^\s{4}pull_policy:\s*never\s*$/mu)
})

test('online audit runs after current app and QA images are built and identity-verified, before the QA runner', async (t) => {
  const { root } = await makeTestRoot(t)
  const id = 'qa-20261130t112300000z-123456abcdef'
  const events = []
  const imageInspectionLogs = []
  const docker = dockerStub({ runId: id, commit: 'unknown' })
  const result = await executeDockerQa({
    root,
    runId: id,
    execute: async (command, args, options) => {
      if (command === 'docker' && args[0] === 'compose' && args.includes('up')) events.push('app-image-built')
      if (command === 'docker' && args[0] === 'compose' && args.includes('build')) events.push('qa-image-built')
      if (command === 'docker' && args[0] === 'image' && args[1] === 'inspect') {
        events.push(args.at(-1).includes('-app:') ? 'app-image-verified' : 'qa-image-verified')
        imageInspectionLogs.push(options.logPath)
      }
      if (command === 'docker' && args[0] === 'compose' && args.includes('run')) events.push('qa-runner')
      return docker(command, args, options)
    },
    audit: async (options) => {
      events.push('online-audit')
      const currentManifest = JSON.parse(await readFile(join(root, '.qa-artifacts', 'runs', id, 'run-manifest.json'), 'utf8'))
      assert.ok(currentManifest.appImageId)
      assert.ok(currentManifest.qaImageId)
      return blockedAuditStub()(options)
    },
  })
  assert.deepEqual(events.slice(0, 6), ['app-image-built', 'qa-image-built', 'app-image-verified', 'qa-image-verified', 'online-audit', 'qa-runner'])
  assert.ok(events.indexOf('app-image-verified') < events.indexOf('online-audit'))
  assert.ok(events.indexOf('qa-image-verified') < events.indexOf('online-audit'))
  assert.ok(events.indexOf('online-audit') < events.indexOf('qa-runner'))
  assert.equal(imageInspectionLogs.length, 4)
  assert.equal(new Set(imageInspectionLogs).size, imageInspectionLogs.length, 'pre-audit and post-QA Docker inspections must use exclusive log paths')
  assert.ok(imageInspectionLogs.some((path) => path.endsWith('inspect-app-image-before-audit.log')))
  assert.ok(imageInspectionLogs.some((path) => path.endsWith('inspect-app-image-after-qa.log')))
  assert.equal(result.docker.steps['inspect-app-image-after-qa'].status, 'passed')
  assert.equal(result.docker.steps['inspect-qa-image-after-qa'].status, 'passed')
  assert.equal(result.docker.steps.imageInspect.status, 'passed')
  assert.equal(result.docker.steps.onlineAudit.status, 'blocked')
  assert.equal(result.exitCode, 1)
})

test('host preflight and container harness reserve separate log files', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'qrqa-harness-logs-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const hostPath = join(root, HOST_HARNESS_PREFLIGHT_LOG)
  const runnerPath = join(root, 'negative-harness-tests.log')
  const host = await runProcess(process.execPath, ['-e', "process.stdout.write('host preflight')"], { logPath: hostPath })
  const runner = await runProcess(process.execPath, ['-e', "process.stdout.write('container runner')"], { logPath: runnerPath })
  assert.equal(host.status, 'passed')
  assert.equal(runner.status, 'passed')
  assert.notEqual(hostPath, runnerPath)
  assert.equal(await readFile(hostPath, 'utf8'), 'host preflight')
  assert.equal(await readFile(runnerPath, 'utf8'), 'container runner')
})

test('npm audit accepts coherent zero/findings and blocks invalid, stale, missing and mismatched evidence', () => {
  const valid = auditEvidence()
  assert.equal(evaluateAuditEvidence(valid, { runId, lockfileSha256: lockHash, runStartedAt: startedAt, now: Date.parse(completedAt) }).status, 'passed')
  const findings = auditEvidence({ audit: { status: 'findings', processExitCode: 1, totals: { info: 0, low: 0, moderate: 0, high: 1, critical: 0, total: 1 }, dependencyCounts: { total: 20 }, vulnerabilities: [{ name: 'synthetic', severity: 'high' }], error: null } })
  assert.equal(evaluateAuditEvidence(findings, { runId, lockfileSha256: lockHash, runStartedAt: startedAt, now: Date.parse(completedAt) }).status, 'findings')
  const cases = [
    null,
    { ...valid, audit: { error: 'registry error' } },
    { ...valid, audit: { ...valid.audit, totals: { ...severityCounts, high: 1 } } },
    { ...valid, audit: { ...valid.audit, processExitCode: 2 } },
    { ...valid, audit: { ...valid.audit, status: 'passed', processExitCode: 1 } },
    { ...valid, runId: `${runId}-old` },
    { ...valid, lockfileSha256: 'c'.repeat(64) },
    { ...valid, completedAt: 'not-a-date' },
    { ...valid, completedAt: '2026-10-01T00:00:00.000Z' },
    { ...valid, registry: 'https://registry.npmjs.com/' },
    { ...valid, licenses: { packagesScanned: 0, packagesWithUndeclaredLicense: 0, entries: [] } },
  ]
  for (const evidence of cases) assert.notEqual(evaluateAuditEvidence(evidence, { runId, lockfileSha256: lockHash, runStartedAt: startedAt, now: Date.parse(completedAt) }).status, 'passed')
})

test('gzip contract checks exact boundaries, absent data, malformed data and method disagreement', () => {
  const base = { initialFiles: ['assets/app.js'], deferredGzipLevel9Bytes: 74_999 }
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: 154.84 }).initial.status, 'passed')
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: 154.85, deferredGzipLevel9Bytes: 75_000 }).initial.status, 'passed')
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: 154.86 }).initial.status, 'failed')
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: 1, deferredGzipLevel9Bytes: 75_001 }).deferred.status, 'failed')
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: null }).initial.status, 'blocked')
  assert.equal(evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: Number.NaN }).initial.status, 'blocked')
  assert.equal(evaluateBundleBudgets({ ...base, initialFiles: [], viteInitialGraphGzipKB: 1 }).initial.status, 'blocked')
  assert.equal(evaluateBundleBudgets({ ...base, deferredGzipLevel9Bytes: null }).deferred.status, 'blocked')
  const disagreement = evaluateBundleBudgets({ ...base, viteInitialGraphGzipKB: 160, deferredGzipLevel9Bytes: 1 })
  assert.equal(disagreement.initial.status, 'failed')
  assert.equal(disagreement.deferred.status, 'passed')
  const rows = parseViteGzipRows('dist/assets/index.js 123.45 kB │ gzip: 40.10 kB\ndist/assets/chunk.js 5.00 kB │ gzip: 1.25 kB')
  assert.equal(rows?.get('assets/index.js')?.gzipKB, 40.1)
  assert.equal(parseViteGzipRows('invalid Vite output'), null)
  assert.deepEqual(initialJavaScriptFiles('<script type="module" crossorigin src="/assets/index.js"></script><link rel="modulepreload" href="/assets/chunk.js">'), ['assets/chunk.js', 'assets/index.js'])
  assert.equal(initialJavaScriptFiles('<script type="module"></script>'), null)
  assert.equal(normalizeDistAsset('/assets/../private.js'), 'private.js')
})

test('online npm audit transport timeout remains BLOCKED and never accepts missing metadata', async (t) => {
  const { root } = await makeTestRoot(t)
  const execute = async (_command, args) => {
    if (args[0] === '--version') return { stdout: '11.19.1\n' }
    const error = new Error('synthetic network timeout')
    error.code = 'ETIMEDOUT'
    error.stdout = ''
    throw error
  }
  const outputPath = join(root, '.qa-artifacts', 'runs', 'audit-timeout.json')
  const timeout = await runOnlineAudit({ root, outputPath, runId, commit, exec: execute })
  assert.equal(timeout.status, 'blocked')
  assert.match(timeout.evidence.audit.error, /ETIMEDOUT/u)
  assert.equal(timeout.evidence.executed, true)
  assert.equal(timeout.evidence.runId, runId)
})

test('Playwright validates all engines, identity, statuses and only documented skips', () => {
  assert.equal(validatePlaywrightEvidence(browserResults(), { runId, commit }).passed, true)
  for (const results of [browserResults({ missingEngine: 'webkit' }), browserResults({ failed: true }), browserResults({ wrongRunId: true }), browserResults({ extraSkip: true }), { config: { metadata: { qaRunId: runId, commit } }, suites: [] }]) {
    assert.equal(validatePlaywrightEvidence(results, { runId, commit }).passed, false)
  }
})

test('stress and privacy evidence reject missing, stale, partial and incorrect observations', () => {
  assert.equal(validateStressEvidence(validStress(), { runId, commit, engine: 'chromium' }).passed, true)
  const reduced = validStress()
  reduced.repeated4096.pop()
  assert.equal(validateStressEvidence(reduced, { runId, commit, engine: 'chromium' }).passed, false)
  const stale = validStress('firefox')
  stale.runId = `${runId}-old`
  assert.equal(validateStressEvidence(stale, { runId, commit, engine: 'firefox' }).passed, false)
  const privacy = validPrivacy()
  assert.equal(validatePrivacyEvidence(privacy, { runId }).passed, true)
  assert.equal(validatePrivacyEvidence({ ...privacy, webkit: undefined }, { runId }).passed, false)
  assert.equal(validatePrivacyEvidence({ ...privacy, chromium: { ...privacy.chromium, localStorage: ['payload'] } }, { runId }).passed, false)
  assert.equal(validatePrivacyEvidence({ ...privacy, firefox: { ...privacy.firefox, externalRequestCount: 1 } }, { runId }).passed, false)
})

test('evidence hashes reject absent files, tampering, duplicate paths and path escapes', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'qrqa-hashes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, 'evidence.json'), '{"ok":true}\n')
  const valid = [{ path: 'evidence.json', bytes: 12, sha256: await sha256File(join(root, 'evidence.json')) }]
  assert.equal((await verifyEvidenceHashes(root, valid)).passed, true)
  assert.equal((await verifyEvidenceHashes(root, [])).passed, false)
  assert.equal((await verifyEvidenceHashes(root, [{ ...valid[0], sha256: '0'.repeat(64) }])).passed, false)
  assert.equal((await verifyEvidenceHashes(root, [valid[0], valid[0]])).passed, false)
  assert.equal((await verifyEvidenceHashes(root, [{ ...valid[0], path: '../outside' }])).passed, false)
  await symlink(join(root, 'evidence.json'), join(root, 'linked.json'))
  assert.equal((await verifyEvidenceHashes(root, [{ ...valid[0], path: 'linked.json' }])).passed, false)
  await writeFile(join(root, 'evidence.json'), 'tampered')
  assert.equal((await verifyEvidenceHashes(root, valid)).passed, false)
})

test('process runner propagates nonzero, missing binary, timeout and abort exactly once', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'qrqa-process-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const failed = await runProcess(process.execPath, ['-e', 'process.exit(7)'], { timeoutMs: 5_000, logPath: join(root, 'failed.log') })
  assert.equal(failed.status, 'failed')
  assert.equal(failed.exitCode, 7)
  const missing = await runProcess(join(root, 'absent-binary'), [], { timeoutMs: 5_000 })
  assert.equal(missing.status, 'blocked')
  const timedOut = await runProcess(process.execPath, ['-e', 'setTimeout(()=>{},1000)'], { timeoutMs: 25 })
  assert.equal(timedOut.status, 'timed-out')
  const controller = new AbortController()
  const abortedPromise = runProcess(process.execPath, ['-e', 'setTimeout(()=>{},1000)'], { timeoutMs: 5_000, signal: controller.signal })
  setTimeout(() => controller.abort(), 20)
  const aborted = await abortedPromise
  assert.equal(aborted.status, 'aborted')
  const success = await runProcess(process.execPath, ['--version'], { timeoutMs: 5_000 })
  assert.equal(success.status, 'passed')
  assert.ok(success.durationMs >= 0)
})

test('Docker contract fails closed for nonzero steps, teardown, empty coverage, audit and budgets', () => {
  const result = evaluateRunContract({
    run: { runId, commit, packageLockSha256: lockHash, startedAt, endedAt: completedAt, steps: [], environment: {} },
    docker: { runId, commit, steps: { teardown: { status: 'failed', exitCode: 1 } }, compose: { resourcesStillRunning: true } },
    audit: null, playwright: null, stressByEngine: {}, privacy: {}, manifest: {}, diffCheck: { status: 'failed', exitCode: 1, output: 'whitespace' },
  })
  assert.equal(result.passed, false)
  assert.ok(result.reasons.some((item) => item.reason.includes('teardown')))
  assert.ok(result.reasons.some((item) => item.reason.includes('audit') || item.reason.includes('Audit')))
  assert.equal(result.gates.find((item) => item.criterion === 'CA-005-02')?.status, 'BLOCKED')
  assert.equal(result.gates.find((item) => item.criterion === 'CA-005-10')?.status, 'BLOCKED')
  assert.equal(result.gateSummary.waiverApproved, 0)
})

test('complete synthetic contract succeeds while physical gates remain BLOCKED', () => {
  const fixture = validContractFixture()
  const result = evaluateRunContract(fixture)
  assert.equal(result.passed, true, JSON.stringify(result.reasons))
  assert.equal(result.gates.find((item) => item.criterion === 'CA-005-02')?.status, 'BLOCKED')
  assert.equal(result.gates.find((item) => item.criterion === 'CA-005-10')?.status, 'BLOCKED')
  assert.equal(result.gateSummary.waiverApproved, 0)
})

test('report model requires persisted evidence-hash verification and reflects its result', () => {
  const fixture = validContractFixture()
  fixture.docker.gitDiffCheck = fixture.diffCheck
  const build = () => createModel({
    run: fixture.run,
    docker: fixture.docker,
    audit: fixture.audit,
    manifest: fixture.manifest,
    playwright: fixture.playwright,
    stress: fixture.stressByEngine,
    privacy: fixture.privacy,
    artifactFiles: [],
  })

  assert.equal(build().contract.status, 'passed')
  delete fixture.docker.steps.evidenceHashVerification
  const missing = build()
  assert.equal(missing.contract.status, 'blocked')
  assert.ok(missing.contract.reasons.some((reason) => reason.reason.includes('evidenceHashVerification')))

  fixture.docker.steps.evidenceHashVerification = { status: 'failed', exitCode: 1 }
  const failed = build()
  assert.equal(failed.contract.status, 'failed')
  assert.ok(failed.contract.reasons.some((reason) => reason.reason.includes('evidenceHashVerification')))
})

test('blocked second orchestration preserves historical PASS and still writes a partial report', async (t) => {
  const { root } = await makeTestRoot(t)
  await mkdir(join(root, '.qa-artifacts', 'runs', 'qa-20261129t215959000z-abcdef012345'), { recursive: true })
  const historyPath = join(root, '.qa-artifacts', 'runs', 'qa-20261129t215959000z-abcdef012345', 'run.json')
  const oldRunId = 'qa-20261129t215959000z-abcdef012345'
  const oldCommit = 'f'.repeat(40)
  const oldValidation = evaluateRunContract(validContractFixture(oldRunId, oldCommit))
  assert.equal(oldValidation.status, 'passed')
  const history = JSON.stringify({ runId: oldRunId, status: oldValidation.status, contract: oldValidation, steps: REQUIRED_STEPS.map((id) => ({ id, status: 'passed', exitCode: 0 })) })
  await writeFile(historyPath, history)
  await writeFile(join(root, 'package-lock.json'), '{"name":"qa-test","lockfileVersion":3,"packages":{}}\n')
  const result = await executeDockerQa({
    root,
    runId: 'qa-20261129t220100000z-998877665544',
    execute: async (_command, args) => args[0] === '--test'
      ? { status: 'passed', exitCode: 0, output: 'negative harness suite passed', logPath: null }
      : { status: 'blocked', exitCode: 1, output: 'Docker daemon unavailable', logPath: null },
    audit: blockedAuditStub(),
  })
  assert.equal(result.exitCode, 1)
  assert.notEqual(result.status, 'passed')
  assert.notEqual(result.runId, 'qa-20261129t215959000z-abcdef012345')
  assert.equal(await readFile(historyPath, 'utf8'), history)
  const partial = JSON.parse(await readFile(join(result.runDirectory, 'reports', 'report.json'), 'utf8'))
  assert.notEqual(partial.contract.status, 'passed')
  assert.equal(partial.run.runId, result.runId)
  assert.notDeepEqual(partial.run.steps, JSON.parse(history).steps)
  assert.ok(partial.manifest.evidence.every((item) => !item.path.includes(oldRunId)))
  assert.equal(partial.run.environment.workingTreeDirtyAtStart, 'unknown')
  assert.equal(result.docker.steps.negativeHarnessTests.log, `logs/${HOST_HARNESS_PREFLIGHT_LOG}`)
  assert.notEqual(result.docker.steps.negativeHarnessTests.log, 'logs/negative-harness-tests.log')
  const persistedDocker = JSON.parse(await readFile(join(result.runDirectory, 'docker-execution.json'), 'utf8'))
  assert.deepEqual(persistedDocker.steps.evidenceHashVerification, result.docker.steps.evidenceHashVerification)
  assert.equal(partial.commands.find((item) => item.id === 'evidenceHashVerification')?.status, persistedDocker.steps.evidenceHashVerification.status)
  assert.ok(await readFile(join(result.runDirectory, 'portable-review', 'index.html'), 'utf8'))
})

test('build, missing QA run record, report generation and teardown failures always return nonzero', async (t) => {
  const scenarios = [
    { name: 'build', build: 'failed', expected: 'failed' },
    { name: 'QA image build', build: 'passed', qaImageBuild: 'failed', expected: 'failed' },
    { name: 'QA missing run record', build: 'passed', qa: 'passed', expected: 'blocked' },
    { name: 'teardown', build: 'passed', qa: 'passed', down: 'failed', expected: 'failed' },
  ]
  for (const [index, scenario] of scenarios.entries()) {
    const { root, sha } = await makeTestRoot(t)
    const id = `qa-20261129t220200000z-${String(index + 1).padStart(12, '0')}`
    const result = await executeDockerQa({ root, runId: id, execute: dockerStub({ ...scenario, runId: id, commit: sha }), audit: blockedAuditStub() })
    assert.equal(result.exitCode, 1, `${scenario.name} must return nonzero`)
    assert.equal(result.status, scenario.expected, `${scenario.name} must retain its failure category: ${JSON.stringify(result.contract.reasons)}`)
    if (scenario.name === 'QA missing run record') {
      assert.ok(result.contract.reasons.some((reason) => reason.reason.includes('Run IDs') || reason.reason.includes('Run ID')))
      assert.equal(result.docker.steps.qaRun.exitCode, 0)
      assert.equal(await (await import('node:fs/promises')).stat(join(result.runDirectory, 'run.json')).then(() => true).catch(() => false), true)
      assert.equal(JSON.parse(await readFile(join(result.runDirectory, 'run.json'), 'utf8')).browsers?.chromium, undefined)
    }
    if (scenario.name === 'QA image build') assert.equal(result.docker.steps.qaImageBuild.status, 'failed')
    if (scenario.name === 'teardown') assert.equal(result.docker.steps.teardown.status, 'failed')
  }
  const { root } = await makeTestRoot(t)
  const reportFailure = await executeDockerQa({
    root,
    runId: 'qa-20261129t220300000z-123456789abc',
    execute: async (_command, args) => args[0] === '--test'
      ? { status: 'passed', exitCode: 0, output: 'negative tests passed', logPath: null }
      : { status: 'blocked', exitCode: 1, output: '', logPath: null },
    audit: blockedAuditStub(),
    report: async () => { throw new Error('synthetic report failure') },
  })
  assert.equal(reportFailure.exitCode, 1)
  assert.equal(reportFailure.docker.reportGeneration.status, 'failed')
})

test('host audit digest and immutable runner manifest reject container mutation', async (t) => {
  for (const tamper of ['audit', 'manifest']) {
    const { root } = await makeTestRoot(t)
    const id = tamper === 'audit' ? 'qa-20261129t220400000z-aaaaaaaaaaaa' : 'qa-20261129t220500000z-bbbbbbbbbbbb'
    const baseDocker = dockerStub({ runId: id, commit: 'unknown' })
    const result = await executeDockerQa({
      root,
      runId: id,
      execute: async (command, args, options) => {
        if (command === process.execPath) return { status: 'passed', exitCode: 0, output: 'negative tests passed', logPath: null }
        if (args[0] === 'compose' && args.includes('run')) {
          if (tamper === 'audit') await writeFile(join(root, '.qa-artifacts', 'runs', id, 'audit.json'), '{"runId":"tampered"}\\n')
          if (tamper === 'manifest') {
            const manifestPath = join(root, '.qa-artifacts', 'runs', id, 'run-manifest.json')
            const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
            manifest.commit = 'f'.repeat(40)
            await writeFile(manifestPath, JSON.stringify(manifest))
          }
        }
        return baseDocker(command, args, options)
      },
      audit: blockedAuditStub(),
    })
    assert.equal(result.exitCode, 1)
    if (tamper === 'audit') assert.equal(result.docker.steps.auditEvidenceIntegrity.status, 'failed')
    if (tamper === 'manifest') assert.equal(result.docker.steps.runnerManifestIntegrity.status, 'failed')
    assert.notEqual(result.status, 'passed')
  }
})

test('portable package sanitizes identity strings, remains self-contained and preserves metrics/status values', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'qrqa-portable-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const model = {
    run: { runId, commit, status: 'failed', startedAt, endedAt: completedAt, fatalError: '/Users/example/private.log /var/folders/person/private.log 10.0.0.1 user@example.invalid npm_123456789012345678901234', environment: { host: { platform: 'linux', architecture: 'arm64' }, node: 'v24.22.3', npm: '11.19.1' } },
    contract: { status: 'failed', reasons: [{ status: 'failed', reason: '/Users/example/private.log' }] }, commands: [], browsers: { chromium: { version: '1', availability: 'available', total: 1, passed: 1, failed: 0, skipped: 0 }, firefox: { version: null, availability: 'blocked', total: 0, passed: 0, failed: 0, skipped: 0 }, webkit: { version: null, availability: 'blocked', total: 0, passed: 0, failed: 0, skipped: 0 } }, browserTests: { total: 1, tests: [] },
    bundle: { initial: { entryViteGzipKB: 1, graphViteGzipKB: 155, zlibLevel9InformationalBytes: 900 }, deferred: { gzipLevel9Bytes: 100 }, budgets: { initial: { status: 'failed', limitKB: 154.85 }, deferred: { status: 'passed' } } },
    stress: { chromium: null, firefox: null, webkit: null }, security: { status: 'blocked', totals: null, registry: REGISTRY }, docker: { status: 'blocked', dockerServer: 'unavailable', composeVersion: 'unavailable', resources: 'not observed', appImage: null, qaImage: null, compose: {}, blocker: 'not available', reportGeneration: 'passed', portableReport: 'passed' },
    gates: [{ criterion: 'CA-005-02', status: 'BLOCKED', owner: 'Product Owner', evidence: 'physical test', limitations: 'not run' }], gateSummary: { pass: 0, fail: 1, blocked: 11, waiverApproved: 0 }, privacy: { userContentUploaded: false, externalRequestsInStress: [] }, manifest: null, artifacts: [], limitations: ['offline'],
  }
  const originalMetrics = { initial: model.bundle.initial.graphViteGzipKB, status: model.contract.status, gates: model.gates.map((item) => item.status) }
  const sanitized = sanitizePortableValue(model)
  assert.equal(sanitized.bundle.initial.graphViteGzipKB, originalMetrics.initial)
  assert.equal(sanitized.contract.status, originalMetrics.status)
  assert.deepEqual(sanitized.gates.map((item) => item.status), originalMetrics.gates)
  assert.doesNotMatch(JSON.stringify(sanitized), /\/Users\/example/u)
  assert.doesNotMatch(JSON.stringify(sanitized), /\/var\/folders|10\.0\.0\.1|user@example|npm_123456/u)
  const artifactRoot = join(root, 'run')
  await mkdir(artifactRoot)
  const generated = await generatePortableReview({ model, artifactRoot, outputDirectory: join(artifactRoot, 'portable-review') })
  assert.equal(generated.status, 'passed')
  const html = await readFile(join(artifactRoot, 'portable-review', 'index.html'), 'utf8')
  assert.equal(inspectPortableHtml(html).passed, true)
  assert.doesNotMatch(html, /<script[^>]+src=/iu)
  assert.doesNotMatch(html, /\/Users\/example/u)
  assert.match(html, /155\.00 kB/u)
  assert.match(await readFile(join(artifactRoot, 'portable-review', 'SHA256SUMS'), 'utf8'), /index\.html/u)
})
