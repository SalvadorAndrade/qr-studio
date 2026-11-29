import { mkdir, readFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import { measureCgroupSession } from './cgroup.mjs'
import { measureProductionBundle } from './bundle-contract.mjs'
import { evaluateAuditEvidence } from './audit-contract.mjs'
import { validatePlaywrightEvidence, validatePrivacyEvidence, validateStressEvidence } from './harness-contract.mjs'
import { hashDirectory, sha256File, writeJsonAtomic } from './run-identity.mjs'
import { runProcess } from './process-runner.mjs'

const artifactsRoot = resolve(process.env.QA_ARTIFACTS_DIR ?? '.qa-artifacts')
const runId = process.env.QA_RUN_ID ?? ''
const startedAt = process.env.QA_RUN_STARTED_AT ?? new Date().toISOString()
const commit = process.env.GIT_COMMIT ?? 'unknown'
const manifestPath = resolve(process.env.QA_RUN_MANIFEST ?? join(artifactsRoot, 'run-manifest.json'))
const auditPath = resolve(process.env.QA_AUDIT_PATH ?? join(artifactsRoot, 'audit.json'))
const logsDirectory = join(artifactsRoot, 'logs')
const testResultsDirectory = join(artifactsRoot, 'test-results')
const playwrightHtmlDirectory = join(artifactsRoot, 'playwright-html')
const steps = []
const memorySessions = []
let manifest = null
let fatalError = null

for (const directory of [logsDirectory, testResultsDirectory, playwrightHtmlDirectory, join(artifactsRoot, 'screenshots'), join(artifactsRoot, 'privacy'), join(artifactsRoot, 'stress')]) {
  await mkdir(directory, { recursive: true })
}

async function jsonFile(path) {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch { return null }
}

function safeName(value) {
  return String(value).replace(/[^a-z0-9_-]+/giu, '-').replace(/^-|-$/gu, '').toLowerCase()
}

async function runCommand(id, command, args, { timeoutMs = 10 * 60 * 1000, env = {} } = {}) {
  const logPath = join(logsDirectory, `${safeName(id)}.log`)
  const started = Date.now()
  const result = await runProcess(command, args, {
    cwd: process.cwd(),
    env: { ...process.env, QA_RUN_ID: runId, GIT_COMMIT: commit, QA_ARTIFACTS_DIR: artifactsRoot, PLAYWRIGHT_OUTPUT_DIR: testResultsDirectory, QA_JSON_REPORT: join(artifactsRoot, 'playwright-results.json'), QA_PLAYWRIGHT_HTML_DIR: playwrightHtmlDirectory, QA_REPORT_ARTIFACTS: '1', ...env },
    timeoutMs,
    logPath,
  })
  const item = { id, command: result.command, status: result.status, exitCode: result.exitCode, signal: result.signal, timedOut: result.timedOut, aborted: result.aborted, durationMs: Date.now() - started, log: relative(artifactsRoot, logPath).split('\\').join('/') }
  steps.push(item)
  return { ...result, ...item, output: result.output }
}

async function npmVersion() {
  const version = await runCommand('npm-version', 'npm', ['--version'], { timeoutMs: 30_000 })
  version.version = version.status === 'passed' ? version.output.trim() : null
  if (version.status === 'passed') version.status = /^11\.\d+\.\d+/u.test(version.version) ? 'passed' : 'failed'
  steps[steps.length - 1] = { ...version, output: undefined, version: version.version }
  return version.version
}

async function browserVersions() {
  const { chromium, firefox, webkit } = await import('@playwright/test')
  const versions = {}
  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    let browser
    try {
      browser = await engine.launch({ headless: true })
      versions[name] = { status: 'available', version: browser.version() }
    } catch (error) {
      versions[name] = { status: 'blocked', error: error instanceof Error ? error.name : 'UnknownError' }
    } finally {
      await browser?.close().catch(() => undefined)
    }
  }
  return versions
}

async function verifyServedBuild(distDirectory) {
  const baseUrl = process.env.PLAYWRIGHT_BASE_URL
  const response = await fetch(new URL('/__qa/manifest', baseUrl), { signal: AbortSignal.timeout(15_000) })
  const served = await response.json().catch(() => null)
  const qaDist = await hashDirectory(distDirectory)
  const sameFiles = Array.isArray(served?.files)
    && JSON.stringify(served.files) === JSON.stringify(qaDist.files)
  return {
    status: response.ok && served?.runId === runId && served?.commit === commit && served?.distSha256 === qaDist.sha256 && sameFiles ? 'passed' : 'failed',
    httpStatus: response.status,
    appRunId: response.headers.get('x-qrstudio-run-id'),
    appRevision: response.headers.get('x-qrstudio-revision'),
    servedDistSha256: served?.distSha256 ?? null,
    qaDistSha256: qaDist.sha256,
    files: qaDist.files,
  }
}

async function main() {
  let browsers = {}
  let bundle = null
  let audit = await jsonFile(auditPath)
  let privacy = {}
  try {
    manifest = await jsonFile(manifestPath)
    if (!runId || !manifest || manifest.runId !== runId || manifest.commit !== commit) {
      fatalError = 'Run manifest missing or identity mismatch.'
      steps.push({ id: 'manifest-identity', command: 'read run-manifest.json', status: 'blocked', exitCode: null, reason: 'Run ID or commit mismatch.' })
      return await finalize()
    }
    const currentLockHash = await sha256File(join(process.cwd(), 'package-lock.json'))
    if (manifest.packageLockSha256 !== currentLockHash) {
      fatalError = 'Lockfile hash does not match the run manifest.'
      steps.push({ id: 'lockfile-integrity', command: 'sha256 package-lock.json', status: 'failed', exitCode: 1 })
      return await finalize()
    }
    steps.push({ id: 'manifest-identity', command: 'read run-manifest.json', status: 'passed', exitCode: 0 })
    steps.push({ id: 'lockfile-integrity', command: 'sha256 package-lock.json', status: 'passed', exitCode: 0 })

    if (process.env.QR_QA_NPM_CI === 'completed') steps.push({ id: 'npm-ci-lockfile', command: 'Dockerfile.qa npm ci', status: 'passed', exitCode: 0 })
    else steps.push({ id: 'npm-ci-lockfile', command: 'npm ci (required before direct QA runner use)', status: 'blocked', exitCode: null })
    const npm = await npmVersion()
    const npmCi = steps.find((step) => step.id === 'npm-ci-lockfile')
    const installed = await runCommand('installed-dependency-tree', 'npm', ['ls', '--depth=0'], { timeoutMs: 120_000 })
    const negativeHarness = await runCommand('negative-harness-tests', 'npm', ['run', 'test:qa-harness'], { timeoutMs: 180_000 })
    const auditResult = evaluateAuditEvidence(audit, { runId, lockfileSha256: currentLockHash, runStartedAt: startedAt, now: Date.now() })
    steps.push({ id: 'online-dependency-audit', command: 'host npm audit evidence mounted read-only for this run', status: auditResult.passed ? 'passed' : auditResult.status === 'findings' ? 'failed' : 'blocked', exitCode: auditResult.passed ? 0 : 1, reasons: auditResult.reasons })

    browsers = await browserVersions()
    for (const engine of Object.keys(browsers)) steps.push({ id: `browser-${engine}`, command: `Playwright launch ${engine}`, status: browsers[engine].status === 'available' ? 'passed' : 'blocked', exitCode: browsers[engine].status === 'available' ? 0 : null })

    const lint = await runCommand('lint', 'npm', ['run', 'lint'], { timeoutMs: 180_000 })
    const typecheck = await runCommand('typecheck', 'npm', ['run', 'typecheck'], { timeoutMs: 180_000 })
    const unit = await runCommand('unit-tests', 'npm', ['test'], { timeoutMs: 300_000 })
    const build = await runCommand('production-build', 'npm', ['run', 'build'], { timeoutMs: 600_000, env: { NODE_ENV: 'production' } })
    if (build.status === 'passed') {
      const log = await readFile(build.logPath, 'utf8').catch(() => '')
      bundle = await measureProductionBundle(join(process.cwd(), 'dist'), log)
      const budgetsPass = bundle.budgets.initial.status === 'passed' && bundle.budgets.deferred.status === 'passed'
      steps.push({ id: 'budget-verification', command: 'Vite initial gzip and deferred zlib gzip level 9', status: budgetsPass ? 'passed' : bundle.budgets.initial.status === 'failed' || bundle.budgets.deferred.status === 'failed' ? 'failed' : 'blocked', exitCode: budgetsPass ? 0 : 1 })
      const served = await verifyServedBuild(join(process.cwd(), 'dist')).catch((error) => ({ status: 'failed', error: error instanceof Error ? error.name : 'UnknownError', appRunId: null, appRevision: null, servedDistSha256: null, qaDistSha256: null, files: [] }))
      manifest.dist = { qaSha256: served.qaDistSha256, appSha256: served.servedDistSha256, files: served.files }
      manifest.appRevision = served.appRevision
      manifest.appRunId = served.appRunId
      await writeJsonAtomic(manifestPath, manifest)
      steps.push({ id: 'served-build-integrity', command: 'GET /__qa/manifest; compare app image dist with QA build tree', status: served.status, exitCode: served.status === 'passed' ? 0 : 1, appRunId: served.appRunId, appRevision: served.appRevision, servedDistSha256: served.servedDistSha256, qaDistSha256: served.qaDistSha256, fileCount: served.files.length })
    } else {
      steps.push({ id: 'budget-verification', command: 'Vite initial gzip and deferred zlib gzip level 9', status: 'blocked', exitCode: null })
      steps.push({ id: 'served-build-integrity', command: 'GET /__qa/manifest; compare app image dist with QA build tree', status: 'blocked', exitCode: null })
    }

    const e2e = await runCommand('e2e-three-engines', 'npx', ['playwright', 'test', '--grep-invert', '@stress'], { timeoutMs: 90 * 60 * 1000 })
    const playwrightResults = await jsonFile(join(artifactsRoot, 'playwright-results.json'))
    const playwrightValidation = validatePlaywrightEvidence(playwrightResults, { runId, commit })
    steps.push({ id: 'e2e-evidence-validation', command: 'validate engine coverage, result statuses, skips and Run ID', status: playwrightValidation.passed ? 'passed' : 'failed', exitCode: playwrightValidation.passed ? 0 : 1, reasons: playwrightValidation.reasons })

    const sampleMs = Number(process.env.QA_MEMORY_SAMPLE_MS ?? 100)
    const baselineSeconds = Number(process.env.QA_BASELINE_SECONDS ?? 10)
    const recoverySeconds = Number(process.env.QA_RECOVERY_SECONDS ?? 60)
    for (const project of ['chromium', 'firefox', 'webkit']) {
      const stressReport = join(artifactsRoot, `stress-playwright-${project}.json`)
      const session = await measureCgroupSession(
        async () => {
          const command = await runCommand(`stress-${project}`, 'npx', ['playwright', 'test', 'tests/e2e/stress.spec.ts', '--project', project], {
          timeoutMs: 20 * 60 * 1000,
          env: { QA_STRESS_RUN: '1', QA_JSON_REPORT: stressReport },
          })
          return { id: command.id, status: command.status, exitCode: command.exitCode, durationMs: command.durationMs, log: command.log }
        },
        { sampleMs, baselineSeconds, recoverySeconds },
      )
      const stress = await jsonFile(join(artifactsRoot, 'stress', `${project}.json`))
      const validation = validateStressEvidence(stress, { runId, commit, engine: project })
      const stepId = `stress-${project}-evidence-validation`
      steps.push({ id: stepId, command: 'validate per-engine export, cancel/retry, in-flight, dense and privacy evidence', status: validation.passed ? 'passed' : 'failed', exitCode: validation.passed ? 0 : 1, reasons: validation.reasons })
      memorySessions.push({ project, ...session, stress })
    }

    for (const engine of ['chromium', 'firefox', 'webkit']) privacy[engine] = await jsonFile(join(artifactsRoot, 'privacy', `${engine}.json`))
    const privacyValidation = validatePrivacyEvidence(privacy, { runId })
    steps.push({ id: 'privacy-evidence', command: 'validate per-engine requests, persistent storage and browser API observations', status: privacyValidation.passed ? 'passed' : 'blocked', exitCode: privacyValidation.passed ? 0 : 1, reasons: privacyValidation.reasons })

    if (!npmCi || npmCi.status !== 'passed' || !npm || installed.status !== 'passed' || negativeHarness.status !== 'passed' || lint.status !== 'passed' || typecheck.status !== 'passed' || unit.status !== 'passed') fatalError ??= 'One or more required installation or code-quality commands did not pass.'
    if (e2e.status !== 'passed' || !playwrightValidation.passed || memorySessions.some((session) => session.command?.status !== 'passed') || !privacyValidation.passed) fatalError ??= 'Browser, stress or privacy evidence failed or is incomplete.'
    if (!auditResult.passed) fatalError ??= auditResult.status === 'findings' ? 'Online audit reported unresolved vulnerabilities.' : 'Online audit evidence is invalid or unavailable.'
    if (bundle?.budgets?.initial?.status !== 'passed' || bundle?.budgets?.deferred?.status !== 'passed') fatalError ??= 'Required bundle measurement is absent or exceeds an approved budget.'
    if (steps.some((step) => step.status === 'failed' || step.status === 'blocked' || step.status === 'timed-out' || step.status === 'aborted')) fatalError ??= 'At least one required QA step did not pass.'
  } catch (error) {
    fatalError = error instanceof Error ? error.name : 'UnknownError'
  }
  return finalize({ audit, browsers, bundle, privacy })
}

async function finalize({ audit: providedAudit, browsers = {}, bundle = null, privacy = {} } = {}) {
  const endedAt = new Date().toISOString()
  const lockHash = await sha256File(join(process.cwd(), 'package-lock.json')).catch(() => null)
  const audit = providedAudit ?? await jsonFile(auditPath)
  const run = {
    schemaVersion: 2,
    runId,
    status: fatalError ? 'failed' : 'pending-orchestrator',
    startedAt,
    endedAt,
    commit,
    fatalError,
    packageLockSha256: lockHash,
    environment: {
      host: { platform: os.platform(), release: os.release(), architecture: os.arch(), cpusVisible: os.cpus().length, memoryVisibleBytes: os.totalmem(), memoryScope: 'QA container process-visible system memory; actual cgroup limit reported per stress session' },
      containerOsRelease: await readFile('/etc/os-release', 'utf8').then((content) => content.split('\n').find((line) => line.startsWith('PRETTY_NAME='))?.slice(12, -1) ?? null).catch(() => null),
      node: process.version,
      npm: process.env.npm_config_user_agent?.split(' ')[0]?.replace(/^npm\//u, '') ?? null,
      playwright: (await jsonFile(join(process.cwd(), 'node_modules/@playwright/test/package.json')))?.version ?? null,
      runId,
      commit,
      workingTreeDirtyAtStart: manifest?.workspace?.clean === true ? false : manifest?.workspace?.clean === false ? true : 'unknown',
      appRevisionHeader: manifest?.appRevision ?? null,
      appRunId: manifest?.appRunId ?? null,
      servedDistSha256: manifest?.dist?.appSha256 ?? null,
      qaDistSha256: manifest?.dist?.qaSha256 ?? null,
      composeMode: process.env.QA_COMPOSE === '1',
      baseUrl: process.env.PLAYWRIGHT_BASE_URL ?? null,
      limits: { appMemory: process.env.APP_MEMORY_LIMIT ?? null, appCpus: process.env.APP_CPUS ?? null, qaMemory: process.env.QA_MEMORY_LIMIT ?? null, qaCpus: process.env.QA_CPUS ?? null, qaShm: process.env.QA_SHM_SIZE ?? null },
    },
    browsers,
    bundle,
    dependencyAudit: audit ?? { audit: { status: 'blocked', error: 'Audit evidence is absent.' } },
    steps,
    memorySessions,
    paths: { playwrightJson: 'playwright-results.json', playwrightHtml: 'playwright-html', testResults: 'test-results', screenshots: 'screenshots', logs: 'logs', privacy: 'privacy', stress: 'stress' },
    privacy: { onlineAuditOnly: true, applicationRunsIsolated: true, userContentUploaded: false, externalRequestsInStress: memorySessions.map((entry) => ({ project: entry.project, count: entry.stress?.externalRequestCount ?? null })), observations: privacy },
    physicalGates: ['CA-005-02', 'CA-005-03', 'CA-005-04', 'CA-005-06', 'CA-005-07', 'CA-005-10'].map((criterion) => ({ criterion, status: 'BLOCKED', reason: 'Physical evidence has not been submitted.' })),
  }
  await writeJsonAtomic(join(artifactsRoot, 'run.json'), run).catch((error) => {
    fatalError ??= error instanceof Error ? error.name : 'run-record-write-failed'
  })
  if (fatalError) process.exitCode = 1
  return run
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main()
}
