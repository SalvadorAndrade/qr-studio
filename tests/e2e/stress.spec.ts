import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { expect, test, type Download, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { expectedAppOrigin } from './artifacts'

const outputDirectory = process.env.QA_ARTIFACTS_DIR ?? 'qa-artifacts'
const stressRepetitions = Number(process.env.QA_STRESS_REPETITIONS ?? 10)
const cancelRepetitions = Number(process.env.QA_CANCEL_REPETITIONS ?? 5)
const changeRepetitions = Number(process.env.QA_CHANGE_REPETITIONS ?? 5)

type ArtifactResult = { filename: string; bytes: number; width: number; height: number; decodedExactly: boolean }
type PhaseMetrics = { sourcePreparationMs: number; workerMs: number; renderMs: number; verificationMs: number; rgbaBufferBytes: number; outputBytes: number }
type TimedArtifact = { wallMs: number; phaseMetrics: PhaseMetrics; artifact: ArtifactResult }

async function captureDownload(page: Page): Promise<{ download: Download; bytes: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-download').click(),
  ])
  const path = await download.path()
  if (!path) throw new Error('The completed download has no local path.')
  return { download, bytes: await readFile(path) }
}

function safeError(error: unknown): string {
  if (error instanceof Error && error.message.startsWith('QA_')) return error.message
  return error instanceof Error ? error.name : 'UnknownError'
}

function decodePng(bytes: Buffer, expected: string): ArtifactResult {
  const image = PNG.sync.read(bytes)
  const pixels = new Uint8ClampedArray(image.data.buffer, image.data.byteOffset, image.data.byteLength)
  let opaque = pixels
  if (pixels[3] !== 255) {
    opaque = new Uint8ClampedArray(pixels.length)
    for (let offset = 0; offset < pixels.length; offset += 4) {
      const alpha = pixels[offset + 3]! / 255
      opaque[offset] = Math.round(pixels[offset]! * alpha + 255 * (1 - alpha))
      opaque[offset + 1] = Math.round(pixels[offset + 1]! * alpha + 255 * (1 - alpha))
      opaque[offset + 2] = Math.round(pixels[offset + 2]! * alpha + 255 * (1 - alpha))
      opaque[offset + 3] = 255
    }
  }
  const decoded = jsQR(opaque, image.width, image.height, { inversionAttempts: 'dontInvert' })
  const exact = decoded?.data === expected && JSON.stringify(decoded.binaryData) === JSON.stringify(Array.from(new TextEncoder().encode(expected)))
  if (!exact) throw new Error('QA_ARTIFACT_DECODE_MISMATCH_PNG')
  return { filename: 'qr-studio.png', bytes: bytes.byteLength, width: image.width, height: image.height, decodedExactly: exact }
}

async function decodeSvg(page: Page, bytes: Buffer, expected: string): Promise<ArtifactResult> {
  const svg = bytes.toString('utf8')
  const preview = await page.getByTestId('qr-image').getAttribute('src')
  if (!preview?.startsWith('data:image/svg+xml')) throw new Error('SVG preview is unavailable.')
  expect(svg).toBe(decodeURIComponent(preview.slice(preview.indexOf(',') + 1)))
  const base64 = await page.evaluate(async (markup) => {
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
    const image = new Image()
    try {
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 1024
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('SVG rasterization failed.')), 'image/png'))
      const data = new Uint8Array(await png.arrayBuffer())
      let binary = ''
      for (let offset = 0; offset < data.length; offset += 0x8000) binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000))
      return btoa(binary)
    } finally {
      image.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, svg)
  const raster = PNG.sync.read(Buffer.from(base64, 'base64'))
  const decoded = jsQR(new Uint8ClampedArray(raster.data.buffer, raster.data.byteOffset, raster.data.byteLength), raster.width, raster.height, { inversionAttempts: 'dontInvert' })
  const exact = decoded?.data === expected && JSON.stringify(decoded.binaryData) === JSON.stringify(Array.from(new TextEncoder().encode(expected)))
  if (!exact) throw new Error('QA_ARTIFACT_DECODE_MISMATCH_SVG')
  return { filename: 'qr-studio.svg', bytes: bytes.byteLength, width: raster.width, height: raster.height, decodedExactly: exact }
}

async function verifyAndDownload(page: Page, expected: string, timeoutMs = 60_000): Promise<TimedArtifact> {
  const started = performance.now()
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: timeoutMs })
  const phaseMetrics = await page.getByTestId('export-status').evaluate((element): PhaseMetrics => ({
    sourcePreparationMs: Number(element.getAttribute('data-export-source-preparation-ms')),
    workerMs: Number(element.getAttribute('data-export-worker-ms')),
    renderMs: Number(element.getAttribute('data-export-render-ms')),
    verificationMs: Number(element.getAttribute('data-export-verification-ms')),
    rgbaBufferBytes: Number(element.getAttribute('data-export-rgba-buffer-bytes')),
    outputBytes: Number(element.getAttribute('data-export-output-bytes')),
  }))
  const format = await page.getByTestId('export-format-svg').getAttribute('aria-pressed') === 'true' ? 'svg' : 'png'
  const { download, bytes } = await captureDownload(page)
  let artifact: ArtifactResult
  try {
    artifact = format === 'png'
      ? decodePng(bytes, expected)
      : await decodeSvg(page, bytes, expected)
  } finally {
    await download.delete()
  }
  return { wallMs: Math.round(performance.now() - started), phaseMetrics, artifact }
}

test('production export stress sequence @stress', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  const project = testInfo.project.name
  const expectedApp = expectedAppOrigin()
  const externalRequests: string[] = []
  const result = {
    project,
    runId: process.env.QA_RUN_ID ?? 'unassigned',
    commit: process.env.GIT_COMMIT ?? 'unknown',
    startedAt: new Date().toISOString(),
    status: 'running',
    resolutionExports: [] as Array<{ resolution: number; wallMs?: number; phaseMetrics?: PhaseMetrics; artifact?: ArtifactResult; error?: string }>,
    repeated4096: [] as Array<{ iteration: number; wallMs?: number; phaseMetrics?: PhaseMetrics; artifact?: ArtifactResult; error?: string }>,
    cancelRetry: [] as Array<{ attempt: number; canceled: boolean; retry?: TimedArtifact; error?: string }>,
    inFlightChanges: [] as Array<{ attempt: number; mutation: string; canceled: boolean; retry?: TimedArtifact; error?: string }>,
    denseGuard: { payloadUtf8Bytes: 0, version: '', resolution512Blocked: false, verifyEnabledAt1024: false, verification1024: false, verification2048: false, resolutions1024And2048Verified: false, failureCodes: [] as string[] },
    externalRequestCount: 0,
    errors: [] as string[],
    finishedAt: '',
  }
  page.on('request', (request) => {
    try { if (new URL(request.url()).origin !== expectedApp) externalRequests.push(request.url()) } catch { externalRequests.push('invalid-request-url') }
  })

  await page.addInitScript(() => {
    const scope = window as typeof window & { __qrStudioHoldWorker?: boolean; __qrStudioWorkerPosts?: number }
    scope.__qrStudioHoldWorker = false
    scope.__qrStudioWorkerPosts = 0
    const original = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args: Parameters<Worker['postMessage']>) {
      scope.__qrStudioWorkerPosts = (scope.__qrStudioWorkerPosts ?? 0) + 1
      if (scope.__qrStudioHoldWorker) return
      return original.apply(this, args)
    }
  })

  try {
    await page.goto('/')
    const expected = 'https://example.com'

    for (const resolution of [512, 1024, 2048]) {
      try {
        await page.getByTestId(`export-resolution-${resolution}`).click()
        const exported = await verifyAndDownload(page, expected)
        result.resolutionExports.push({ resolution, ...exported })
      } catch (error) {
        result.resolutionExports.push({ resolution, error: safeError(error) })
        result.errors.push(`resolution-${resolution}`)
      }
    }

    await page.getByTestId('export-resolution-4096').click()
    for (let iteration = 1; iteration <= stressRepetitions; iteration += 1) {
      try {
        result.repeated4096.push({ iteration, ...await verifyAndDownload(page, expected) })
      } catch (error) {
        result.repeated4096.push({ iteration, error: safeError(error) })
        result.errors.push(`4096-${iteration}`)
        if (iteration < stressRepetitions) await page.reload()
      }
    }

    let successfulCancelRetries = 0
    for (let attempt = 1; attempt <= cancelRepetitions * 3 && successfulCancelRetries < cancelRepetitions; attempt += 1) {
      try {
        await page.getByTestId('export-verify').click()
        await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Checking the final file', { timeout: 20_000 })
        await page.getByTestId('export-cancel').click({ timeout: 2_000 })
        await expect(page.getByTestId('export-status')).toContainText('Validation canceled.', { timeout: 20_000 })
        const retry = await verifyAndDownload(page, expected)
        result.cancelRetry.push({ attempt, canceled: true, retry })
        successfulCancelRetries += 1
      } catch (error) {
        result.cancelRetry.push({ attempt, canceled: false, error: safeError(error) })
        if (successfulCancelRetries < cancelRepetitions) await page.reload()
      }
    }
    if (successfulCancelRetries !== cancelRepetitions) result.errors.push(`effective-cancel-retries-${successfulCancelRetries}-of-${cancelRepetitions}`)

    const mutations = [
      { name: 'payload-url-1', apply: async () => page.getByTestId('url-input').fill('https://qr.example.test/stress/revision-1') },
      { name: 'format-svg', apply: async () => page.getByTestId('export-format-svg').click() },
      { name: 'resolution-1024', apply: async () => { await page.getByTestId('export-format-png').click(); await page.getByTestId('export-resolution-1024').click() } },
      { name: 'design-preset', apply: async () => page.getByTestId('preset-ocean').click() },
      { name: 'payload-url-2-and-png', apply: async () => { await page.getByTestId('url-input').fill('https://qr.example.test/stress/revision-2'); await page.getByTestId('export-format-png').click() } },
    ]
    for (let index = 0; index < Math.min(changeRepetitions, mutations.length); index += 1) {
      const mutation = mutations[index]!
      const expectedPayload = index >= 4 ? 'https://qr.example.test/stress/revision-2' : index >= 1 ? 'https://qr.example.test/stress/revision-1' : 'https://qr.example.test/stress/revision-1'
      try {
        if (index > 0 && index < 4) await page.getByTestId('url-input').fill('https://qr.example.test/stress/revision-1')
        await page.evaluate(() => { (window as typeof window & { __qrStudioHoldWorker?: boolean }).__qrStudioHoldWorker = true })
        const before = await page.evaluate(() => (window as typeof window & { __qrStudioWorkerPosts?: number }).__qrStudioWorkerPosts ?? 0)
        await page.getByTestId('export-verify').click()
        await expect.poll(() => page.evaluate(() => (window as typeof window & { __qrStudioWorkerPosts?: number }).__qrStudioWorkerPosts ?? 0), { timeout: 20_000 }).toBeGreaterThan(before)
        await mutation.apply()
        await expect(page.getByTestId('export-download')).not.toBeAttached()
        await page.evaluate(() => { (window as typeof window & { __qrStudioHoldWorker?: boolean }).__qrStudioHoldWorker = false })
        const retry = await verifyAndDownload(page, expectedPayload)
        result.inFlightChanges.push({ attempt: index + 1, mutation: mutation.name, canceled: true, retry })
      } catch (error) {
        result.inFlightChanges.push({ attempt: index + 1, mutation: mutation.name, canceled: false, error: safeError(error) })
        result.errors.push(`in-flight-${mutation.name}`)
        await page.evaluate(() => { (window as typeof window & { __qrStudioHoldWorker?: boolean }).__qrStudioHoldWorker = false }).catch(() => undefined)
        await page.reload()
      }
    }

    await page.getByTestId('preset-classic').click()
    await page.getByTestId('type-text').click()
    const densePayload = 'd'.repeat(1600)
    await page.getByTestId('text-input').fill(densePayload)
    result.denseGuard.payloadUtf8Bytes = new TextEncoder().encode(densePayload).length
    result.denseGuard.version = (await page.locator('.preview-caption').textContent())?.match(/Version\s+(\d+)/u)?.[1] ?? 'unknown'
    await page.getByTestId('export-resolution-512').click()
    result.denseGuard.resolution512Blocked = await page.getByTestId('export-verify').isDisabled()
    await page.getByTestId('export-resolution-1024').click()
    result.denseGuard.verifyEnabledAt1024 = await page.getByTestId('export-verify').isEnabled()
    try {
      if (!result.denseGuard.verifyEnabledAt1024) throw new Error('QA_DENSE_1024_GUARD_BLOCKED')
      const at1024 = await verifyAndDownload(page, densePayload, 30_000)
      result.denseGuard.verification1024 = at1024.artifact.decodedExactly
    } catch (error) {
      result.denseGuard.failureCodes.push(`1024:${safeError(error)}`)
    }
    await page.getByTestId('export-resolution-2048').click()
    try {
      const at2048 = await verifyAndDownload(page, densePayload, 30_000)
      result.denseGuard.verification2048 = at2048.artifact.decodedExactly
    } catch (error) {
      result.denseGuard.failureCodes.push(`2048:${safeError(error)}`)
    }
    result.denseGuard.resolutions1024And2048Verified = result.denseGuard.verification1024 && result.denseGuard.verification2048
    if (!result.denseGuard.resolution512Blocked || !result.denseGuard.resolutions1024And2048Verified) result.errors.push('dense-fixture-resolution-guard')
  } catch (error) {
    result.errors.push(safeError(error))
  } finally {
    result.externalRequestCount = externalRequests.length
    if (externalRequests.length) result.errors.push('external-requests-observed')
    result.status = result.errors.length === 0 ? 'passed' : 'failed'
    result.finishedAt = new Date().toISOString()
    const outputPath = join(outputDirectory, 'stress', `${project}.json`)
    await mkdir(dirname(outputPath), { recursive: true })
    await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n')
  }

  expect(result.errors, JSON.stringify(result, null, 2)).toEqual([])
  expect(result.repeated4096).toHaveLength(stressRepetitions)
  expect(result.cancelRetry.filter((attempt) => attempt.canceled)).toHaveLength(cancelRepetitions)
  expect(result.inFlightChanges.filter((attempt) => attempt.canceled)).toHaveLength(changeRepetitions)
})
