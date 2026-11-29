import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REGISTRY, summarizeNpmAudit } from './audit-contract.mjs'
import { captureWorkspace, sha256File } from './run-identity.mjs'

const execFileAsync = promisify(execFile)

function tally(values) {
  const counts = new Map()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count }))
}

async function licenseInventory(root, exec = execFileAsync) {
  const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'))
  const inventory = []
  for (const [path, locked] of Object.entries(lock.packages ?? {})) {
    if (!path.startsWith('node_modules/') || locked.link) continue
    const packageFile = join(root, path, 'package.json')
    try {
      const metadata = JSON.parse(await readFile(packageFile, 'utf8'))
      const license = typeof metadata.license === 'string'
        ? metadata.license
        : metadata.license && typeof metadata.license.type === 'string'
          ? metadata.license.type
          : metadata.license && typeof metadata.license.spdx === 'string'
            ? metadata.license.spdx
            : Array.isArray(metadata.licenses)
              ? metadata.licenses.map((entry) => typeof entry === 'string' ? entry : entry?.type).filter(Boolean).join(' OR ') || 'UNDECLARED'
              : 'UNDECLARED'
      inventory.push({ name: metadata.name ?? path.replace(/^node_modules\//u, ''), version: metadata.version ?? locked.version ?? 'unknown', license, licenseSource: 'installed package.json', scope: locked.dev ? 'development' : 'runtime-or-optional', optional: Boolean(locked.optional) })
    } catch {
      inventory.push({ name: path.replace(/^node_modules\//u, ''), version: locked.version ?? 'unknown', license: 'PACKAGE_METADATA_MISSING', licenseSource: 'installed metadata unavailable', scope: locked.dev ? 'development' : 'runtime-or-optional', optional: Boolean(locked.optional) })
    }
  }
  const missing = inventory.filter((entry) => entry.license === 'UNDECLARED' || entry.license === 'PACKAGE_METADATA_MISSING')
  for (let offset = 0; offset < missing.length; offset += 6) {
    await Promise.all(missing.slice(offset, offset + 6).map(async (entry) => {
      try {
        const result = await exec('npm', ['view', `${entry.name}@${entry.version}`, 'license', '--json', '--registry', REGISTRY], { cwd: root, maxBuffer: 1024 * 1024, timeout: 30_000, env: process.env })
        const value = JSON.parse(result.stdout)
        const declared = typeof value === 'string' ? value : typeof value?.type === 'string' ? value.type : null
        if (declared) {
          entry.license = declared
          entry.licenseSource = 'public npm registry metadata'
        } else {
          entry.licenseSource = 'no license declaration in installed package or npm registry metadata'
        }
      } catch {
        entry.licenseSource = 'npm registry license lookup unavailable; declaration remains unknown'
      }
    }))
  }
  const missingAfterLookup = inventory.filter((entry) => entry.license === 'UNDECLARED' || entry.license === 'PACKAGE_METADATA_MISSING')
  return {
    packagesScanned: inventory.length,
    packagesWithUndeclaredLicense: missingAfterLookup.length,
    byLicense: tally(inventory.map((entry) => entry.license)),
    byScope: {
      runtimeOrOptional: inventory.filter((entry) => entry.scope === 'runtime-or-optional').length,
      development: inventory.filter((entry) => entry.scope === 'development').length,
    },
    entries: inventory.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version)),
    limitation: 'Package-declared SPDX/license metadata only; this is an inventory, not a legal opinion or source-level license audit.',
  }
}

function errorCode(error) {
  return Number.isInteger(error?.code) ? error.code : null
}

export async function runOnlineAudit({ root = process.cwd(), outputPath, runId, commit, registry = REGISTRY, timeoutMs = 5 * 60 * 1000, exec = execFileAsync } = {}) {
  const repositoryRoot = resolve(root)
  const target = resolve(outputPath ?? join(repositoryRoot, '.qa-artifacts', 'audit.json'))
  const workspace = captureWorkspace(repositoryRoot)
  const lockfileSha256 = await sha256File(join(repositoryRoot, 'package-lock.json'))
  const node = process.version
  let npmVersion = null
  let processExitCode
  let audit
  let auditFailure = null
  const auditStartedAt = new Date().toISOString()

  try {
    npmVersion = (await exec('npm', ['--version'], { cwd: repositoryRoot, maxBuffer: 1024 * 1024, timeout: 30_000 })).stdout.trim()
    try {
      const result = await exec('npm', ['audit', '--json', '--registry', registry], { cwd: repositoryRoot, maxBuffer: 20 * 1024 * 1024, timeout: timeoutMs, env: process.env })
      audit = summarizeNpmAudit(JSON.parse(result.stdout), 0)
    } catch (error) {
      processExitCode = errorCode(error)
      const output = String(error?.stdout ?? '')
      try {
        audit = summarizeNpmAudit(JSON.parse(output), processExitCode)
        if (audit.status === 'blocked') auditFailure = audit.error
      } catch {
        const code = typeof error?.code === 'string' ? error.code : null
        audit = { status: 'blocked', processExitCode, totals: null, dependencyCounts: null, vulnerabilities: [], error: code ? `npm audit could not contact or complete the registry (${code}).` : 'npm audit returned invalid or absent JSON.' }
        auditFailure = audit.error
      }
    }
  } catch (error) {
    audit = { status: 'blocked', processExitCode: null, totals: null, dependencyCounts: null, vulnerabilities: [], error: error instanceof Error ? `npm version lookup failed (${error.name}).` : 'npm version lookup failed.' }
    auditFailure = audit.error
  }

  let licenses
  try {
    licenses = await licenseInventory(repositoryRoot, exec)
  } catch (error) {
    licenses = { packagesScanned: 0, packagesWithUndeclaredLicense: 0, byLicense: [], byScope: { runtimeOrOptional: 0, development: 0 }, entries: [], limitation: error instanceof Error ? `License inventory failed (${error.name}).` : 'License inventory failed.' }
  }
  const evidence = {
    schemaVersion: 2,
    executed: true,
    runId: runId ?? 'unassigned',
    commit: commit ?? workspace.commit,
    startedAt: auditStartedAt,
    completedAt: new Date().toISOString(),
    node,
    npmVersion,
    registry,
    mode: 'online npm audit; package names and versions are sent to the public npm registry as normal audit metadata; no payloads, images, secrets, or user data are sent',
    lockfileSha256,
    audit: { ...audit, error: auditFailure ?? audit.error ?? null },
    licenses,
  }
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, `${JSON.stringify(evidence, null, 2)}\n`, { flag: 'wx' })
  const summary = { output: basename(target), runId: evidence.runId, status: evidence.audit.status, processExitCode: evidence.audit.processExitCode, vulnerabilities: evidence.audit.totals?.total ?? null, licensesScanned: licenses.packagesScanned, undeclaredLicenses: licenses.packagesWithUndeclaredLicense }
  process.stdout.write(`${JSON.stringify(summary)}\n`)
  return { evidence, status: evidence.audit.status, exitCode: evidence.audit.status === 'passed' ? 0 : evidence.audit.status === 'findings' ? 1 : 2 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [outputPath, runId, commit] = process.argv.slice(2)
  const result = await runOnlineAudit({ outputPath, runId, commit })
  process.exitCode = result.exitCode
}

export { licenseInventory }
