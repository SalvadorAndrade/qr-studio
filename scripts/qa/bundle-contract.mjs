import { gzipSync } from 'node:zlib'
import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'

const INITIAL_LIMIT_KB = 154.85
const DEFERRED_LIMIT_BYTES = 75_000

export function parseViteGzipRows(buildOutput) {
  if (typeof buildOutput !== 'string') return null
  const rows = new Map()
  const pattern = /^\s*dist\/(.+?\.js)\s+([0-9]+(?:\.[0-9]+)?)\s+kB\s*[│|]\s*gzip:\s*([0-9]+(?:\.[0-9]+)?)\s+kB\s*$/gimu
  for (const match of buildOutput.matchAll(pattern)) {
    rows.set(match[1].replaceAll('\\', '/'), { rawKB: Number(match[2]), gzipKB: Number(match[3]), method: 'Vite build --reportCompressedSize gzip line' })
  }
  return rows.size ? rows : null
}

export function normalizeDistAsset(asset) {
  if (typeof asset !== 'string') return null
  let pathname
  try { pathname = new URL(asset, 'https://qr-studio.invalid/').pathname } catch { return null }
  const name = pathname.replace(/^\/+/, '')
  if (!name || name.split('/').some((part) => part === '..') || !name.endsWith('.js')) return null
  return name
}

export function initialJavaScriptFiles(html) {
  if (typeof html !== 'string' || !html.length) return null
  const files = new Set()
  const scriptTags = html.match(/<script\b[^>]*\btype=["']module["'][^>]*>/giu) ?? []
  const moduleScript = /\bsrc=["']([^"']+)["']/iu
  for (const tag of scriptTags) {
    const asset = tag.match(moduleScript)?.[1]
    const name = normalizeDistAsset(asset)
    if (!name) return null
    files.add(name)
  }
  const preloadTags = html.match(/<link\b[^>]*\brel=["']modulepreload["'][^>]*>/giu) ?? []
  for (const tag of preloadTags) {
    const asset = tag.match(/\bhref=["']([^"']+)["']/iu)?.[1]
    const name = normalizeDistAsset(asset)
    if (!name) return null
    files.add(name)
  }
  return scriptTags.length ? [...files].sort() : null
}

export function evaluateBundleBudgets({
  viteInitialGraphGzipKB,
  viteEntryGzipKB,
  initialFiles,
  deferredGzipLevel9Bytes,
  initialLimitKB = INITIAL_LIMIT_KB,
  deferredLimitBytes = DEFERRED_LIMIT_BYTES,
}) {
  const missingInitial = !Array.isArray(initialFiles) || initialFiles.length === 0
    || initialFiles.some((file) => typeof file !== 'string' || !file.endsWith('.js'))
  const initialValid = Number.isFinite(viteInitialGraphGzipKB) && viteInitialGraphGzipKB >= 0 && !missingInitial
  const deferredValid = Number.isSafeInteger(deferredGzipLevel9Bytes) && deferredGzipLevel9Bytes >= 0
  return {
    initial: {
      method: 'Vite --reportCompressedSize values for the HTML entry module plus unique static modulepreload chunks; sum is reported as initial graph, entry is separately identified.',
      entryViteGzipKB: Number.isFinite(viteEntryGzipKB) ? viteEntryGzipKB : null,
      graphViteGzipKB: initialValid ? viteInitialGraphGzipKB : null,
      files: Array.isArray(initialFiles) ? initialFiles : [],
      limitKB: initialLimitKB,
      status: initialValid ? viteInitialGraphGzipKB <= initialLimitKB ? 'passed' : 'failed' : 'blocked',
      reason: initialValid ? null : 'Vite entry/preload gzip evidence is absent or malformed.',
    },
    deferred: {
      method: 'sum of per-file zlib gzipSync(file, { level: 9, mtime: 0 }) sizes for JavaScript outside the HTML initial graph.',
      gzipLevel: 9,
      gzipBytes: deferredValid ? deferredGzipLevel9Bytes : null,
      limitBytes: deferredLimitBytes,
      status: deferredValid ? deferredGzipLevel9Bytes <= deferredLimitBytes ? 'passed' : 'failed' : 'blocked',
      reason: deferredValid ? null : 'Deferred JavaScript gzip evidence is absent or malformed.',
    },
  }
}

async function listJavaScriptFiles(root) {
  const files = []
  async function visit(directory) {
    const entries = await readdir(directory, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const fullPath = join(directory, entry.name)
      if (entry.isDirectory()) await visit(fullPath)
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(fullPath)
    }
  }
  await visit(root)
  return files
}

export async function measureProductionBundle(distDirectory, buildOutput) {
  const distRoot = resolve(distDirectory)
  const rows = parseViteGzipRows(buildOutput)
  const html = await readFile(join(distRoot, 'index.html'), 'utf8').catch(() => '')
  const initialNames = initialJavaScriptFiles(html)
  const allFiles = await listJavaScriptFiles(distRoot).catch(() => [])
  const fileByRelativePath = new Map(allFiles.map((file) => [relative(distRoot, file).split('\\').join('/'), file]))

  let entryGzipKB = null
  let initialGraphGzipKB = null
  const initialDetails = []
  if (rows && initialNames?.length) {
    const entryName = normalizeDistAsset((html.match(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["']/iu) ?? [])[1])
    const entryRow = entryName ? rows.get(entryName.replace(/^assets\//u, 'assets/')) : null
    if (entryRow) entryGzipKB = entryRow.gzipKB
    let valid = true
    for (const name of initialNames) {
      const row = rows.get(name)
      if (!row || !fileByRelativePath.has(name)) { valid = false; break }
      initialDetails.push({ path: name, ...row })
    }
    if (valid && entryGzipKB !== null) initialGraphGzipKB = initialDetails.reduce((sum, row) => sum + row.gzipKB, 0)
  }
  const initialSet = new Set(initialNames ?? [])
  let deferredRawBytes = 0
  let deferredGzipLevel9Bytes = 0
  const deferredFiles = []
  for (const file of allFiles) {
    const name = relative(distRoot, file).split('\\').join('/')
    if (initialSet.has(name)) continue
    const bytes = await readFile(file)
    const compressed = gzipSync(bytes, { level: 9, mtime: 0 })
    deferredRawBytes += bytes.byteLength
    deferredGzipLevel9Bytes += compressed.byteLength
    deferredFiles.push({ path: name, bytes: bytes.byteLength, gzipLevel9Bytes: compressed.byteLength })
  }
  const budgets = evaluateBundleBudgets({
    viteInitialGraphGzipKB: initialGraphGzipKB,
    viteEntryGzipKB: entryGzipKB,
    initialFiles: initialNames,
    deferredGzipLevel9Bytes,
  })
  const initialFilesForInfo = initialNames?.map((name) => fileByRelativePath.get(name)).filter(Boolean) ?? []
  let initialRawBytes = 0
  for (const file of initialFilesForInfo) initialRawBytes += (await readFile(file)).byteLength
  let initialZlib9Bytes = null
  if (initialFilesForInfo.length) {
    const content = await Promise.all(initialFilesForInfo.map((file) => readFile(file)))
    initialZlib9Bytes = gzipSync(Buffer.concat(content), { level: 9, mtime: 0 }).byteLength
  }
  return {
    method: 'Initial gate uses Vite-reported gzip from the actual production build; entry and static modulepreload graph are separately shown. zlib level 9 for the initial graph is informational only.',
    initial: {
      entryViteGzipKB: entryGzipKB,
      graphViteGzipKB: initialGraphGzipKB,
      rawBytes: initialRawBytes,
      files: initialDetails,
      zlibLevel9InformationalBytes: initialZlib9Bytes,
    },
    deferred: { rawBytes: deferredRawBytes, gzipLevel9Bytes: deferredGzipLevel9Bytes, files: deferredFiles },
    budgets,
    viteRowsAvailable: Boolean(rows),
  }
}

export { INITIAL_LIMIT_KB, DEFERRED_LIMIT_BYTES }
