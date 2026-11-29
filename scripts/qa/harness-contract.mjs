import { evaluateAuditEvidence } from './audit-contract.mjs'

const ENGINES = ['chromium', 'firefox', 'webkit']
const ALLOWED_SKIP = 'captures the production editor at desktop and mobile sizes'
const REQUIRED_STEPS = [
  'npm-ci-lockfile', 'npm-version', 'installed-dependency-tree', 'online-dependency-audit',
  'negative-harness-tests', 'lint', 'typecheck', 'unit-tests', 'production-build', 'e2e-three-engines',
  'budget-verification', 'served-build-integrity', 'e2e-evidence-validation',
  'stress-chromium', 'stress-firefox', 'stress-webkit',
  'stress-chromium-evidence-validation', 'stress-firefox-evidence-validation', 'stress-webkit-evidence-validation',
  'privacy-evidence', 'git-diff-check',
]
const REQUIRED_EVIDENCE = [
  'audit.json', 'playwright-results.json',
  'privacy/chromium.json', 'privacy/firefox.json', 'privacy/webkit.json',
  'stress/chromium.json', 'stress/firefox.json', 'stress/webkit.json',
]

function record(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function addMissing(reasons, label, step) {
  if (!step) reasons.push({ status: 'blocked', reason: `${label} is missing, incomplete, or mismatched.` })
  else if (step.status !== 'passed' || step.exitCode !== 0) {
    const status = ['failed', 'timed-out', 'aborted'].includes(step.status) ? 'failed' : 'blocked'
    reasons.push({ status, reason: `${label} did not pass with exit 0.` })
  }
}

export function collectPlaywrightTests(suites, parentProject = 'unknown', rows = []) {
  if (!Array.isArray(suites)) return null
  for (const suite of suites) {
    const project = suite.projectName ?? suite.project?.name ?? parentProject
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const testProject = test.projectName ?? test.projectId ?? spec.projectName ?? project
        const results = Array.isArray(test.results) ? test.results : []
        const latest = results.at(-1)
        rows.push({ project: testProject, title: spec.title ?? test.title ?? 'unknown', status: latest?.status ?? test.outcome ?? test.status ?? 'unknown', durationMs: latest?.duration ?? null, resultCount: results.length })
      }
    }
    for (const test of suite.tests ?? []) {
      const results = Array.isArray(test.results) ? test.results : []
      const latest = results.at(-1)
      rows.push({ project, title: test.title ?? 'unknown', status: latest?.status ?? test.outcome ?? 'unknown', durationMs: latest?.duration ?? null, resultCount: results.length })
    }
    const nested = collectPlaywrightTests(suite.suites ?? [], project, rows)
    if (nested === null) return null
  }
  return rows
}

export function validatePlaywrightEvidence(results, { runId, commit, minTestsPerEngine = 33 } = {}) {
  const reasons = []
  if (!record(results) || !record(results.config) || !record(results.config.metadata)) {
    return { status: 'blocked', passed: false, reasons: ['Playwright JSON or run metadata is absent.'], summary: {} }
  }
  const wrongIdentity = results.config.metadata.qaRunId !== runId || results.config.metadata.commit !== commit
  if (wrongIdentity) reasons.push('Playwright run identity does not match the current run manifest.')
  const tests = collectPlaywrightTests(results.suites)
  if (!tests?.length) return { status: 'blocked', passed: false, reasons: [...reasons, 'Playwright results contain no test cases.'], summary: {} }
  const summary = {}
  for (const engine of ENGINES) {
    const engineTests = tests.filter((test) => test.project === engine)
    const skips = engineTests.filter((test) => test.status === 'skipped')
    const failures = engineTests.filter((test) => test.status !== 'passed' && test.status !== 'skipped')
    summary[engine] = { total: engineTests.length, passed: engineTests.filter((test) => test.status === 'passed').length, failed: failures.length, skipped: skips.length }
    if (engineTests.length < minTestsPerEngine) reasons.push(`Playwright ${engine} coverage is incomplete (${engineTests.length} < ${minTestsPerEngine}).`)
    if (failures.length) reasons.push(`Playwright ${engine} has ${failures.length} failed or unknown test result(s).`)
    if (skips.some((test) => test.title !== ALLOWED_SKIP) || skips.length > 1) reasons.push(`Playwright ${engine} has an unauthorized skip.`)
    if (engine !== 'chromium' && skips.length !== 1) reasons.push(`Playwright ${engine} must contain exactly the single documented duplicate-capture skip.`)
    if (engine === 'chromium' && skips.length !== 0) reasons.push('Playwright Chromium must not skip tests.')
  }
  if (tests.some((test) => !ENGINES.includes(test.project))) reasons.push('Playwright report includes an unknown project.')
  return { status: reasons.length ? wrongIdentity ? 'blocked' : 'failed' : 'passed', passed: reasons.length === 0, reasons, summary, tests }
}

export function validateStressEvidence(stress, { runId, commit, engine, required = { repeated: 10, cancelRetry: 5, changes: 5 } } = {}) {
  const reasons = []
  if (!record(stress)) return { status: 'blocked', passed: false, reasons: [`${engine} stress evidence is absent.`] }
  let failed = false
  if (stress.runId !== runId || stress.commit !== commit || stress.project !== engine) reasons.push(`${engine} stress run identity does not match.`)
  if (stress.status === 'failed' || (Array.isArray(stress.errors) && stress.errors.length > 0)) { reasons.push(`${engine} stress finished with errors.`); failed = true }
  else if (stress.status !== 'passed' || !Array.isArray(stress.errors)) reasons.push(`${engine} stress result or error list is absent.`)
  if (!Number.isInteger(stress.externalRequestCount)) reasons.push(`${engine} stress privacy request count is absent.`)
  else if (stress.externalRequestCount !== 0) { reasons.push(`${engine} stress observed external requests.`); failed = true }
  if (!Array.isArray(stress.repeated4096) || stress.repeated4096.length !== required.repeated) reasons.push(`${engine} lacks ${required.repeated} 4096 px download records.`)
  else if (stress.repeated4096.some((item) => item?.artifact?.decodedExactly !== true || item.artifact.width !== 4096 || item.artifact.height !== 4096)) { reasons.push(`${engine} has an incorrect 4096 px artifact.`); failed = true }
  if (!Array.isArray(stress.cancelRetry) || stress.cancelRetry.length !== required.cancelRetry) reasons.push(`${engine} lacks ${required.cancelRetry} cancel/retry records.`)
  else if (stress.cancelRetry.filter((item) => item?.canceled === true && item.retry?.artifact?.decodedExactly === true).length !== required.cancelRetry) { reasons.push(`${engine} has an ineffective cancel/retry result.`); failed = true }
  if (!Array.isArray(stress.inFlightChanges) || stress.inFlightChanges.length !== required.changes) reasons.push(`${engine} lacks ${required.changes} in-flight change records.`)
  else if (stress.inFlightChanges.filter((item) => item?.canceled === true && item.retry?.artifact?.decodedExactly === true).length !== required.changes) { reasons.push(`${engine} has an ineffective in-flight change result.`); failed = true }
  const resolutions = new Map((stress.resolutionExports ?? []).map((item) => [item.resolution, item.artifact?.decodedExactly === true]))
  for (const resolution of [512, 1024, 2048]) {
    if (!resolutions.has(resolution)) reasons.push(`${engine} lacks a ${resolution} px export record.`)
    else if (resolutions.get(resolution) !== true) { reasons.push(`${engine} ${resolution} px artifact failed verification.`); failed = true }
  }
  if (!stress.denseGuard) reasons.push(`${engine} dense fixture evidence is absent.`)
  else if (stress.denseGuard.resolution512Blocked !== true || stress.denseGuard.verification1024 !== true || stress.denseGuard.verification2048 !== true) { reasons.push(`${engine} dense fixture guard or 1024/2048 verification failed.`); failed = true }
  const wrongIdentity = stress.runId !== runId || stress.commit !== commit || stress.project !== engine
  const status = failed ? 'failed' : reasons.length ? 'blocked' : 'passed'
  return { status: wrongIdentity && status === 'failed' && !failed ? 'blocked' : status, passed: status === 'passed', reasons }
}

export function validatePrivacyEvidence(observations, { runId } = {}) {
  const reasons = []
  if (!record(observations)) return { status: 'blocked', passed: false, reasons: ['Privacy evidence map is absent.'] }
  let failed = false
  for (const engine of ENGINES) {
    const item = observations[engine]
    if (!record(item) || item.runId !== runId || item.project !== engine || item.requestsObserved !== true) {
      reasons.push(`${engine} privacy observation is missing or has another identity.`)
      continue
    }
    if (!Number.isInteger(item.externalRequestCount)) reasons.push(`${engine} external request count is absent.`)
    else if (item.externalRequestCount !== 0) { reasons.push(`${engine} observed external requests.`); failed = true }
    if (!Array.isArray(item.localStorage) || !Array.isArray(item.sessionStorage)) reasons.push(`${engine} browser storage evidence is absent.`)
    else if (item.localStorage.length !== 0 || item.sessionStorage.length !== 0) { reasons.push(`${engine} persistent browser storage was used.`); failed = true }
    if ([item.worker, item.offscreenCanvas, item.imageBitmap, item.download].some((value) => value === undefined)) reasons.push(`${engine} required browser API evidence is absent.`)
    else if (item.worker !== true || item.offscreenCanvas !== true || item.imageBitmap !== true || item.download !== true) { reasons.push(`${engine} required browser API check failed.`); failed = true }
  }
  if (Object.keys(observations).some((key) => !ENGINES.includes(key))) reasons.push('Privacy evidence contains an unexpected browser project.')
  const status = failed ? 'failed' : reasons.length ? 'blocked' : 'passed'
  return { status, passed: status === 'passed', reasons }
}

function commandStep(steps, id) {
  return Array.isArray(steps) ? steps.find((step) => step?.id === id) : null
}

export function evaluateRunContract({ run, docker, audit, playwright, stressByEngine, privacy, manifest, diffCheck, reportOutputs }) {
  const reasons = []
  if (!record(run)) return { status: 'blocked', passed: false, reasons: ['Run record is absent.'], gates: [] }
  const runId = run.runId
  const commit = run.commit

  if (!runId || docker?.runId !== runId || manifest?.runId !== runId || audit?.runId !== runId) reasons.push({ status: 'blocked', reason: 'Orchestrator, Compose, runner, audit and manifest Run IDs do not match.' })
  if (!commit || manifest?.commit !== commit || docker?.commit !== commit || run.environment?.appRevisionHeader !== commit) reasons.push({ status: 'blocked', reason: 'Runner, manifest, Docker and served app commit SHAs do not match.' })
  if (run.environment?.appRunId !== runId || manifest?.appRunId !== runId) reasons.push({ status: 'blocked', reason: 'Served app Run ID does not match the execution.' })
  if (run.environment?.workingTreeDirtyAtStart !== false || manifest?.workspace?.clean !== true) reasons.push({ status: 'blocked', reason: 'The audited checkout was not verified clean at run start.' })
  if (!manifest?.baseCommit || manifest.baseCommit !== diffCheck?.baseCommit) reasons.push({ status: 'blocked', reason: 'The base commit used for the committed-range diff check is missing or mismatched.' })
  if (!/^[a-f0-9]{64}$/u.test(manifest?.packageLockSha256 ?? '') || manifest.packageLockSha256 !== run.packageLockSha256) reasons.push({ status: 'blocked', reason: 'Lockfile SHA-256 evidence is missing or inconsistent.' })
  if (!/^[a-f0-9]{64}$/u.test(manifest?.auditSha256 ?? '')) reasons.push({ status: 'blocked', reason: 'Host-owned audit evidence SHA-256 is absent or malformed.' })
  if (!manifest?.appImageId || !manifest?.qaImageId || manifest.appImageId !== docker?.images?.app?.id || manifest.qaImageId !== docker?.images?.qa?.id) reasons.push({ status: 'blocked', reason: 'Docker image identities are missing or inconsistent.' })
  for (const kind of ['app', 'qa']) {
    const labels = docker?.images?.[kind]?.labels
    if (labels?.['com.qrstudio.qa.run-id'] !== runId || labels?.['org.opencontainers.image.revision'] !== commit) reasons.push({ status: 'blocked', reason: `Docker ${kind} image labels do not match the Run ID and commit.` })
  }
  if (!manifest?.dist?.appSha256 || !manifest?.dist?.qaSha256 || manifest.dist.appSha256 !== manifest.dist.qaSha256 || manifest.dist.appSha256 !== run.environment?.servedDistSha256 || manifest.dist.qaSha256 !== run.environment?.qaDistSha256) reasons.push({ status: 'blocked', reason: 'Served app and QA production build hashes do not match.' })
  if (docker?.compose?.privateNetworkConfigured !== true || docker?.compose?.publishedPortsConfigured !== false) reasons.push({ status: 'failed', reason: 'Compose network isolation or no-published-port assertion failed.' })
  if (docker?.compose?.resourcesStillRunning !== false) reasons.push({ status: 'failed', reason: 'Execution-owned Compose resources remain after teardown.' })

  for (const id of REQUIRED_STEPS) {
    const step = commandStep(run.steps, id)
    if (!step) reasons.push({ status: 'blocked', reason: `Required run step ${id} is absent.` })
    else if (step.status !== 'passed' || step.exitCode !== 0) reasons.push({ status: step.status === 'blocked' || step.status === 'not-run' ? 'blocked' : 'failed', reason: `Required run step ${id} did not pass with exit 0.` })
  }
  for (const [label, step] of Object.entries({ preflight: docker?.steps?.preflight, resources: docker?.steps?.resources, composeVersion: docker?.steps?.composeVersion, composeConfig: docker?.steps?.configuration, appBuild: docker?.steps?.appBuild, qaImageBuild: docker?.steps?.qaImageBuild, qaRun: docker?.steps?.qaRun, teardown: docker?.steps?.teardown, imageInspect: docker?.steps?.imageInspect, negativeHarnessTests: docker?.steps?.negativeHarnessTests, runnerManifestIntegrity: docker?.steps?.runnerManifestIntegrity, auditEvidenceIntegrity: docker?.steps?.auditEvidenceIntegrity, evidenceHashVerification: docker?.steps?.evidenceHashVerification })) {
    addMissing(reasons, `Docker ${label}`, step)
  }
  if (docker?.steps?.teardown?.status !== 'passed') reasons.push({ status: 'failed', reason: 'Docker teardown did not complete successfully.' })
  if (diffCheck?.status !== 'passed' || diffCheck?.exitCode !== 0 || diffCheck?.output !== '') reasons.push({ status: diffCheck?.status === 'blocked' ? 'blocked' : 'failed', reason: 'The committed-range git diff check is not a verified clean result.' })

  const auditResult = evaluateAuditEvidence(audit, {
    runId,
    lockfileSha256: manifest?.packageLockSha256,
    runStartedAt: run.startedAt,
    now: Date.parse(run.endedAt ?? '') || Date.now(),
  })
  if (!auditResult.passed) reasons.push({ status: auditResult.status === 'findings' ? 'failed' : 'blocked', reason: auditResult.reasons.join(' ') })

  const playwrightResult = validatePlaywrightEvidence(playwright, { runId, commit })
  if (!playwrightResult.passed) reasons.push(...playwrightResult.reasons.map((reason) => ({ status: playwrightResult.status === 'blocked' ? 'blocked' : 'failed', reason })))
  const stressResults = Object.fromEntries(['chromium', 'firefox', 'webkit'].map((engine) => [engine, validateStressEvidence(stressByEngine?.[engine], { runId, commit, engine })]))
  for (const result of Object.values(stressResults)) if (!result.passed) reasons.push(...result.reasons.map((reason) => ({ status: result.status === 'blocked' ? 'blocked' : 'failed', reason })))
  const privacyResult = validatePrivacyEvidence(privacy, { runId })
  if (!privacyResult.passed) reasons.push(...privacyResult.reasons.map((reason) => ({ status: privacyResult.status === 'failed' ? 'failed' : 'blocked', reason })))

  const bundle = run.bundle
  if (bundle?.budgets?.initial?.status !== 'passed') reasons.push({ status: bundle?.budgets?.initial?.status === 'failed' ? 'failed' : 'blocked', reason: 'Vite-reported initial JavaScript budget did not pass.' })
  if (bundle?.budgets?.deferred?.status !== 'passed') reasons.push({ status: bundle?.budgets?.deferred?.status === 'failed' ? 'failed' : 'blocked', reason: 'Deferred JavaScript zlib level 9 budget did not pass.' })

  for (const engine of ['chromium', 'firefox', 'webkit']) {
    const session = run.memorySessions?.find((item) => item.project === engine)
    if (!session || !['measured', 'measured-with-command-failure'].includes(session.status) || !Number.isSafeInteger(session.observed?.sampleCount) || session.observed.sampleCount < 1) {
      reasons.push({ status: 'blocked', reason: `${engine} cgroup memory observation is absent.` })
      continue
    }
    const events = session.afterRecovery?.events
    if (!record(events) || !Number.isInteger(events.oom) || !Number.isInteger(events.oom_kill) || events.oom !== 0 || events.oom_kill !== 0) reasons.push({ status: 'failed', reason: `${engine} OOM evidence is nonzero or absent.` })
  }

  if (!manifest?.evidenceVerification?.passed || !Array.isArray(manifest?.evidence) || REQUIRED_EVIDENCE.some((path) => !manifest.evidence.some((item) => item.path === path)) || manifest.evidence.some((item) => !item.path || !/^[a-f0-9]{64}$/u.test(item.sha256 ?? '') || !Number.isSafeInteger(item.bytes) || item.bytes < 1)) reasons.push({ status: 'blocked', reason: 'Required main evidence hashes are missing, malformed or were not verified against this run directory.' })
  if (reportOutputs !== undefined && (!Array.isArray(reportOutputs) || !['index.html', 'report.json', 'summary.md'].every((name) => reportOutputs.some((file) => file.name === name && Number.isSafeInteger(file.bytes) && file.bytes > 0 && /^[a-f0-9]{64}$/u.test(file.sha256 ?? ''))))) reasons.push({ status: 'blocked', reason: 'HTML, JSON and Markdown reports are incomplete or unhashed.' })

  const failed = reasons.some((item) => item.status === 'failed')
  const status = failed ? 'failed' : reasons.length ? 'blocked' : 'passed'
  const gates = buildGates({ passed: status === 'passed', reasons, bundle, run, docker })
  return { status, passed: status === 'passed', reasons, gates, gateSummary: { pass: gates.filter((item) => item.status === 'PASS').length, fail: gates.filter((item) => item.status === 'FAIL').length, blocked: gates.filter((item) => item.status === 'BLOCKED').length, waiverApproved: 0 } }
}

function buildGates({ passed, reasons, bundle, run, docker }) {
  const automatedOk = passed
  const physical = ['CA-005-02', 'CA-005-03', 'CA-005-04', 'CA-005-06', 'CA-005-07', 'CA-005-10']
  const descriptions = {
    'CA-005-01': 'Seis payloads, editor y artefactos exactos en build de producción.',
    'CA-005-02': 'Navegadores físicos iOS/Android aún no inventariados.',
    'CA-005-03': 'Escaneo de seis payloads requiere lectores físicos.',
    'CA-005-04': 'Unicode/ECI requiere evaluación física y decisión PO.',
    'CA-005-05': 'Guardas preventivas de payload/capacidad con recuperación.',
    'CA-005-06': 'Memoria total del navegador/dispositivo requiere hardware físico.',
    'CA-005-07': 'Estrés repetido en hardware físico pendiente.',
    'CA-005-08': 'Concurrencia, cgroup, exportaciones y presupuestos automatizados.',
    'CA-005-09': 'Audit de dependencias, privacidad y seguridad local.',
    'CA-005-10': 'Zoom real y lector de pantalla requieren revisión manual.',
    'CA-005-11': 'Batería local, integridad y reporte de esta corrida.',
    'CA-005-12': 'Matriz/checklist/checkpoint disponibles; aceptación PO pendiente.',
  }
  return Array.from({ length: 12 }, (_, index) => {
    const criterion = `CA-005-${String(index + 1).padStart(2, '0')}`
    const isPhysical = physical.includes(criterion)
    const applicableAutomated = criterion === 'CA-005-01' || criterion === 'CA-005-05' || criterion === 'CA-005-08' || criterion === 'CA-005-09' || criterion === 'CA-005-11' || criterion === 'CA-005-12'
    const status = isPhysical ? 'BLOCKED' : automatedOk && applicableAutomated ? 'PASS' : reasons.some((reason) => reason.status === 'failed') && applicableAutomated ? 'FAIL' : 'BLOCKED'
    return {
      criterion,
      status,
      evidence: descriptions[criterion],
      owner: isPhysical ? 'Product Owner' : 'Implementador / Arquitecto',
      environment: `${run?.environment?.containerOsRelease ?? 'container OS unavailable'}; Node ${run?.environment?.node ?? 'unknown'}; Playwright ${run?.environment?.playwright ?? 'unknown'}; Docker ${docker?.steps?.preflight?.summary ?? 'unavailable'}`,
      date: run?.endedAt ?? null,
      referenceCommit: run?.commit ?? null,
      limitations: criterion === 'CA-005-08' ? `Initial Vite gzip ${bundle?.budgets?.initial?.graphViteGzipKB ?? 'unavailable'} kB; lazy gzip9 ${bundle?.budgets?.deferred?.gzipLevel9Bytes ?? 'unavailable'} B. Browser/OS container evidence only.` : isPhysical ? 'No sustituir con Linux, Playwright o jsQR.' : status === 'PASS' ? 'Revisión arquitectónica independiente y gates físicos siguen pendientes.' : 'Evidencia de ejecución incompleta o fallida.',
      pending: isPhysical ? 'Evidencia física/manual requerida; no hay waiver.' : status === 'PASS' ? null : 'Resolver el bloqueo o fallo de automatización antes de aceptar.',
    }
  })
}

export { ENGINES, REQUIRED_STEPS }
