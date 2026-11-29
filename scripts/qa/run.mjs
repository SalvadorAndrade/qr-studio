import { spawn, execFileSync } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { join, relative, resolve } from 'node:path'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import { measureCgroupSession } from './cgroup.mjs'

const repoRoot = resolve(process.cwd())
const artifactsRoot = resolve(process.env.QA_ARTIFACTS_DIR ?? '.qa-artifacts')
const logsDirectory = join(artifactsRoot, 'logs')
const reportDirectory = join(artifactsRoot, 'reports')
const testResultsDirectory = join(artifactsRoot, 'test-results')
const playwrightHtmlDirectory = join(artifactsRoot, 'playwright-html')
const screenshotsDirectory = join(artifactsRoot, 'screenshots')
const startedAt = new Date().toISOString()
const runId = `${startedAt.replace(/[^0-9TZ]/gu, '')}-${Math.random().toString(36).slice(2, 8)}`
const steps = []
const memorySessions = []
let fatalError = null

for (const directory of [logsDirectory, reportDirectory, testResultsDirectory, playwrightHtmlDirectory, screenshotsDirectory]) {
  await mkdir(directory, { recursive: true })
}

function gitValue(args, fallback) {
  try { return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return fallback }
}

function safeName(value) {
  return value.replace(/[^a-z0-9_-]+/giu, '-').replace(/^-|-$/gu, '').toLowerCase()
}

function runCommand(id, command, args, extraEnv = {}) {
  return new Promise((resolveResult) => {
    const started = Date.now()
    const logPath = join(logsDirectory, `${safeName(id)}.log`)
    const log = createWriteStream(logPath)
    const child = spawn(command, args, {
      cwd: repoRoot,
      env: {
        ...process.env,
        QA_ARTIFACTS_DIR: artifactsRoot,
        PLAYWRIGHT_OUTPUT_DIR: testResultsDirectory,
        QA_JSON_REPORT: join(artifactsRoot, 'playwright-results.json'),
        QA_PLAYWRIGHT_HTML_DIR: playwrightHtmlDirectory,
        QA_REPORT_ARTIFACTS: '1',
        ...extraEnv,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const forward = (stream, chunk) => {
      log.write(chunk)
      stream.write(chunk)
    }
    child.stdout.on('data', (chunk) => forward(process.stdout, chunk))
    child.stderr.on('data', (chunk) => forward(process.stderr, chunk))
    child.on('error', (error) => {
      log.end()
      const item = { id, command: [command, ...args].join(' '), status: 'blocked', exitCode: null, durationMs: Date.now() - started, log: relative(artifactsRoot, logPath), error: error.code ?? error.name }
      steps.push(item)
      resolveResult(item)
    })
    child.on('close', (code, signal) => {
      log.end()
      const item = { id, command: [command, ...args].join(' '), status: code === 0 ? 'passed' : 'failed', exitCode: code, signal, durationMs: Date.now() - started, log: relative(artifactsRoot, logPath) }
      steps.push(item)
      resolveResult(item)
    })
  })
}

async function bytesInTree(directory) {
  const files = []
  async function walk(current) {
    let entries
    try { entries = await readdir(current, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) await walk(path)
      else files.push(path)
    }
  }
  await walk(directory)
  return files
}

async function bundleMetrics() {
  const distDirectory = join(repoRoot, 'dist')
  const allFiles = await bytesInTree(distDirectory)
  const jsFiles = allFiles.filter((path) => path.endsWith('.js'))
  const assetByBasename = new Map(jsFiles.map((path) => [path.split('/').at(-1), path]))
  const html = await readFile(join(distDirectory, 'index.html'), 'utf8').catch(() => '')
  const entryReferences = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/gu)].map((match) => match[1].split('/').at(-1))
  const initialPaths = new Set()
  const queue = [...entryReferences]
  while (queue.length) {
    const name = queue.shift()
    const path = assetByBasename.get(name)
    if (!path || initialPaths.has(path)) continue
    initialPaths.add(path)
    const source = await readFile(path, 'utf8')
    for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)["']\.\/([^"']+\.js)["']/gu)) {
      if (!source.slice(Math.max(0, match.index - 2), match.index + 10).includes('import(')) queue.push(match[1].split('/').at(-1))
    }
  }
  const summarize = async (files) => {
    let rawBytes = 0
    let gzipBytes = 0
    for (const path of files) {
      const content = await readFile(path)
      rawBytes += content.byteLength
      gzipBytes += gzipSync(content, { level: 9, mtime: 0 }).byteLength
    }
    return { files: files.map((path) => relative(distDirectory, path)), rawBytes, gzipBytes, gzipKB: Number((gzipBytes / 1000).toFixed(2)) }
  }
  const initial = await summarize([...initialPaths])
  const deferred = await summarize(jsFiles.filter((path) => !initialPaths.has(path)))
  const css = await summarize(allFiles.filter((path) => path.endsWith('.css')))
  return {
    measuredFrom: 'Vite production dist generated by the recorded build step; gzip level 9, mtime=0; initial graph follows static JS imports from index.html, dynamic imports and worker chunks remain deferred.',
    initial,
    deferred,
    css,
    budgets: {
      initialMaxKB: 154.85,
      initialStatus: initial.gzipBytes <= 154.85 * 1000 ? 'passed' : 'failed',
      deferredMaxKB: 75,
      deferredStatus: deferred.gzipBytes <= 75 * 1000 ? 'passed' : 'failed',
    },
  }
}

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch { return null }
}

async function environmentSnapshot() {
  let osRelease = null
  try { osRelease = await readFile('/etc/os-release', 'utf8') } catch { /* Non-Linux host. */ }
  const playwrightPackage = await readJson(join(repoRoot, 'node_modules', '@playwright', 'test', 'package.json'))
  const dockerfiles = {}
  for (const name of ['Dockerfile', 'Dockerfile.qa']) {
    const contents = await readFile(join(repoRoot, name), 'utf8').catch(() => '')
    dockerfiles[name] = [...contents.matchAll(/^FROM\s+([^\s]+)(?:\s+AS\s+[^\s]+)?\s*$/gimu)].map((match) => match[1])
  }
  const revision = process.env.GIT_COMMIT ?? gitValue(['rev-parse', 'HEAD'], 'unknown')
  const gitStatus = gitValue(['status', '--porcelain'], 'unknown')
  const dirty = gitStatus === 'unknown' ? 'not-mounted-in-image' : gitStatus !== ''
  let appRevision = null
  try {
    const response = await fetch(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173', { signal: AbortSignal.timeout(3000) })
    appRevision = response.headers.get('x-qrstudio-revision')
  } catch { /* App can be unavailable during preflight and report generation still proceeds. */ }
  return {
    host: { platform: os.platform(), release: os.release(), architecture: os.arch(), cpusVisible: os.cpus().length, memoryVisibleBytes: os.totalmem(), memoryScope: process.env.QA_COMPOSE === '1' ? 'process-visible system/VM memory; actual QA cgroup limit is reported per stress session' : 'developer host memory' },
    containerOsRelease: osRelease?.split('\n').find((line) => line.startsWith('PRETTY_NAME='))?.slice(12, -1) ?? null,
    node: process.version,
    npm: (await runCommand('npm-version', 'npm', ['--version'])).status === 'passed' ? (await readFile(join(logsDirectory, 'npm-version.log'), 'utf8')).trim() : 'unavailable',
    playwright: playwrightPackage?.version ?? 'unknown',
    configuredImageBases: dockerfiles,
    commit: revision,
    workingTreeDirtyAtStart: dirty,
    appRevisionHeader: appRevision,
    composeMode: process.env.QA_COMPOSE === '1',
    baseUrl: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173',
    limits: { appMemory: process.env.APP_MEMORY_LIMIT ?? null, appCpus: process.env.APP_CPUS ?? null, qaMemory: process.env.QA_MEMORY_LIMIT ?? null, qaCpus: process.env.QA_CPUS ?? null, qaShm: process.env.QA_SHM_SIZE ?? null },
  }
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

async function main() {
  let environment
  let browsers
  let bundle
  let dependencyAudit
  try {
    if (process.env.QR_QA_NPM_CI === 'completed') {
      steps.push({ id: 'npm-ci-lockfile', command: 'Dockerfile.qa npm ci', status: 'passed', exitCode: 0, note: 'Successful Docker image build sets this marker only after npm ci returns zero.' })
    } else {
      await runCommand('npm-ci-lockfile', 'npm', ['ci'])
    }
    environment = await environmentSnapshot()
    browsers = await browserVersions()
    const auditPath = process.env.QA_IMPORTED_AUDIT ?? join(artifactsRoot, 'audit/latest.json')
    dependencyAudit = await readJson(auditPath)
    steps.push({
      id: 'online-dependency-audit',
      command: 'node scripts/qa/dependency-audit.mjs (executed before this isolated run)',
      status: dependencyAudit?.audit?.status === 'blocked' || !dependencyAudit ? 'blocked' : 'passed',
      exitCode: dependencyAudit?.audit?.status === 'blocked' || !dependencyAudit ? null : 0,
      advisoryCount: dependencyAudit?.audit?.totals?.total ?? null,
    })

    const installCheck = await runCommand('installed-dependency-tree', 'npm', ['ls', '--depth=0'])
    steps.push({ id: 'npm-ci-at-image-build', status: process.env.QR_QA_NPM_CI === 'completed' ? 'passed' : 'not-run-in-host-mode', note: 'The QA image marks this step only after npm ci completes successfully during Dockerfile.qa build.' })
    if (installCheck.status !== 'passed') fatalError = 'Installed dependency tree check failed.'
    await runCommand('lint', 'npm', ['run', 'lint'])
    await runCommand('typecheck', 'npm', ['run', 'typecheck'])
    await runCommand('unit-tests', 'npm', ['test'])
    const build = await runCommand('production-build', 'npm', ['run', 'build'], { NODE_ENV: 'production' })
    if (build.status === 'passed') bundle = await bundleMetrics()

    await runCommand('e2e-three-engines', 'npx', ['playwright', 'test', '--grep-invert', '@stress'])

    const recoverySeconds = Number(process.env.QA_RECOVERY_SECONDS ?? 60)
    const sampleMs = Number(process.env.QA_MEMORY_SAMPLE_MS ?? 100)
    const baselineSeconds = Number(process.env.QA_BASELINE_SECONDS ?? 10)
    for (const project of ['chromium', 'firefox', 'webkit']) {
      const projectJson = join(artifactsRoot, `stress-playwright-${project}.json`)
      const stressRun = await measureCgroupSession(
        () => runCommand(`stress-${project}`, 'npx', ['playwright', 'test', 'tests/e2e/stress.spec.ts', '--project', project], {
          QA_STRESS_RUN: '1',
          QA_JSON_REPORT: projectJson,
        }),
        { sampleMs, baselineSeconds, recoverySeconds },
      )
      const stressData = await readJson(join(artifactsRoot, 'stress', `${project}.json`))
      memorySessions.push({ project, ...stressRun, stress: stressData })
    }
  } catch (error) {
    fatalError = error instanceof Error ? error.name : 'UnknownError'
  }

  const endedAt = new Date().toISOString()
  const run = {
    schemaVersion: 1,
    runId,
    status: fatalError || steps.some((step) => step.status === 'failed' || step.status === 'blocked' || step.status === 'not-run-in-host-mode') ? 'partial' : 'completed',
    startedAt,
    endedAt,
    commit: process.env.GIT_COMMIT ?? gitValue(['rev-parse', 'HEAD'], 'unknown'),
    fatalError,
    environment: environment ?? {},
    browsers: browsers ?? {},
    bundle: bundle ?? null,
    dependencyAudit: dependencyAudit ? { status: dependencyAudit.audit?.status, totals: dependencyAudit.audit?.totals, dependencyCounts: dependencyAudit.audit?.dependencyCounts, vulnerabilities: dependencyAudit.audit?.vulnerabilities, licenses: { packagesScanned: dependencyAudit.licenses?.packagesScanned, packagesWithUndeclaredLicense: dependencyAudit.licenses?.packagesWithUndeclaredLicense, byLicense: dependencyAudit.licenses?.byLicense, byScope: dependencyAudit.licenses?.byScope, limitation: dependencyAudit.licenses?.limitation }, auditTimestamp: dependencyAudit.completedAt, registry: dependencyAudit.registry, mode: dependencyAudit.mode } : { status: 'blocked', reason: 'No online npm audit evidence was mounted or collected.' },
    steps,
    memorySessions,
    paths: {
      playwrightJson: relative(artifactsRoot, join(artifactsRoot, 'playwright-results.json')),
      playwrightHtml: relative(artifactsRoot, playwrightHtmlDirectory),
      testResults: relative(artifactsRoot, testResultsDirectory),
      screenshots: relative(artifactsRoot, screenshotsDirectory),
      logs: relative(artifactsRoot, logsDirectory),
    },
    privacy: { onlineAuditOnly: true, applicationRunsIsolated: true, userContentUploaded: false, externalRequestsInStress: memorySessions.map((entry) => ({ project: entry.project, count: entry.stress?.externalRequestCount ?? null })) },
    physicalGates: ['CA-005-02', 'CA-005-03', 'CA-005-04', 'CA-005-06', 'CA-005-07', 'CA-005-10'].map((criterion) => ({ criterion, status: 'BLOCKED', reason: 'Requires physical iPhone/Android hardware or a manual accessibility review; container automation is not a substitute.' })),
  }
  const runPath = join(artifactsRoot, 'run.json')
  await writeFile(runPath, JSON.stringify(run, null, 2) + '\n')
  await import('./report.mjs').then(({ generateReport }) => generateReport(runPath))
  process.stdout.write(`QA report: ${join(reportDirectory, 'index.html')}\n`)
  if (run.status !== 'completed') process.exitCode = 1
}

await main()

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && fatalError) process.exitCode = 1
