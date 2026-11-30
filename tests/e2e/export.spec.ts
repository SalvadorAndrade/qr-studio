import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Download, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { expectedAppOrigin, qaScreenshotPath } from './artifacts'

const formFixtures = [
  { kind: 'url', expected: 'https://qr.example.test/menu?table=7&campaign=autumn' },
  { kind: 'text', expected: 'QR Studio check — café, 東京, 🌱\nLine 2' },
  { kind: 'email', expected: 'mailto:studio%2Bdemo@example.test?subject=Caf%C3%A9%20%26%20tea&body=Hello%2C%20%E6%9D%B1%E4%BA%AC%0D%0ALine%202' },
  { kind: 'phone', expected: 'tel:+14155550123' },
  { kind: 'wifi', expected: 'WIFI:T:WPA;S:Studio\\, 東京;P:quiet\\;sun\\:2048;H:true;;' },
  { kind: 'vcard', expected: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Sample Contact\r\nN:Contact;Sample;;;\r\nORG:Maginova Lab\r\nTEL;TYPE=CELL:+14155550123\r\nEMAIL;TYPE=INTERNET:person@example.test\r\nURL:https://qr.example.test/contact\r\nEND:VCARD\r\n' },
] as const

async function fillFixture(page: Page, fixture: typeof formFixtures[number]) {
  await page.getByTestId(`type-${fixture.kind}`).click()
  if (fixture.kind === 'url') await page.getByTestId('url-input').fill(fixture.expected)
  if (fixture.kind === 'text') await page.getByTestId('text-input').fill(fixture.expected)
  if (fixture.kind === 'email') {
    await page.getByTestId('email-recipient').fill('studio+demo@example.test')
    await page.getByTestId('email-subject').fill('Café & tea')
    await page.getByTestId('email-body').fill('Hello, 東京\nLine 2')
  }
  if (fixture.kind === 'phone') await page.getByTestId('phone-input').fill('+14155550123')
  if (fixture.kind === 'wifi') {
    await page.getByTestId('wifi-ssid').fill('Studio, 東京')
    await page.getByTestId('wifi-password').fill('quiet;sun:2048')
    await page.getByTestId('wifi-hidden').check()
  }
  if (fixture.kind === 'vcard') {
    await page.getByTestId('vcard-full-name').fill('Sample Contact')
    await page.getByTestId('vcard-first-name').fill('Sample')
    await page.getByTestId('vcard-last-name').fill('Contact')
    await page.getByTestId('vcard-organization').fill('Maginova Lab')
    await page.getByTestId('vcard-phone').fill('+14155550123')
    await page.getByTestId('vcard-email').fill('person@example.test')
    await page.getByTestId('vcard-url').fill('https://qr.example.test/contact')
  }
}

async function previewSvg(page: Page): Promise<string> {
  const src = await page.getByTestId('qr-image').getAttribute('src')
  if (!src?.startsWith('data:image/svg+xml')) throw new Error('The current preview is not the canonical SVG data URL.')
  return decodeURIComponent(src.slice(src.indexOf(',') + 1))
}

async function captureDownload(page: Page, format: 'svg' | 'png'): Promise<{ download: Download; bytes: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-download').click(),
  ])
  expect(download.suggestedFilename()).toBe(`qr-studio.${format}`)
  const path = await download.path()
  if (!path) throw new Error('The browser did not provide the completed download file.')
  return { download, bytes: await readFile(path) }
}

async function rasterizeDownloadedSvg(page: Page, svg: string): Promise<Buffer> {
  const base64 = await page.evaluate(async (markup) => {
    const objectUrl = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
    const image = new Image()
    try {
      image.src = objectUrl
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 1024
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable for the independent artifact check.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, 1024, 1024)
      context.drawImage(image, 0, 0, 1024, 1024)
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('SVG test raster failed.')), 'image/png'))
      const bytes = new Uint8Array(await png.arrayBuffer())
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
      return btoa(binary)
    } finally {
      image.removeAttribute('src')
      URL.revokeObjectURL(objectUrl)
    }
  }, svg)
  return Buffer.from(base64, 'base64')
}

function assertPngPayload(bytes: Buffer, expected: string, expectedSize: number) {
  const image = PNG.sync.read(bytes)
  expect(image.width).toBe(expectedSize)
  expect(image.height).toBe(expectedSize)
  const rgba = new Uint8ClampedArray(image.data.buffer, image.data.byteOffset, image.data.byteLength)
  let sample = rgba
  if (rgba[3] !== 255) {
    sample = new Uint8ClampedArray(rgba.length)
    for (let index = 0; index < rgba.length; index += 4) {
      const alpha = rgba[index + 3]! / 255
      sample[index] = Math.round(rgba[index]! * alpha + 255 * (1 - alpha))
      sample[index + 1] = Math.round(rgba[index + 1]! * alpha + 255 * (1 - alpha))
      sample[index + 2] = Math.round(rgba[index + 2]! * alpha + 255 * (1 - alpha))
      sample[index + 3] = 255
    }
  }
  const decoded = jsQR(sample, image.width, image.height, { inversionAttempts: 'dontInvert' })
  expect(decoded?.data).toBe(expected)
  expect(decoded?.binaryData).toEqual(Array.from(new TextEncoder().encode(expected)))
  return { image, alphaAtQuietZone: image.data[3] }
}

async function assertSvgPayload(page: Page, bytes: Buffer, expected: string, currentPreview: string) {
  const svg = bytes.toString('utf8')
  expect(svg).toBe(currentPreview)
  expect(svg).toContain('viewBox="-4 -4')
  expect(svg).not.toContain(expected)
  const raster = PNG.sync.read(await rasterizeDownloadedSvg(page, svg))
  const rgba = new Uint8ClampedArray(raster.data.buffer, raster.data.byteOffset, raster.data.byteLength)
  const decoded = jsQR(rgba, raster.width, raster.height, { inversionAttempts: 'dontInvert' })
  expect(decoded?.data).toBe(expected)
  expect(decoded?.binaryData).toEqual(Array.from(new TextEncoder().encode(expected)))
}

function syntheticLogo(color: string): Buffer {
  const image = new PNG({ width: 32, height: 32 })
  const [red, green, blue] = color.match(/[\da-f]{2}/giu)?.map((part) => Number.parseInt(part, 16)) ?? [0, 0, 0]
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const offset = (image.width * y + x) * 4
      image.data[offset] = red ?? 0
      image.data[offset + 1] = green ?? 0
      image.data[offset + 2] = blue ?? 0
      image.data[offset + 3] = 255
    }
  }
  return PNG.sync.write(image)
}

test('captures responsive Export Studio and downloads an independently decoded 2048 px PNG', async ({ page }) => {
  const externalRequests: string[] = []
  const appOrigin = expectedAppOrigin()
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin) externalRequests.push(request.url())
  })
  await page.setViewportSize({ width: 1440, height: 1120 })
  await page.goto('/')
  await expect(page.getByTestId('export-panel')).toBeVisible()
  await expect(page.getByTestId('export-verify')).toBeEnabled()
  await page.screenshot({ path: qaScreenshotPath('sprint-004-export-desktop.png'), fullPage: true, animations: 'disabled' })

  for (const [width, height, path] of [
    [768, 1024, 'docs/evidence/sprint-004-export-tablet.png'],
    [360, 844, 'docs/evidence/sprint-004-export-mobile.png'],
  ] as const) {
    await page.setViewportSize({ width, height })
    const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport)
    await expect(page.getByTestId('export-panel')).toBeVisible()
    await page.screenshot({ path: qaScreenshotPath(path), fullPage: true, animations: 'disabled' })
  }

  await page.setViewportSize({ width: 1440, height: 1120 })
  await page.getByTestId('export-resolution-2048').click()
  const accessibility = await new AxeBuilder({ page }).include('[data-testid="export-panel"]').analyze()
  expect(accessibility.violations).toEqual([])
  await page.screenshot({ path: qaScreenshotPath('sprint-004-format-resolution.png'), fullPage: true, animations: 'disabled' })

  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  await page.screenshot({ path: qaScreenshotPath('sprint-004-verified-file.png'), fullPage: true, animations: 'disabled' })
  const metrics = await page.getByTestId('export-status').evaluate((element) => ({
    sourcePreparationMs: Number(element.getAttribute('data-export-source-preparation-ms')),
    workerMs: Number(element.getAttribute('data-export-worker-ms')),
    renderMs: Number(element.getAttribute('data-export-render-ms')),
    verificationMs: Number(element.getAttribute('data-export-verification-ms')),
    rgbaBufferBytes: Number(element.getAttribute('data-export-rgba-buffer-bytes')),
    outputBytes: Number(element.getAttribute('data-export-output-bytes')),
  }))
  console.info('SPRINT004_EXPORT_METRIC', JSON.stringify({ resolution: 2048, ...metrics }))
  const { download, bytes } = await captureDownload(page, 'png')
  assertPngPayload(bytes, 'https://example.com', 2048)
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Download initiated')
  await page.screenshot({ path: qaScreenshotPath('sprint-004-download-initiated.png'), fullPage: true, animations: 'disabled' })
  await download.delete()
  expect(externalRequests).toEqual([])
})

test('Export Studio supports keyboard selection, verification, and download with useful focus', async ({ page, browserName }) => {
  await page.goto('/')
  await page.getByTestId('export-format-png').focus()
  if (browserName === 'webkit') {
    console.info('SPRINT005_KEYBOARD_NOTE WebKit tab-ring behavior follows the host macOS Full Keyboard Access preference; validating focus and keyboard activation directly.')
    await page.getByTestId('export-format-svg').focus()
  } else {
    await page.keyboard.press('Tab')
  }
  await expect(page.getByTestId('export-format-svg')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('export-format-svg')).toHaveAttribute('aria-pressed', 'true')
  if (browserName === 'webkit') await page.getByTestId('export-verify').focus()
  else await page.keyboard.press('Tab')
  await expect(page.getByTestId('export-verify')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  if (browserName === 'webkit') await page.getByTestId('export-download').focus()
  await expect(page.getByTestId('export-download')).toBeFocused()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.keyboard.press('Enter'),
  ])
  expect(download.suggestedFilename()).toBe('qr-studio.svg')
  const path = await download.path()
  if (!path) throw new Error('The keyboard-initiated download did not produce a completed file.')
  await assertSvgPayload(page, await readFile(path), 'https://example.com', await previewSvg(page))
  await download.delete()
})

test('exports the exact canonical gradient SVG for all six payload forms and loads the verifier only on request', async ({ page }) => {
  // This single SVG/gradient decode can approach the export worker's approved
  // 60 s ceiling in WebKit under load. Keep the assertion below that ceiling;
  // do not let Playwright's unrelated 30 s default mask the worker result.
  test.setTimeout(65_000)
  const externalRequests: string[] = []
  const workerRequests: string[] = []
  const appOrigin = expectedAppOrigin()
  page.on('request', (request) => {
    const url = request.url()
    if (new URL(url).origin !== appOrigin) externalRequests.push(url)
    if (/export\.worker|jsqr/iu.test(url)) workerRequests.push(url)
  })
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/')
  expect(workerRequests).toEqual([])

  for (const fixture of formFixtures) {
    await fillFixture(page, fixture)
    if (fixture.kind === 'url') await page.getByTestId('preset-ocean').click()
    const canonicalSvg = await previewSvg(page)
    await page.getByTestId('export-format-svg').click()
    await page.getByTestId('export-verify').click()
    await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 55_000 })
    if (fixture.kind === 'url') {
      expect(workerRequests.length).toBeGreaterThan(0)
      await page.screenshot({ path: qaScreenshotPath('sprint-004-svg-gradient-verified.png'), fullPage: true, animations: 'disabled' })
    }
    const { download, bytes } = await captureDownload(page, 'svg')
    await assertSvgPayload(page, bytes, fixture.expected, canonicalSvg)
    await download.delete()
  }

  expect(externalRequests).toEqual([])
  expect(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))).toEqual({ local: [], session: [] })
})

test('downloads exact PNGs at all supported sizes and verifies transparent pixels on white', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/')
  const color = page.getByTestId('creative-color')
  if (!(await color.evaluate((element) => (element as HTMLDetailsElement).open))) await color.locator('summary').click()
  await page.getByRole('button', { name: 'Transparent' }).click()
  await expect(page.getByText('Transparent · shown on white')).toBeVisible()

  for (const size of [512, 1024, 2048, 4096] as const) {
    await page.getByTestId(`export-resolution-${size}`).click()
    if (size === 4096) {
      await expect(page.getByTestId('export-memory-warning')).toBeVisible()
      await expect(page.getByTestId('export-resolution-custom')).toHaveAttribute('aria-describedby', 'export-resolution-help export-memory-warning')
      const warningAccessibility = await new AxeBuilder({ page }).include('[data-testid="export-panel"]').analyze()
      expect(warningAccessibility.violations).toEqual([])
    }
    const startedAt = performance.now()
    await page.getByTestId('export-verify').click()
    await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 60_000 })
    const metrics = await page.getByTestId('export-status').evaluate((element) => ({
      sourcePreparationMs: Number(element.getAttribute('data-export-source-preparation-ms')),
      workerMs: Number(element.getAttribute('data-export-worker-ms')),
      renderMs: Number(element.getAttribute('data-export-render-ms')),
      verificationMs: Number(element.getAttribute('data-export-verification-ms')),
      rgbaBufferBytes: Number(element.getAttribute('data-export-rgba-buffer-bytes')),
      outputBytes: Number(element.getAttribute('data-export-output-bytes')),
    }))
    console.info('SPRINT004_EXPORT_METRIC', JSON.stringify({ resolution: size, wallMs: Math.round(performance.now() - startedAt), ...metrics }))
    if (size === 4096) await page.screenshot({ path: qaScreenshotPath('sprint-004-transparent-4096-verified.png'), fullPage: true, animations: 'disabled' })
    const { download, bytes } = await captureDownload(page, 'png')
    const result = assertPngPayload(bytes, 'https://example.com', size)
    expect(result.alphaAtQuietZone).toBe(0)
    await download.delete()
  }

  await page.getByTestId('export-resolution-custom').fill('4096')
  await expect(page.getByTestId('export-memory-warning')).toBeVisible()
})

test('a locally normalized logo is included in the real PNG download and still decodes exactly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/')
  const logoSection = page.getByTestId('creative-logo')
  if (!(await logoSection.evaluate((element) => (element as HTMLDetailsElement).open))) await logoSection.locator('summary').click()
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'synthetic-mag-inova-mark.png', mimeType: 'image/png', buffer: syntheticLogo('#0F766E') })
  await expect(page.getByText('Image ready to add')).toBeVisible()
  await page.getByRole('button', { name: 'Set H & apply' }).click()
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await page.getByTestId('export-resolution-1024').click()
  await page.screenshot({ path: qaScreenshotPath('sprint-004-logo-export.png'), fullPage: true, animations: 'disabled' })
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  const { download, bytes } = await captureDownload(page, 'png')
  const { image } = assertPngPayload(bytes, 'https://example.com', 1024)
  const center = (image.width * 512 + 512) * 4
  expect(image.data[center + 1]).toBeGreaterThan(image.data[center])
  expect(image.data[center + 1]).toBeGreaterThan(image.data[center + 2])
  await download.delete()
})

test('duplicate clicks and payload, format, resolution, and design edits never release an obsolete export', async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as typeof window & { __qrStudioHoldWorker?: boolean; __qrStudioWorkerPosts?: number }
    scope.__qrStudioHoldWorker = true
    scope.__qrStudioWorkerPosts = 0
    const original = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args: Parameters<Worker['postMessage']>) {
      scope.__qrStudioWorkerPosts = (scope.__qrStudioWorkerPosts ?? 0) + 1
      if (scope.__qrStudioHoldWorker) return
      return original.apply(this, args)
    }
  })
  await page.goto('/')
  await page.getByTestId('export-verify').evaluate((button) => {
    const click = () => button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    click()
    click()
  })
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Checking the final file')
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __qrStudioWorkerPosts?: number }).__qrStudioWorkerPosts)).toBe(1)
  expect(await page.getByTestId('export-download').count()).toBe(0)

  const beginHeldCheck = async () => {
    await page.getByTestId('export-verify').click()
    await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Checking the final file')
  }

  await page.getByTestId('url-input').fill('https://current.example.test/revision-2')
  await expect(page.getByTestId('export-verify')).toBeEnabled()
  await expect(page.getByTestId('export-download')).not.toBeAttached()
  expect(await page.getByTestId('export-status').getAttribute('data-export-worker-ms')).toBeNull()

  await beginHeldCheck()
  await page.getByTestId('export-format-svg').click()
  await beginHeldCheck()
  await page.getByTestId('export-format-png').click()
  await page.getByTestId('export-resolution-2048').click()
  await beginHeldCheck()
  await page.getByTestId('export-resolution-custom').fill('1536')
  await beginHeldCheck()
  await page.getByTestId('preset-ocean').click()
  await expect(page.getByTestId('export-download')).not.toBeAttached()

  await page.evaluate(() => { (window as typeof window & { __qrStudioHoldWorker?: boolean }).__qrStudioHoldWorker = false })
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  const { download, bytes } = await captureDownload(page, 'png')
  assertPngPayload(bytes, 'https://current.example.test/revision-2', 1536)
  await download.delete()
})

test('worker startup failures are visible and recoverable without bypassing validation', async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as typeof window & { __qrStudioFailWorker?: boolean }
    scope.__qrStudioFailWorker = true
    const NativeWorker = window.Worker
    window.Worker = new Proxy(NativeWorker, {
      construct(target, args, newTarget) {
        if (scope.__qrStudioFailWorker) {
          scope.__qrStudioFailWorker = false
          throw new Error('Synthetic worker start failure')
        }
        return Reflect.construct(target, args, newTarget)
      },
    })
  })
  await page.goto('/')
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Export needs attention')
  await expect(page.getByTestId('export-status')).toContainText('local verification worker could not start')
  await expect(page.getByTestId('export-verify')).toHaveText(/Try verification again/)
  await page.screenshot({ path: qaScreenshotPath('sprint-004-recoverable-error.png'), fullPage: true, animations: 'disabled' })

  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  expect(await page.getByTestId('export-download').isEnabled()).toBe(true)
})

test('dense QR resolution guard never rounds a custom size and accepts its exact four-pixel floor', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('type-text').click()
  await page.getByTestId('text-input').fill('d'.repeat(1600))
  await expect(page.locator('.preview-caption')).toContainText('Version 40')
  await expect(page.getByTestId('export-resolution-help')).toContainText('5.5 pixels per module')
  await page.getByTestId('export-resolution-512').click()
  await expect(page.getByTestId('export-resolution-help')).toContainText('minimum is 4.0 pixels per module')
  await expect(page.getByTestId('export-verify')).toBeDisabled()
  await page.screenshot({ path: qaScreenshotPath('sprint-004-resolution-guard.png'), fullPage: true, animations: 'disabled' })
  await page.getByTestId('export-resolution-custom').fill('739')
  await expect(page.getByTestId('export-resolution-help')).toContainText('Use at least 740 pixels')
  await page.getByTestId('export-resolution-custom').fill('740')
  await expect(page.getByTestId('export-resolution-help')).toContainText('4.0 pixels per module')
  await expect(page.getByTestId('export-verify')).toBeEnabled()
  const wallStartedAt = performance.now()
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 60_000 })
  const metrics = await page.getByTestId('export-status').evaluate((element) => ({
    sourcePreparationMs: Number(element.getAttribute('data-export-source-preparation-ms')),
    workerMs: Number(element.getAttribute('data-export-worker-ms')),
    renderMs: Number(element.getAttribute('data-export-render-ms')),
    verificationMs: Number(element.getAttribute('data-export-verification-ms')),
    rgbaBufferBytes: Number(element.getAttribute('data-export-rgba-buffer-bytes')),
    outputBytes: Number(element.getAttribute('data-export-output-bytes')),
  }))
  console.info('SPRINT004_EXPORT_METRIC', JSON.stringify({ resolution: 740, wallMs: Math.round(performance.now() - wallStartedAt), matrixVersion: 40, ...metrics }))
  const { download, bytes } = await captureDownload(page, 'png')
  assertPngPayload(bytes, 'd'.repeat(1600), 740)
  await download.delete()
})
