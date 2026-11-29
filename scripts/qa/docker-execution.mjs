import { spawn, execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

const repoRoot = resolve(process.cwd())
const artifactRoot = resolve(process.env.QA_ARTIFACTS_DIR ?? '.qa-artifacts')
const artifactHostRoot = resolve(process.env.QA_ARTIFACTS_HOST_DIR ?? artifactRoot)
const dockerRunId = new Date().toISOString().replace(/[^0-9TZ]/gu, '')
const dockerArtifactRoot = join(artifactRoot, `docker-run-${dockerRunId}`)
const logs = join(artifactRoot, 'logs')
const timeoutValues = { config: 30_000, version: 30_000, appBuild: 600_000, qaRun: 3_600_000, inspect: 30_000, teardown: 120_000 }

await mkdir(logs, { recursive: true })
await mkdir(artifactHostRoot, { recursive: true })
if (artifactHostRoot !== artifactRoot) {
  const auditSource = join(artifactRoot, 'audit/latest.json')
  const auditTarget = join(artifactHostRoot, 'audit/latest.json')
  try {
    await mkdir(dirname(auditTarget), { recursive: true })
    await cp(auditSource, auditTarget, { force: true })
  } catch {
    // Keep the QA run explicit: a missing imported audit stays BLOCKED.
  }
}

function commit() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim() } catch { return 'unknown' }
}
const auditedCommit = commit()

function sanitizedSummary(value) {
  return String(value ?? '')
    .replace(/\/Users\/[^/\s]+/gu, '/Users/[redacted]')
    .replace(/\/home\/[^/\s]+/gu, '/home/[redacted]')
    .split('\n').filter(Boolean).slice(-5).join(' ').slice(0, 600)
}

function execute(id, args, timeoutMs) {
  return new Promise((resolveResult) => {
    const logPath = join(logs, `docker-${id}.log`)
    const chunks = []
    const child = spawn('docker', args, {
      cwd: repoRoot,
      env: { ...process.env, GIT_COMMIT: auditedCommit, QA_UID: String(process.getuid?.() ?? 1000), QA_GID: String(process.getgid?.() ?? 1000), QA_ARTIFACTS_DIR: artifactRoot, QA_ARTIFACTS_HOST_DIR: artifactHostRoot },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let expired = false
    const timer = setTimeout(() => {
      expired = true
      child.kill('SIGTERM')
      setTimeout(() => child.kill('SIGKILL'), 5000).unref()
    }, timeoutMs)
    child.stdout.on('data', (chunk) => { chunks.push(chunk); process.stdout.write(chunk) })
    child.stderr.on('data', (chunk) => { chunks.push(chunk); process.stderr.write(chunk) })
    child.on('error', async (error) => {
      clearTimeout(timer)
      const text = chunks.map((chunk) => chunk.toString()).join('')
      await writeFile(logPath, text)
      resolveResult({ status: error.code === 'ENOENT' ? 'blocked' : 'failed', exitCode: null, timedOut: false, error: error.code ?? error.name, summary: error.code === 'ENOENT' ? 'Docker CLI is not installed or not on PATH.' : error.name, command: ['docker', ...args], log: `logs/${logPath.split('/').at(-1)}` })
    })
    child.on('close', async (code, signal) => {
      clearTimeout(timer)
      const text = chunks.map((chunk) => chunk.toString()).join('')
      await writeFile(logPath, text)
      resolveResult({ status: expired ? 'blocked' : code === 0 ? 'passed' : 'failed', exitCode: code, signal, timedOut: expired, summary: expired ? `Timed out after ${timeoutMs} ms.` : sanitizedSummary(text), command: ['docker', ...args], log: `logs/${logPath.split('/').at(-1)}` })
    })
  })
}

const preflight = await execute('version', ['version', '--format', '{{json .Server}}'], timeoutValues.version)
const dockerResources = preflight.status === 'passed'
  ? await execute('resources', ['info', '--format', '{{.NCPU}} CPUs; memory={{.MemTotal}} bytes; cgroup={{.CgroupVersion}}; {{.OSType}}/{{.Architecture}}'], timeoutValues.version)
  : { status: 'blocked', summary: 'Docker daemon preflight did not pass.' }
const composeVersion = preflight.status === 'passed'
  ? await execute('compose-version', ['compose', 'version', '--short'], timeoutValues.version)
  : { status: 'blocked', summary: 'Docker daemon preflight did not pass.' }
const configuration = preflight.status === 'passed'
  ? await execute('config', ['compose', 'config', '--quiet'], timeoutValues.config)
  : { status: 'blocked', summary: 'Docker daemon preflight did not pass.' }

let appBuild = { status: 'blocked', summary: 'Not attempted because Docker preflight/configuration was blocked.' }
let qaRun = { status: 'blocked', summary: 'Not run because the app image did not start.' }
let images = []
let teardown = { status: 'not-run', summary: 'No project resources were started.' }
if (preflight.status === 'passed' && configuration.status === 'passed') {
  appBuild = await execute('compose-up-app', ['compose', 'up', '-d', '--build', 'app'], timeoutValues.appBuild)
  if (appBuild.status === 'passed') {
    qaRun = await execute('compose-run-qa', ['compose', 'run', '--rm', 'qa'], timeoutValues.qaRun)
    const inspected = await execute('inspect-images', ['image', 'inspect', '--format', '{{.Id}} {{json .RepoDigests}}', 'qr-studio-s005-app:local', 'qr-studio-s005-qa:local'], timeoutValues.inspect)
    images = inspected.status === 'passed' ? inspected.summary : []
  }
  teardown = await execute('compose-down', ['compose', 'down'], timeoutValues.teardown)
}

const composeFile = await readFile(join(repoRoot, 'compose.yaml'), 'utf8').catch(() => '')
const baseReferences = {}
for (const name of ['Dockerfile', 'Dockerfile.qa']) {
  const contents = await readFile(join(repoRoot, name), 'utf8').catch(() => '')
  baseReferences[name] = [...contents.matchAll(/^FROM\s+([^\s]+)(?:\s+AS\s+[^\s]+)?\s*$/gimu)].map((match) => match[1])
}
const blocker = qaRun.status === 'passed' ? null : qaRun.status !== 'blocked' ? qaRun.summary : appBuild.status !== 'passed' ? appBuild.summary : configuration.status !== 'passed' ? configuration.summary : preflight.summary || 'Docker QA was not executed.'
const dockerResult = {
  schemaVersion: 1,
  recordedAt: new Date().toISOString(),
  commit: auditedCommit,
  dockerServer: preflight,
  dockerResources,
  composeVersion,
  composeConfiguration: configuration,
  imageBaseReferences: baseReferences,
  compose: { appBuild, run: qaRun, images, teardown, privateNetworkConfigured: /internal:\s*true/u.test(composeFile), publishedPortsConfigured: /ports:/u.test(composeFile) },
  artifactDirectory: relative(artifactRoot, dockerArtifactRoot),
  blocker,
  notRunRemotely: true,
}
await writeFile(join(artifactRoot, 'docker-execution.json'), JSON.stringify(dockerResult, null, 2) + '\n')

let reportRunPath = join(artifactRoot, 'run.json')
if (artifactHostRoot !== artifactRoot) {
  const mountedEntries = await readdir(artifactHostRoot).catch(() => [])
  if (mountedEntries.length) {
    await mkdir(dockerArtifactRoot, { recursive: true })
    await cp(artifactHostRoot, dockerArtifactRoot, { recursive: true, force: true })
    await writeFile(join(dockerArtifactRoot, 'docker-execution.json'), JSON.stringify(dockerResult, null, 2) + '\n')
    reportRunPath = join(dockerArtifactRoot, 'run.json')
  }
}

const runPath = join(artifactRoot, 'run.json')
try {
  await readFile(runPath, 'utf8')
} catch {
  await writeFile(runPath, JSON.stringify({
    schemaVersion: 1,
    runId: `docker-preflight-${Date.now()}`,
    status: 'partial',
    startedAt: dockerResult.recordedAt,
    endedAt: dockerResult.recordedAt,
    commit: dockerResult.commit,
    fatalError: null,
    environment: { composeMode: false, node: process.version, host: { platform: process.platform, architecture: process.arch }, configuredImageBases: baseReferences, baseUrl: null, limits: {} },
    browsers: {}, bundle: null,
    dependencyAudit: { status: 'blocked', reason: 'Docker QA did not create a run; no result file exists.' },
    steps: [], memorySessions: [], paths: {},
    privacy: { userContentUploaded: false, externalRequestsInStress: [] },
    physicalGates: ['CA-005-02', 'CA-005-03', 'CA-005-04', 'CA-005-06', 'CA-005-07', 'CA-005-10'].map((criterion) => ({ criterion, status: 'BLOCKED', reason: 'Physical evidence has not been submitted.' })),
  }, null, 2) + '\n')
}

if (reportRunPath === join(dockerArtifactRoot, 'run.json')) {
  await import('./report.mjs').then(({ generateReport }) => generateReport(reportRunPath))
} else {
  await import('./report.mjs').then(({ generateReport }) => generateReport(runPath))
}
process.stdout.write(`Docker QA ${qaRun.status}; offline report refreshed under ${join(dirname(reportRunPath), 'reports')}\n`)
