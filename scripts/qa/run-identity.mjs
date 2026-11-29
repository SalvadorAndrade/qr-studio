import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join, relative, resolve } from 'node:path'

const RUN_ID_PATTERN = /^qa-[a-z0-9t-]{18,80}$/u

export function createRunId(now = new Date(), uuid = randomUUID()) {
  const timestamp = now.toISOString().replace(/[-:.]/gu, '').toLowerCase()
  const suffix = String(uuid).replace(/[^a-f0-9]/giu, '').toLowerCase()
  if (suffix.length !== 32) throw new TypeError('A run ID requires a full 32-character UUID entropy suffix.')
  return `qa-${timestamp}-${suffix}`
}

export function assertRunId(runId) {
  if (typeof runId !== 'string' || !RUN_ID_PATTERN.test(runId)) {
    throw new TypeError('Run ID is missing or invalid.')
  }
  return runId
}

export function composeProjectForRun(runId) {
  assertRunId(runId)
  return `qr-s005-${runId.slice(3)}`
}

export async function createRunDirectory(artifactBase, runId) {
  assertRunId(runId)
  const root = resolve(artifactBase)
  await mkdir(root, { recursive: true })
  const runDirectory = join(root, runId)
  await mkdir(runDirectory, { recursive: false })
  return runDirectory
}

export async function sha256File(filePath) {
  const bytes = await readFile(filePath)
  return createHash('sha256').update(bytes).digest('hex')
}

export async function hashDirectory(directory, { exclude = [] } = {}) {
  const root = resolve(directory)
  const ignored = new Set(exclude)
  const files = []
  async function visit(current) {
    const entries = await readdir(current, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const fullPath = join(current, entry.name)
      const name = relative(root, fullPath).split('\\').join('/')
      if (ignored.has(name)) continue
      if (entry.isDirectory()) await visit(fullPath)
      else if (entry.isFile()) {
        const bytes = await readFile(fullPath)
        files.push({ path: name, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') })
      }
    }
  }
  await visit(root)
  const digest = createHash('sha256')
  for (const file of files) digest.update(`${file.path}\0${file.sha256}\0${file.bytes}\n`)
  return { files, sha256: digest.digest('hex') }
}

function gitValue(args, cwd, fallback = null) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return fallback }
}

export function captureWorkspace(cwd) {
  const commit = gitValue(['rev-parse', 'HEAD'], cwd, 'unknown')
  const baseCommit = gitValue(['rev-parse', 'origin/main'], cwd, null)
  const statusText = gitValue(['status', '--porcelain=v1', '--untracked-files=normal'], cwd, null)
  const statusLines = statusText === null || statusText === '' ? [] : statusText.split('\n')
  return {
    commit,
    baseCommit,
    clean: statusText === '',
    statusReadable: statusText !== null,
    changedPathCount: statusLines.length,
  }
}

export async function createInitialManifest({ runId, cwd, startedAt = new Date().toISOString(), packageLockPath = join(cwd, 'package-lock.json') }) {
  const workspace = captureWorkspace(cwd)
  return {
    schemaVersion: 1,
    runId: assertRunId(runId),
    commit: workspace.commit,
    baseCommit: workspace.baseCommit,
    startedAt,
    workspace: {
      clean: workspace.clean,
      statusReadable: workspace.statusReadable,
      changedPathCount: workspace.changedPathCount,
    },
    packageLockSha256: await sha256File(packageLockPath),
    appImageId: null,
    qaImageId: null,
    appRevision: null,
    appRunId: null,
    dist: null,
    evidence: [],
  }
}

export async function writeJsonAtomic(filePath, value) {
  const tempPath = `${filePath}.tmp-${randomUUID()}`
  await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' })
  await import('node:fs/promises').then(({ rename }) => rename(tempPath, filePath))
}

export async function fileExists(filePath) {
  try { return (await stat(filePath)).isFile() } catch { return false }
}
