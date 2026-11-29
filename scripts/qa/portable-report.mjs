import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { renderHtml, renderSummary } from './report.mjs'

const ABSOLUTE_PATH = /(?:\b[A-Za-z]:\\(?:Users|Documents and Settings)\\[^\s"'<>]+|\/(?:Users|home|private|tmp|var(?:\/folders|\/tmp)?|Applications|Volumes)\/[^\s"'<>]+)/giu
const IPV4 = /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/gu
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu
const TOKEN = /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|npm_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._~+/-]+=*)\b/giu

function sanitizeString(value) {
  return value
    .replace(ABSOLUTE_PATH, '[redacted-local-path]')
    .replace(IPV4, '[redacted-ip]')
    .replace(EMAIL, '[redacted-email]')
    .replace(TOKEN, '[redacted-token]')
}

export function sanitizePortableValue(value) {
  if (typeof value === 'string') return sanitizeString(value)
  if (Array.isArray(value)) return value.map(sanitizePortableValue)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [sanitizeString(key), sanitizePortableValue(item)]))
  return value
}

async function selectScreenshots(artifactRoot) {
  const directory = join(artifactRoot, 'screenshots')
  const preferred = ['sprint-005-production-desktop.png', 'sprint-005-production-mobile.png']
  const entries = await readdir(directory).catch(() => [])
  const selected = []
  for (const name of preferred) {
    if (!entries.includes(name)) continue
    const path = join(directory, name)
    const info = await stat(path).catch(() => null)
    if (!info?.isFile() || info.size < 1 || info.size > 4 * 1024 * 1024) continue
    const bytes = await readFile(path)
    selected.push({ alt: name.includes('mobile') ? 'Editor móvil en build de producción' : 'Editor de escritorio en build de producción', dataUri: `data:image/png;base64,${bytes.toString('base64')}` })
  }
  return selected
}

function inspectPortableHtml(html) {
  const problems = []
  if (/<(?:script|link|img|iframe|source)\b[^>]*(?:src|href)=['"](?:https?:)?\/\//iu.test(html)) problems.push('Portable HTML contains an external resource reference.')
  if (/(?:src|href)=['"](?:\.\.?\/|\/)[^#][^'"]*/iu.test(html)) problems.push('Portable HTML contains a file link that is not embedded or anchored.')
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/giu)].map((match) => match[1]))
  for (const match of html.matchAll(/<a\b[^>]*href="#([^"]+)"/giu)) if (!ids.has(match[1])) problems.push(`Portable HTML anchor is unresolved: ${match[1]}.`)
  if (/\b(?:Users|home)\/[A-Za-z0-9._-]+/u.test(html)) problems.push('Portable HTML contains a personal home path.')
  if (/\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|npm_[A-Za-z0-9]{20,})\b/u.test(html)) problems.push('Portable HTML contains a credential-like token.')
  return { passed: problems.length === 0, problems }
}

export async function generatePortableReview({ model, artifactRoot, outputDirectory } = {}) {
  if (!model || typeof model !== 'object' || !model.run?.runId || !Array.isArray(model.gates)) throw new TypeError('A validated QA report model is required.')
  const root = resolve(artifactRoot)
  const output = resolve(outputDirectory)
  if (!output.startsWith(`${root}/`)) throw new TypeError('Portable report output must be inside this run directory.')
  const portableModel = sanitizePortableValue(model)
  const screenshots = await selectScreenshots(root)
  const html = renderHtml(portableModel, { portable: true, screenshots })
  const json = `${JSON.stringify(portableModel, null, 2)}\n`
  const markdown = renderSummary(portableModel)
  const inspection = inspectPortableHtml(html)
  if (!inspection.passed) throw new Error(`Portable report validation failed: ${inspection.problems.join(' ')}`)

  await mkdir(output, { recursive: true })
  const outputs = []
  for (const [name, contents] of [['index.html', html], ['report.json', json], ['summary.md', markdown]]) {
    const bytes = Buffer.from(contents)
    await writeFile(join(output, name), bytes)
    outputs.push({ name, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  const checksums = `${outputs.map((item) => `${item.sha256}  ${item.name}`).join('\n')}\n`
  await writeFile(join(output, 'SHA256SUMS'), checksums)
  const checks = await Promise.all(outputs.map(async (item) => {
    const bytes = await readFile(join(output, item.name))
    return createHash('sha256').update(bytes).digest('hex') === item.sha256
  }))
  if (checks.some((passed) => !passed)) throw new Error('Portable report hash verification failed.')
  return { status: 'passed', directory: output, outputs, screenshots: screenshots.length, htmlInspection: inspection }
}

export async function verifyPortableReview(directory, expectedRunId) {
  const root = resolve(directory)
  const problems = []
  const names = ['index.html', 'report.json', 'summary.md']
  let manifestText = ''
  try { manifestText = await readFile(join(root, 'SHA256SUMS'), 'utf8') } catch { problems.push('Portable SHA256SUMS is absent.') }
  const checksums = new Map(manifestText.split('\n').filter(Boolean).map((line) => {
    const match = line.match(/^([a-f0-9]{64}) {2}([A-Za-z0-9._-]+)$/u)
    return match ? [match[2], match[1]] : ['', '']
  }))
  for (const name of names) {
    if (!checksums.has(name)) { problems.push(`Portable hash entry is missing: ${name}.`); continue }
    try {
      const bytes = await readFile(join(root, name))
      if (createHash('sha256').update(bytes).digest('hex') !== checksums.get(name)) problems.push(`Portable hash mismatch: ${name}.`)
    } catch { problems.push(`Portable file is missing: ${name}.`) }
  }
  try {
    const model = JSON.parse(await readFile(join(root, 'report.json'), 'utf8'))
    if (model.run?.runId !== expectedRunId || model.contract?.status === undefined) problems.push('Portable JSON identity or contract status is invalid.')
    const html = await readFile(join(root, 'index.html'), 'utf8')
    const inspection = inspectPortableHtml(html)
    if (!inspection.passed) problems.push(...inspection.problems)
    if (!html.includes(`Run <code>${expectedRunId}</code>`)) problems.push('Portable HTML Run ID does not match portable JSON.')
  } catch { problems.push('Portable JSON or HTML is absent or invalid.') }
  return { passed: problems.length === 0, problems }
}

export { inspectPortableHtml }
