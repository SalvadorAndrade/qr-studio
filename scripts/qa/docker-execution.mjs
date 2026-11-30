import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { runOnlineAudit } from './dependency-audit.mjs'
import { evaluateRunContract } from './harness-contract.mjs'
import { createInitialManifest, createRunDirectory, createRunId, composeProjectForRun, fileExists, sha256File, writeJsonAtomic } from './run-identity.mjs'
import { runProcess } from './process-runner.mjs'
import { generateReport } from './report.mjs'
import { generatePortableReview, verifyPortableReview } from './portable-report.mjs'

const DEFAULT_ARTIFACT_BASE = '.qa-artifacts/runs'
const PATH_SENSITIVE = /(?:^|\s)(?:\/(?:Users|home|private|tmp|var\/folders)\/[^/\s]+|[A-Za-z]:\\Users\\[^\\\s]+)/giu
const TIMEOUT = { harness: 180_000, audit: 600_000, docker: 60_000, config: 30_000, appBuild: 900_000, qaImageBuild: 4 * 60 * 60_000, qa: 90 * 60_000, teardown: 120_000 }
const MAIN_EVIDENCE = [
  'audit.json', 'playwright-results.json',
  'privacy/chromium.json', 'privacy/firefox.json', 'privacy/webkit.json',
  'stress/chromium.json', 'stress/firefox.json', 'stress/webkit.json',
  'screenshots/sprint-005-production-desktop.png', 'screenshots/sprint-005-production-mobile.png',
]
export const QA_RUN_ARGS = Object.freeze(['run', '--rm', 'qa'])
export const HOST_HARNESS_PREFLIGHT_LOG = 'negative-harness-preflight.log'

function dirtyStateFromWorkspace(workspace) {
  if (workspace?.statusReadable !== true) return 'unknown'
  return workspace.clean === true ? false : true
}

function safeSummary(value) {
  return String(value ?? '').replace(PATH_SENSITIVE, ' [redacted-local-path]').split('\n').filter(Boolean).slice(-6).join(' ').slice(0, 800)
}

function composeArgs(project, args) {
  return ['compose', '--project-name', project, ...args]
}

function composeEnvironment({ runId, commit, runDirectory }) {
  return Object.fromEntries(Object.entries({
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    DOCKER_HOST: process.env.DOCKER_HOST,
    DOCKER_CONTEXT: process.env.DOCKER_CONTEXT,
    DOCKER_CONFIG: process.env.DOCKER_CONFIG,
    GIT_COMMIT: commit,
    QA_RUN_ID: runId,
    QA_RUN_STARTED_AT: process.env.QA_RUN_STARTED_AT,
    QA_ARTIFACTS_HOST_DIR: runDirectory,
    QA_ARTIFACTS_DIR: runDirectory,
    QA_AUDIT_HOST_FILE: join(runDirectory, 'audit.json'),
    QA_UID: String(process.getuid?.() ?? 1000),
    QA_GID: String(process.getgid?.() ?? 1000),
    COMPOSE_DISABLE_ENV_FILE: '1',
    APP_MEMORY_LIMIT: process.env.APP_MEMORY_LIMIT ?? '512m',
    APP_CPUS: process.env.APP_CPUS ?? '1.0',
    QA_MEMORY_LIMIT: process.env.QA_MEMORY_LIMIT ?? '5g',
    QA_CPUS: process.env.QA_CPUS ?? '4.0',
    QA_SHM_SIZE: process.env.QA_SHM_SIZE ?? '512m',
    QA_MEMORY_SAMPLE_MS: process.env.QA_MEMORY_SAMPLE_MS ?? '100',
    QA_BASELINE_SECONDS: process.env.QA_BASELINE_SECONDS ?? '10',
    QA_RECOVERY_SECONDS: process.env.QA_RECOVERY_SECONDS ?? '60',
    QA_STRESS_REPETITIONS: process.env.QA_STRESS_REPETITIONS ?? '10',
    QA_CANCEL_REPETITIONS: process.env.QA_CANCEL_REPETITIONS ?? '5',
    QA_CHANGE_REPETITIONS: process.env.QA_CHANGE_REPETITIONS ?? '5',
  }).filter(([, value]) => value !== undefined && value !== null))
}

async function outputResult(name, path) {
  if (!(await fileExists(path))) return { name, bytes: 0, sha256: null, status: 'missing' }
  const [info, sha256] = await Promise.all([import('node:fs/promises').then(({ stat }) => stat(path)), sha256File(path)])
  return { name, bytes: info.size, sha256, status: info.size > 0 ? 'present' : 'empty' }
}

async function evidenceHashes(runDirectory) {
  const results = []
  for (const path of MAIN_EVIDENCE) {
    const item = await outputResult(path, join(runDirectory, path))
    if (item.status === 'present') results.push({ path, bytes: item.bytes, sha256: item.sha256 })
  }
  return results
}

function emptyRun(manifest, audit, fatalError = null) {
  return {
    schemaVersion: 2,
    runId: manifest.runId,
    status: fatalError ? 'blocked' : 'pending-orchestrator',
    startedAt: manifest.startedAt,
    endedAt: null,
    commit: manifest.commit,
    fatalError,
    packageLockSha256: manifest.packageLockSha256,
    environment: { runId: manifest.runId, commit: manifest.commit, workingTreeDirtyAtStart: dirtyStateFromWorkspace(manifest.workspace), appRevisionHeader: null, appRunId: null, servedDistSha256: null, qaDistSha256: null, composeMode: true, baseUrl: 'http://qr-studio.test:4173', limits: {} },
    browsers: {}, bundle: null,
    dependencyAudit: audit ?? { audit: { status: 'blocked', error: 'Online audit evidence is absent.' } },
    steps: [], memorySessions: [], paths: {},
    privacy: { onlineAuditOnly: true, applicationRunsIsolated: true, userContentUploaded: false, externalRequestsInStress: [], observations: {} },
    physicalGates: ['CA-005-02', 'CA-005-03', 'CA-005-04', 'CA-005-06', 'CA-005-07', 'CA-005-10'].map((criterion) => ({ criterion, status: 'BLOCKED', reason: 'Requires physical device or manual evidence.' })),
  }
}

export async function executeDockerQa({
  root = process.cwd(),
  artifactBase = DEFAULT_ARTIFACT_BASE,
  runId = createRunId(),
  execute = runProcess,
  audit = runOnlineAudit,
  report = generateReport,
  portable = generatePortableReview,
  now = () => new Date(),
} = {}) {
  const repositoryRoot = resolve(root)
  const startedAt = now().toISOString()
  const runDirectory = await createRunDirectory(join(repositoryRoot, artifactBase), runId)
  const projectName = composeProjectForRun(runId)
  const initialManifest = await createInitialManifest({ runId, cwd: repositoryRoot, startedAt })
  let manifest = { ...initialManifest, projectName, finishedAt: null }
  const manifestPath = join(runDirectory, 'run-manifest.json')
  await writeJsonAtomic(manifestPath, manifest)

  const logDirectory = join(runDirectory, 'logs')
  const execution = {
    schemaVersion: 2,
    runId,
    commit: manifest.commit,
    projectName,
    startedAt,
    steps: {},
    images: { app: null, qa: null },
    compose: { privateNetworkConfigured: false, publishedPortsConfigured: true, resourcesStillRunning: null },
    reportGeneration: { status: 'not-run' },
    portableReport: { status: 'not-run' },
    blocker: null,
    notRunRemotely: true,
  }
  let run = emptyRun(manifest, null)
  let auditEvidence
  let runnerManifestReference = null
  let shouldComposeDown = false
  const dockerEnv = composeEnvironment({ runId, commit: manifest.commit, runDirectory })
  dockerEnv.QA_RUN_STARTED_AT = startedAt

  const executeStep = async (id, args, timeoutMs = TIMEOUT.docker, env = dockerEnv) => {
    let result
    try {
      result = await execute('docker', args, { cwd: repositoryRoot, env, timeoutMs, logPath: join(logDirectory, `docker-${id}.log`) })
    } catch (error) {
      result = { status: 'failed', exitCode: null, signal: null, timedOut: false, aborted: false, error: error instanceof Error ? error.name : 'execution-error', output: '' }
    }
    execution.steps[id] = { status: result.status, exitCode: result.exitCode, signal: result.signal, timedOut: result.timedOut, aborted: result.aborted, error: result.error, durationMs: result.durationMs ?? null, summary: safeSummary(result.output), command: ['docker', ...args], log: result.logPath ? relative(runDirectory, result.logPath).split('\\').join('/') : null }
    return result
  }

  const inspectBuiltImages = async (stage) => {
    let valid = true
    for (const kind of ['app', 'qa']) {
      const tag = 'qr-studio-s005-' + kind + ':' + runId
      const stepId = 'inspect-' + kind + '-image-' + stage
      const inspected = await executeStep(stepId, ['image', 'inspect', '--format', '{{.Id}}|{{json .Config.Labels}}', tag], TIMEOUT.docker)
      if (inspected.status !== 'passed') {
        execution.images[kind] = { id: null, tag, labels: {} }
        valid = false
        continue
      }
      const [id, labelText = '{}'] = inspected.output.trim().split('|')
      let labels = {}
      try { labels = JSON.parse(labelText) } catch { /* manifest validation will fail closed */ }
      const identityMatches = labels['com.qrstudio.qa.run-id'] === runId && labels['org.opencontainers.image.revision'] === manifest.commit
      execution.images[kind] = { id, tag, labels }
      if (!identityMatches) {
        execution.steps[stepId].status = 'failed'
        valid = false
      }
      manifest[kind + 'ImageId'] = id
    }
    if (!valid) execution.blocker = 'Built Docker image identity does not match the current Run ID and commit.'
    return valid
  }

  try {
    const hostHarnessLogPath = join(logDirectory, HOST_HARNESS_PREFLIGHT_LOG)
    const harness = await execute(process.execPath, ['--test', 'scripts/qa/harness-tests.mjs'], { cwd: repositoryRoot, env: { ...process.env, QA_RUN_ID: runId }, timeoutMs: TIMEOUT.harness, logPath: hostHarnessLogPath })
    execution.steps.negativeHarnessTests = { status: harness.status, exitCode: harness.exitCode, timedOut: harness.timedOut, summary: safeSummary(harness.output), command: [process.execPath, '--test', 'scripts/qa/harness-tests.mjs'], log: `logs/${HOST_HARNESS_PREFLIGHT_LOG}` }

    const preflight = await executeStep('preflight', ['version', '--format', '{{.Server.Version}}'], TIMEOUT.docker)
    if (preflight.status === 'passed') await executeStep('resources', ['info', '--format', '{{.OSType}}/{{.Architecture}}; CPUs={{.NCPU}}; memory={{.MemTotal}}; cgroup={{.CgroupVersion}}'], TIMEOUT.docker)
    if (preflight.status === 'passed') await executeStep('composeVersion', ['compose', 'version', '--short'], TIMEOUT.docker)
    const composeStatus = preflight.status === 'passed' ? await executeStep('configuration', composeArgs(projectName, ['config', '--quiet']), TIMEOUT.config) : null
    if (preflight.status !== 'passed' || composeStatus?.status !== 'passed') {
      execution.blocker = preflight.status !== 'passed' ? 'Docker daemon preflight did not pass.' : 'Compose configuration did not pass.'
    } else {
      shouldComposeDown = true
      const appBuild = await executeStep('appBuild', composeArgs(projectName, ['up', '-d', '--build', 'app']), TIMEOUT.appBuild)
      if (appBuild.status === 'passed') {
        const qaImageBuild = await executeStep('qaImageBuild', composeArgs(projectName, ['build', 'qa']), TIMEOUT.qaImageBuild)
        if (qaImageBuild.status === 'passed') {
          if (await inspectBuiltImages('before-audit')) {
            try {
              const auditResult = await audit({ root: repositoryRoot, outputPath: join(runDirectory, 'audit.json'), runId, commit: manifest.commit, timeoutMs: TIMEOUT.audit })
              auditEvidence = auditResult.evidence ?? JSON.parse(await readFile(join(runDirectory, 'audit.json'), 'utf8'))
              execution.steps.onlineAudit = { status: auditResult.status === 'passed' ? 'passed' : auditResult.status === 'findings' ? 'failed' : 'blocked', exitCode: auditResult.exitCode, summary: `npm audit ${auditResult.status}; findings=${auditEvidence.audit?.totals?.total ?? 'unknown'}`, command: ['npm', 'audit', '--json', '--registry', 'https://registry.npmjs.org/'], log: null }
            } catch (error) {
              auditEvidence = await import('./audit-contract.mjs').then(({ REGISTRY }) => ({ schemaVersion: 2, executed: false, runId, commit: manifest.commit, startedAt, completedAt: now().toISOString(), node: process.version, npmVersion: null, registry: REGISTRY, lockfileSha256: manifest.packageLockSha256, audit: { status: 'blocked', processExitCode: null, totals: null, dependencyCounts: null, vulnerabilities: [], error: error instanceof Error ? `Audit orchestration failed (${error.name}).` : 'Audit orchestration failed.' }, licenses: { packagesScanned: 0, packagesWithUndeclaredLicense: 0, entries: [], byLicense: [], byScope: { runtimeOrOptional: 0, development: 0 } } }))
              await writeJsonAtomic(join(runDirectory, 'audit.json'), auditEvidence)
              execution.steps.onlineAudit = { status: 'blocked', exitCode: null, summary: auditEvidence.audit.error, command: ['npm', 'audit', '--json', '--registry', 'https://registry.npmjs.org/'], log: null }
            }
            // Keep a host-owned digest of the exact audit evidence before the QA container
            // receives the run directory. The runner may read it, but must not replace it.
            await writeJsonAtomic(join(runDirectory, 'audit.json'), auditEvidence)
            manifest.auditSha256 = await sha256File(join(runDirectory, 'audit.json'))
            runnerManifestReference = structuredClone(manifest)
            await writeJsonAtomic(manifestPath, manifest)
            run = emptyRun(manifest, auditEvidence)

            await executeStep('qaRun', composeArgs(projectName, QA_RUN_ARGS), TIMEOUT.qa)
          }
        } else {
          execution.blocker = 'QA image build failed or exceeded its cold-build timeout.'
        }
      } else {
        execution.blocker = 'Application image build or health check failed.'
      }
    }
  } catch (error) {
    execution.blocker = error instanceof Error ? `Orchestration failed (${error.name}).` : 'Orchestration failed.'
  } finally {
    if (shouldComposeDown) {
      const down = await executeStep('composeDown', composeArgs(projectName, ['down', '--timeout', '10', '--remove-orphans']), TIMEOUT.teardown)
      const remaining = await executeStep('resourcesAfterTeardown', composeArgs(projectName, ['ps', '--all', '--quiet']), TIMEOUT.config)
      const network = await executeStep('networkAfterTeardown', ['network', 'ls', '--quiet', '--filter', `label=com.docker.compose.project=${projectName}`], TIMEOUT.config)
      const resourcesRemain = remaining.status !== 'passed' || Boolean(remaining.output.trim()) || network.status !== 'passed' || Boolean(network.output.trim())
      execution.steps.teardown = { status: down.status === 'passed' && !resourcesRemain ? 'passed' : 'failed', exitCode: down.status === 'passed' && !resourcesRemain ? 0 : 1, summary: resourcesRemain ? 'Compose resources remain or could not be inspected.' : 'Compose down succeeded and the unique project has no remaining containers.' }
      execution.compose.resourcesStillRunning = resourcesRemain
    } else {
      execution.steps.teardown = { status: 'not-run', exitCode: null, summary: 'No project resources were created; no global teardown was attempted.' }
      execution.compose.resourcesStillRunning = false
    }
  }

  const imageTag = (kind) => `qr-studio-s005-${kind}:${runId}`
  for (const kind of ['app', 'qa']) {
    const tag = imageTag(kind)
    const stepId = `inspect-${kind}-image-after-qa`
    const inspected = await executeStep(stepId, ['image', 'inspect', '--format', '{{.Id}}|{{json .Config.Labels}}', tag], TIMEOUT.docker)
    if (inspected.status === 'passed') {
      const [id, labelText = '{}'] = inspected.output.trim().split('|')
      let labels = {}
      try { labels = JSON.parse(labelText) } catch { /* manifest check will fail closed */ }
      execution.images[kind] = { id, tag, labels }
      if (labels['com.qrstudio.qa.run-id'] !== runId || labels['org.opencontainers.image.revision'] !== manifest.commit || id !== manifest[kind + 'ImageId']) execution.steps[stepId].status = 'failed'
      if (kind === 'app') manifest.appImageId = id
      if (kind === 'qa') manifest.qaImageId = id
    } else {
      execution.images[kind] = { id: null, tag, labels: {} }
    }
  }

  execution.compose.privateNetworkConfigured = /internal:\s*true/u.test(await readFile(join(repositoryRoot, 'compose.yaml'), 'utf8').catch(() => ''))
  execution.compose.publishedPortsConfigured = /^\s{4}ports\s*:/mu.test(await readFile(join(repositoryRoot, 'compose.yaml'), 'utf8').catch(() => ''))
  execution.finishedAt = now().toISOString()
  execution.status = execution.steps.qaImageBuild?.status === 'passed' && execution.steps.qaRun?.status === 'passed' && execution.steps.teardown?.status === 'passed' ? 'passed' : execution.steps.preflight?.status === 'blocked' ? 'blocked' : 'failed'
  execution.steps.harnessTests = execution.steps.negativeHarnessTests
  execution.steps.audit = execution.steps.onlineAudit
  execution.steps.composeConfig = execution.steps.configuration
  execution.steps.appBuild = execution.steps.appBuild ?? { status: 'blocked', exitCode: null }
  execution.steps.qaImageBuild = execution.steps.qaImageBuild ?? { status: 'blocked', exitCode: null }
  execution.steps.qaRun = execution.steps.qaRun ?? { status: 'blocked', exitCode: null }
  execution.steps.imageInspect = ['app', 'qa'].every((kind) => execution.images[kind]?.id && execution.steps[`inspect-${kind}-image-after-qa`]?.status === 'passed') ? { status: 'passed', exitCode: 0 } : { status: 'failed', exitCode: 1 }
  execution.steps.configuration = execution.steps.configuration ?? { status: 'blocked', exitCode: null }
  execution.steps.composeVersion = execution.steps.composeVersion ?? { status: 'blocked', exitCode: null }
  execution.steps.resources = execution.steps.resources ?? { status: 'blocked', exitCode: null }

  const existingRun = await import('./run-identity.mjs').then(async ({ fileExists }) => await fileExists(join(runDirectory, 'run.json')) ? JSON.parse(await readFile(join(runDirectory, 'run.json'), 'utf8')) : null).catch(() => null)
  if (existingRun && existingRun.runId === runId) run = existingRun
  const runnerManifest = await readFile(manifestPath, 'utf8').then(JSON.parse).catch(() => null)
  const immutableManifestKeys = ['schemaVersion', 'runId', 'commit', 'baseCommit', 'startedAt', 'workspace', 'packageLockSha256', 'auditSha256', 'projectName', 'evidence', 'appImageId', 'qaImageId', 'finishedAt']
  const runnerManifestValid = Boolean(runnerManifestReference && runnerManifest
    && immutableManifestKeys.every((key) => isDeepStrictEqual(runnerManifest[key], runnerManifestReference[key]))
    && (runnerManifest.appRevision === null || runnerManifest.appRevision === manifest.commit)
    && (runnerManifest.appRunId === null || runnerManifest.appRunId === runId)
    && (runnerManifest.dist === null || (/^[a-f0-9]{64}$/u.test(runnerManifest.dist?.appSha256 ?? '')
      && runnerManifest.dist.appSha256 === runnerManifest.dist.qaSha256)))
  execution.steps.runnerManifestIntegrity = { status: runnerManifestValid ? 'passed' : runnerManifest ? 'failed' : 'blocked', exitCode: runnerManifestValid ? 0 : 1, summary: runnerManifestValid ? 'Runner manifest immutable identity and audit digest match the host snapshot.' : 'Runner manifest is absent, invalid or changed immutable host-owned fields.' }
  if (runnerManifestValid) {
    manifest = { ...manifest, appRevision: runnerManifest.appRevision, appRunId: runnerManifest.appRunId, dist: runnerManifest.dist }
  }
  const auditPath = join(runDirectory, 'audit.json')
  const auditDiskHash = await sha256File(auditPath).catch(() => null)
  const auditDiskEvidence = await readFile(auditPath, 'utf8').then(JSON.parse).catch(() => null)
  const auditEvidenceValid = Boolean(manifest.auditSha256 && auditDiskHash === manifest.auditSha256 && auditDiskEvidence)
  execution.steps.auditEvidenceIntegrity = { status: auditEvidenceValid ? 'passed' : auditDiskHash ? 'failed' : 'blocked', exitCode: auditEvidenceValid ? 0 : 1, summary: auditEvidenceValid ? 'Audit evidence SHA-256 matches the host snapshot.' : 'Audit evidence is absent, unreadable or changed after the host audit.' }
  auditEvidence = auditDiskEvidence
  run.runId = runId
  run.commit = manifest.commit
  run.startedAt = startedAt
  run.endedAt = execution.finishedAt
  run.packageLockSha256 = manifest.packageLockSha256
  run.environment = { ...run.environment, runId, commit: manifest.commit, workingTreeDirtyAtStart: dirtyStateFromWorkspace(manifest.workspace), appRevisionHeader: manifest.appRevision, appRunId: manifest.appRunId, servedDistSha256: manifest.dist?.appSha256 ?? null, qaDistSha256: manifest.dist?.qaSha256 ?? null }
  run.dependencyAudit = auditEvidence ?? { audit: { status: 'blocked', error: 'Audit evidence is absent.' } }
  run.hostSteps = Object.entries(execution.steps).map(([id, value]) => ({ id, ...value })).filter((item) => !['composeDown', 'resourcesAfterTeardown', 'remove-app-image', 'remove-qa-image'].includes(item.id))
  run.docker = execution

  const diffBase = initialManifest.baseCommit
  let diffResult = { status: 'blocked', exitCode: null, output: 'Base commit is absent.' }
  if (diffBase && manifest.commit !== 'unknown') {
    try {
      const output = execFileSync('git', ['diff', '--check', `${diffBase}...${manifest.commit}`], { cwd: repositoryRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      diffResult = { status: 'passed', exitCode: 0, output: output.trim(), baseCommit: diffBase, commit: manifest.commit, command: `git diff --check ${diffBase}...${manifest.commit}` }
    } catch (error) {
      diffResult = { status: 'failed', exitCode: error.status ?? 1, output: String(error.stderr ?? '').slice(0, 1000), baseCommit: diffBase, commit: manifest.commit }
    }
  }
  const diffStep = { id: 'git-diff-check', command: ['git', 'diff', '--check', `${diffBase}...${manifest.commit}`], status: diffResult.status, exitCode: diffResult.exitCode, summary: safeSummary(diffResult.output) }
  run.steps = [...(run.steps ?? []), diffStep]
  execution.gitDiffCheck = diffResult

  manifest = { ...manifest, finishedAt: execution.finishedAt, appImageId: manifest.appImageId, qaImageId: manifest.qaImageId, appRevision: manifest.appRevision, appRunId: manifest.appRunId, dist: manifest.dist ?? null }
  await writeJsonAtomic(join(runDirectory, 'docker-execution.json'), execution)
  await writeJsonAtomic(join(runDirectory, 'run.json'), run)
  manifest.evidence = await evidenceHashes(runDirectory)
  manifest.evidenceVerification = await verifyEvidenceHashes(runDirectory, manifest.evidence)
  if (MAIN_EVIDENCE.some((path) => !manifest.evidence.some((item) => item.path === path))) manifest.evidenceVerification = { ...manifest.evidenceVerification, passed: false, status: 'blocked', reasons: [...manifest.evidenceVerification.reasons, 'One or more required main evidence files are absent.'] }
  execution.steps.evidenceHashVerification = { status: manifest.evidenceVerification.status, exitCode: manifest.evidenceVerification.passed ? 0 : 1, summary: manifest.evidenceVerification.passed ? `Verified ${manifest.evidence.length} evidence file hashes.` : 'Evidence file hash verification is incomplete or failed.' }
  await writeJsonAtomic(manifestPath, manifest)

  const auditEvidenceForContract = auditEvidence
  const playwrightResults = await import('node:fs/promises').then(({ readFile }) => readFile(join(runDirectory, 'playwright-results.json'), 'utf8').then(JSON.parse).catch(() => null))
  const stressByEngine = {}
  for (const engine of ['chromium', 'firefox', 'webkit']) stressByEngine[engine] = await import('node:fs/promises').then(({ readFile }) => readFile(join(runDirectory, 'stress', `${engine}.json`), 'utf8').then(JSON.parse).catch(() => null))
  const privacy = {}
  for (const engine of ['chromium', 'firefox', 'webkit']) privacy[engine] = await import('node:fs/promises').then(({ readFile }) => readFile(join(runDirectory, 'privacy', `${engine}.json`), 'utf8').then(JSON.parse).catch(() => null))
  const dockerContract = {
    ...execution,
    steps: {
      preflight: execution.steps.preflight,
      configuration: execution.steps.configuration,
      appBuild: execution.steps.appBuild,
      qaImageBuild: execution.steps.qaImageBuild,
      qaRun: execution.steps.qaRun,
      teardown: execution.steps.teardown,
      imageInspect: execution.steps.imageInspect,
      negativeHarnessTests: execution.steps.negativeHarnessTests,
      runnerManifestIntegrity: execution.steps.runnerManifestIntegrity,
      auditEvidenceIntegrity: execution.steps.auditEvidenceIntegrity,
      resources: execution.steps.resources,
      composeVersion: execution.steps.composeVersion,
      evidenceHashVerification: execution.steps.evidenceHashVerification,
    },
  }
  const validation = evaluateRunContract({ run, docker: dockerContract, audit: auditEvidenceForContract, playwright: playwrightResults, stressByEngine, privacy, manifest, diffCheck: diffResult })
  run.contract = validation
  run.status = validation.status
  run.fatalError = validation.reasons[0]?.reason ?? null
  execution.contract = { status: validation.status, reasons: validation.reasons }
  execution.reportGeneration = { status: 'pending' }
  execution.portableReport = { status: 'pending' }
  await writeJsonAtomic(join(runDirectory, 'docker-execution.json'), execution)
  await writeJsonAtomic(join(runDirectory, 'run.json'), run)
  manifest.evidence = await evidenceHashes(runDirectory)
  await writeJsonAtomic(manifestPath, manifest)

  let reportResult = null
  let portableResult = null
  try {
    reportResult = await report({ runPath: join(runDirectory, 'run.json'), artifactRoot: runDirectory, repoRoot: repositoryRoot, manifestPath, dockerPath: join(runDirectory, 'docker-execution.json') })
    execution.reportGeneration = { status: 'passed', files: reportResult.outputs }
  } catch (error) {
    execution.reportGeneration = { status: 'failed', error: error instanceof Error ? error.name : 'UnknownError' }
  }
  try {
    if (reportResult?.model) {
      portableResult = await portable({ model: reportResult.model, artifactRoot: runDirectory, outputDirectory: join(runDirectory, 'portable-review'), repoRoot: repositoryRoot })
      execution.portableReport = { status: 'passed', ...portableResult }
    } else {
      execution.portableReport = { status: 'blocked', reason: 'Portable copy requires a successfully generated report model.' }
    }
  } catch (error) {
    execution.portableReport = { status: 'failed', error: error instanceof Error ? error.name : 'UnknownError' }
  }

  execution.finishedAt = now().toISOString()
  execution.status = validation.status === 'passed' && execution.reportGeneration.status === 'passed' && execution.portableReport.status === 'passed' ? 'passed' : validation.status === 'blocked' ? 'blocked' : 'failed'
  await writeJsonAtomic(join(runDirectory, 'docker-execution.json'), execution)
  run.docker = execution
  run.status = execution.status
  run.endedAt = execution.finishedAt
  if (execution.status !== 'passed') run.fatalError = validation.reasons[0]?.reason ?? execution.reportGeneration.error ?? execution.portableReport.error ?? execution.blocker ?? 'One or more required QA checks did not pass.'
  await writeJsonAtomic(join(runDirectory, 'run.json'), run)
  manifest.evidence = await evidenceHashes(runDirectory)
  await writeJsonAtomic(manifestPath, manifest)

  try {
    const finalReport = await report({ runPath: join(runDirectory, 'run.json'), artifactRoot: runDirectory, repoRoot: repositoryRoot, manifestPath, dockerPath: join(runDirectory, 'docker-execution.json') })
    if (execution.portableReport.status === 'passed') {
      portableResult = await portable({ model: finalReport.model, artifactRoot: runDirectory, outputDirectory: join(runDirectory, 'portable-review'), repoRoot: repositoryRoot, replaceOwnOutput: true })
      execution.portableReport = { status: 'passed', ...portableResult }
    }
  } catch (error) {
    execution.reportGeneration = { status: 'failed', error: error instanceof Error ? error.name : 'UnknownError' }
    execution.status = 'failed'
    run.status = 'failed'
    run.fatalError = 'Final report regeneration failed.'
  }
  await writeJsonAtomic(join(runDirectory, 'docker-execution.json'), execution)
  await writeJsonAtomic(join(runDirectory, 'run.json'), run)

  const reportFiles = await Promise.all(['index.html', 'report.json', 'summary.md'].map(async (name) => outputResult(name, join(runDirectory, 'reports', name))))
  const finalDockerContract = { ...dockerContract, steps: { ...dockerContract.steps, qaImageBuild: execution.steps.qaImageBuild, teardown: execution.steps.teardown, negativeHarnessTests: execution.steps.negativeHarnessTests, runnerManifestIntegrity: execution.steps.runnerManifestIntegrity, auditEvidenceIntegrity: execution.steps.auditEvidenceIntegrity, resources: execution.steps.resources, composeVersion: execution.steps.composeVersion, evidenceHashVerification: execution.steps.evidenceHashVerification } }
  const finalValidation = evaluateRunContract({ run, docker: finalDockerContract, audit: auditEvidenceForContract, playwright: playwrightResults, stressByEngine, privacy, manifest, diffCheck: diffResult, reportOutputs: reportFiles })
  const manifestHashesValid = await verifyEvidenceHashes(runDirectory, manifest.evidence)
  const outputsComplete = reportFiles.every((file) => file.status === 'present')
  const portableVerification = await verifyPortableReview(join(runDirectory, 'portable-review'), runId)
  const portableComplete = execution.portableReport.status === 'passed' && portableVerification.passed
  const successful = finalValidation.passed && manifestHashesValid.passed && outputsComplete && portableComplete && execution.reportGeneration.status === 'passed' && execution.portableReport.status === 'passed'
  const exitCode = successful ? 0 : 1
  const finalReasons = [...finalValidation.reasons, ...manifestHashesValid.reasons]
  if (!outputsComplete) finalReasons.push({ status: 'failed', reason: 'One or more required consolidated report files are absent or empty.' })
  if (!portableVerification.passed) finalReasons.push({ status: 'failed', reason: `Portable report integrity failed: ${portableVerification.problems.join(' ')}` })
  const finalStatus = successful ? 'passed' : finalReasons.some((item) => item.status === 'failed') ? 'failed' : 'blocked'
  execution.portableReport.verification = portableVerification
  execution.contract = { status: finalStatus, reasons: finalReasons }
  const observedFailure = finalValidation.reasons.some((reason) => reason.status === 'failed')
    || execution.reportGeneration.status === 'failed'
    || execution.portableReport.status === 'failed'
    || finalReasons.some((reason) => reason.status === 'failed')
  execution.status = successful ? 'passed' : observedFailure ? 'failed' : finalStatus
  run.contract = { ...finalValidation, passed: successful, status: execution.status, reasons: execution.contract.reasons }
  run.status = execution.status
  await writeJsonAtomic(join(runDirectory, 'docker-execution.json'), execution)
  await writeJsonAtomic(join(runDirectory, 'run.json'), run)
  await writeJsonAtomic(manifestPath, manifest)

  return { runId, commit: manifest.commit, status: execution.status, exitCode, runDirectory, projectName, report: reportResult, portable: portableResult, contract: run.contract, docker: execution, manifest }
}

export async function verifyEvidenceHashes(runDirectory, evidence) {
  const reasons = []
  let status = 'passed'
  if (!Array.isArray(evidence) || evidence.length === 0) return { passed: false, status: 'blocked', reasons: ['Evidence hash list is absent.'] }
  const names = new Set()
  for (const item of evidence) {
    if (!item?.path || names.has(item.path) || !/^[a-f0-9]{64}$/u.test(item.sha256 ?? '') || !Number.isSafeInteger(item.bytes)) {
      reasons.push('Evidence hash entry is malformed or duplicated.')
      status = 'failed'
      continue
    }
    names.add(item.path)
    const path = resolve(runDirectory, item.path)
    if (!path.startsWith(`${resolve(runDirectory)}/`)) { reasons.push('Evidence path escapes the run directory.'); status = 'failed'; continue }
    try {
      const fs = await import('node:fs/promises')
      const [sha256, info, actualPath] = await Promise.all([sha256File(path), fs.lstat(path), fs.realpath(path)])
      if (info.isSymbolicLink() || !info.isFile() || !actualPath.startsWith(`${await fs.realpath(runDirectory)}/`)) { reasons.push(`Evidence path is not a regular file within the run directory: ${item.path}.`); status = 'failed'; continue }
      if (sha256 !== item.sha256 || info.size !== item.bytes) { reasons.push(`Evidence hash mismatch: ${item.path}.`); status = 'failed' }
    } catch {
      reasons.push(`Evidence file is missing: ${item.path}.`)
      if (status !== 'failed') status = 'blocked'
    }
  }
  return { passed: reasons.length === 0, status: reasons.length ? status : 'passed', reasons }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await executeDockerQa()
    process.stdout.write(JSON.stringify({ runId: result.runId, commit: result.commit, status: result.status, report: result.report?.outputs ?? null, portable: result.portable ?? null }) + '\n')
    process.exitCode = result.exitCode
  } catch (error) {
    process.stderr.write(`QA orchestration failed closed: ${error instanceof Error ? error.name : 'UnknownError'}\n`)
    process.exitCode = 1
  }
}
