import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const execFileAsync = promisify(execFile)
const root = process.cwd()
const outputPath = process.argv[2] ?? '.qa-artifacts/audit/latest.json'
const registry = 'https://registry.npmjs.org/'

function tally(values) {
  return Object.entries(values.reduce((counts, value) => ({ ...counts, [value]: (counts[value] ?? 0) + 1 }), {}))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, count]) => ({ name, count }))
}

async function licenseInventory() {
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
          ? metadata.licenses.map((entry) => typeof entry === 'string' ? entry : entry?.type).filter(Boolean).join(' OR ')
          : 'UNDECLARED'
      inventory.push({ name: metadata.name ?? path.replace(/^node_modules\//u, ''), version: metadata.version ?? locked.version ?? 'unknown', license, licenseSource: 'installed package.json', scope: locked.dev ? 'development' : 'runtime-or-optional', optional: Boolean(locked.optional) })
    } catch {
      inventory.push({ name: path.replace(/^node_modules\//u, ''), version: locked.version ?? 'unknown', license: 'PACKAGE_METADATA_MISSING', licenseSource: 'metadata lookup pending', scope: locked.dev ? 'development' : 'runtime-or-optional', optional: Boolean(locked.optional) })
    }
  }
  const missing = inventory.filter((entry) => entry.license === 'UNDECLARED' || entry.license === 'PACKAGE_METADATA_MISSING')
  for (let offset = 0; offset < missing.length; offset += 6) {
    await Promise.all(missing.slice(offset, offset + 6).map(async (entry) => {
      try {
        const { stdout } = await execFileAsync('npm', ['view', `${entry.name}@${entry.version}`, 'license', '--json', '--registry', registry], { cwd: root, maxBuffer: 1024 * 1024, env: process.env })
        const value = JSON.parse(stdout)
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
  const licenses = tally(inventory.map((entry) => entry.license))
  return {
    packagesScanned: inventory.length,
    packagesWithUndeclaredLicense: inventory.filter((entry) => entry.license === 'UNDECLARED' || entry.license === 'PACKAGE_METADATA_MISSING').length,
    byLicense: licenses,
    byScope: {
      runtimeOrOptional: inventory.filter((entry) => entry.scope === 'runtime-or-optional').length,
      development: inventory.filter((entry) => entry.scope === 'development').length,
    },
    entries: inventory.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version)),
    limitation: 'Package-declared SPDX/license metadata only; this is an inventory, not a legal opinion or source-level license audit.',
  }
}

function summarizeAudit(raw) {
  const vulnerabilities = Object.entries(raw.vulnerabilities ?? {}).map(([name, item]) => ({
    name,
    severity: item.severity ?? 'unknown',
    isDirect: Boolean(item.isDirect),
    range: item.range ?? null,
    via: (item.via ?? []).map((entry) => typeof entry === 'string' ? entry : { title: entry.title, url: entry.url, range: entry.range }),
    fixAvailable: item.fixAvailable ?? false,
  }))
  return {
    status: (raw.metadata?.vulnerabilities?.total ?? vulnerabilities.length) === 0 ? 'passed' : 'findings',
    totals: raw.metadata?.vulnerabilities ?? { total: vulnerabilities.length },
    dependencyCounts: raw.metadata?.dependencies ?? null,
    vulnerabilities,
    advisoriesExcludedFromReport: false,
    updateOrFixApplied: false,
  }
}

const startedAt = new Date().toISOString()
let audit
let auditError = null
try {
  const { stdout } = await execFileAsync('npm', ['audit', '--json', '--registry', registry], { cwd: root, maxBuffer: 20 * 1024 * 1024, env: process.env })
  audit = summarizeAudit(JSON.parse(stdout))
} catch (error) {
  const output = error?.stdout ?? ''
  try {
    audit = summarizeAudit(JSON.parse(output))
  } catch {
    audit = { status: 'blocked', totals: null, dependencyCounts: null, vulnerabilities: [], updateOrFixApplied: false }
    auditError = error?.code === 'ENOTFOUND' || error?.code === 'ECONNREFUSED' || error?.code === 'ETIMEDOUT'
      ? `Registry unavailable (${error.code}).`
      : 'npm audit could not produce a parseable JSON result.'
  }
}

const result = {
  schemaVersion: 1,
  executed: true,
  startedAt,
  completedAt: new Date().toISOString(),
  node: process.version,
  npm: (await execFileAsync('npm', ['--version'], { cwd: root })).stdout.trim(),
  registry,
  mode: 'online npm audit; package names and versions are sent to the public npm registry as normal audit metadata; no payloads, images, secrets, or user data are sent',
  audit: { ...audit, error: auditError },
  licenses: await licenseInventory(),
}
await mkdir(dirname(outputPath), { recursive: true })
await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n')
process.stdout.write(JSON.stringify({ outputPath, status: result.audit.status, vulnerabilities: result.audit.totals?.total ?? null, licensesScanned: result.licenses.packagesScanned, undeclaredLicenses: result.licenses.packagesWithUndeclaredLicense }) + '\n')
if (result.audit.status === 'blocked') process.exitCode = 2
