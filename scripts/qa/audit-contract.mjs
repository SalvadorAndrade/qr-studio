const SEVERITIES = ['info', 'low', 'moderate', 'high', 'critical']
const REGISTRY = 'https://registry.npmjs.org/'
const SHA256 = /^[a-f0-9]{64}$/u

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function integer(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function parsedDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT/u.test(value)) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? time : null
}

export function summarizeNpmAudit(raw, processExitCode) {
  if (!isRecord(raw) || !isRecord(raw.metadata) || !isRecord(raw.metadata.vulnerabilities) || !isRecord(raw.metadata.dependencies)) {
    return { status: 'blocked', processExitCode: Number.isInteger(processExitCode) ? processExitCode : null, totals: null, dependencyCounts: null, vulnerabilities: [], error: 'npm audit JSON is missing required metadata.' }
  }
  const metadata = raw.metadata.vulnerabilities
  const totals = Object.fromEntries([...SEVERITIES, 'total'].map((key) => [key, metadata[key]]))
  const vulnerabilities = Object.entries(raw.vulnerabilities ?? {}).map(([name, item]) => ({
    name,
    severity: item?.severity ?? 'unknown',
    isDirect: Boolean(item?.isDirect),
    range: item?.range ?? null,
  }))
  const total = totals.total
  const status = Number.isSafeInteger(total) ? total === 0 ? 'passed' : 'findings' : 'blocked'
  return {
    status,
    processExitCode: Number.isInteger(processExitCode) ? processExitCode : null,
    totals,
    dependencyCounts: raw.metadata.dependencies,
    vulnerabilities,
    error: status === 'blocked' ? 'npm audit returned an invalid vulnerability total.' : null,
  }
}

export function evaluateAuditEvidence(evidence, {
  runId,
  lockfileSha256,
  runStartedAt,
  now = Date.now(),
  maxAgeMs = 30 * 60 * 1000,
  registry = REGISTRY,
} = {}) {
  const reasons = []
  if (!isRecord(evidence)) return { status: 'missing', passed: false, reasons: ['Audit evidence is absent or not an object.'] }
  if (evidence.schemaVersion !== 2 || evidence.executed !== true) reasons.push('Audit schema or executed marker is invalid.')
  if (typeof runId !== 'string' || evidence.runId !== runId) reasons.push('Audit Run ID does not match the current execution.')
  if (!SHA256.test(evidence.lockfileSha256 ?? '') || evidence.lockfileSha256 !== lockfileSha256) reasons.push('Audit lockfile SHA-256 is missing or mismatched.')
  if (evidence.registry !== registry) reasons.push('Audit registry is missing or unexpected.')
  if (typeof evidence.node !== 'string' || !/^v?\d+\.\d+\.\d+/u.test(evidence.node)) reasons.push('Node version is missing or malformed.')
  if (typeof evidence.npmVersion !== 'string' || !/^\d+\.\d+\.\d+/u.test(evidence.npmVersion)) reasons.push('npm version is missing or malformed.')

  const audit = evidence.audit
  if (!isRecord(audit)) reasons.push('Audit result object is absent.')
  const totals = audit?.totals
  const dependencies = audit?.dependencyCounts
  if (!isRecord(totals) || ![...SEVERITIES, 'total'].every((key) => integer(totals[key]))) {
    reasons.push('Vulnerability severities or total are missing or malformed.')
  } else if (SEVERITIES.reduce((sum, key) => sum + totals[key], 0) !== totals.total) {
    reasons.push('Vulnerability severity counts do not sum to the total.')
  }
  if (!isRecord(dependencies) || !integer(dependencies.total) || dependencies.total < 1) reasons.push('Dependency metadata total is missing or malformed.')
  if (!Array.isArray(audit?.vulnerabilities)) reasons.push('Vulnerability detail list is absent.')
  else if (audit.vulnerabilities.some((item) => !isRecord(item) || typeof item.name !== 'string' || !SEVERITIES.includes(item.severity))) reasons.push('A vulnerability detail has an invalid identity or severity.')
  if (!Number.isInteger(audit?.processExitCode)) reasons.push('npm audit process exit code is absent.')
  if (typeof audit?.error !== 'string' && audit?.error !== null) reasons.push('Audit error field is malformed.')

  const started = parsedDate(evidence.startedAt)
  const completed = parsedDate(evidence.completedAt)
  const runStart = parsedDate(runStartedAt)
  if (started === null || completed === null || completed < started || completed > now + 5 * 60 * 1000) reasons.push('Audit timestamps are invalid or out of order.')
  if (runStart === null || completed === null || completed < runStart - 5 * 60 * 1000 || now - completed > maxAgeMs) reasons.push('Audit evidence is stale or does not belong to the current run window.')

  const licenses = evidence.licenses
  if (!isRecord(licenses) || !Array.isArray(licenses.entries) || !integer(licenses.packagesScanned) || licenses.packagesScanned < 1 || licenses.packagesScanned !== licenses.entries.length || !integer(licenses.packagesWithUndeclaredLicense)) {
    reasons.push('License inventory is missing or inconsistent.')
  } else {
    const missing = licenses.entries.filter((item) => ['UNDECLARED', 'PACKAGE_METADATA_MISSING'].includes(item?.license)).length
    if (missing !== licenses.packagesWithUndeclaredLicense) reasons.push('Undeclared-license count does not match the package inventory.')
  }

  if (reasons.length) return { status: 'invalid', passed: false, reasons }
  if (audit.status === 'blocked' || audit.error !== null) return { status: 'blocked', passed: false, reasons: [audit.error ?? 'npm audit could not query the registry.'] }

  const total = totals.total
  if ((total === 0 && (audit.status !== 'passed' || audit.processExitCode !== 0))
    || (total > 0 && (audit.status !== 'findings' || audit.processExitCode === 0))) {
    return { status: 'invalid', passed: false, reasons: ['Audit status, findings total and npm exit code are inconsistent.'] }
  }
  if (total > 0) return { status: 'findings', passed: false, reasons: [`npm audit reported ${total} unresolved vulnerability finding(s).`] }
  return { status: 'passed', passed: true, reasons: [] }
}

export { REGISTRY, SEVERITIES }
