import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

const expectedPayload = 'https://example.com'

function decodePngBytes(bytes: Buffer): string | null {
  const png = PNG.sync.read(bytes)
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'dontInvert' })?.data ?? null
}

test('QR-005-01 compares the visible WebP logo preview, direct SVG raster scales, and final PNG', async ({ page, browser, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto('/')
  await page.getByTestId('url-input').fill(expectedPayload)
  await page.getByTestId('creative-logo').locator('summary').click()
  await page.getByLabel('Choose a logo image').setInputFiles({
    name: 'synthetic-logo.webp',
    mimeType: 'image/webp',
    buffer: await readFile('tests/fixtures/synthetic-logo.webp'),
  })
  await expect(page.getByText('Image ready to add')).toBeVisible()
  await page.getByRole('button', { name: 'Set H & apply' }).click()

  const preview = page.getByTestId('qr-image')
  await expect(preview).toBeVisible()
  await expect(page.locator('.preview-caption')).toContainText(/H correction/u)
  const geometry = await preview.evaluate((element) => {
    const image = element as HTMLImageElement
    const rect = image.getBoundingClientRect()
    return {
      cssWidth: rect.width,
      cssHeight: rect.height,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      devicePixelRatio: window.devicePixelRatio,
      source: image.currentSrc,
    }
  })

  // This screenshot captures the visible image element without cropping or rescaling it.
  const visiblePng = await preview.screenshot({ scale: 'css', animations: 'disabled' })
  const visibleResult = decodePngBytes(visiblePng)
  await test.info().attach('visible-webp-preview.png', { body: visiblePng, contentType: 'image/png' })

  // Rasterize the exact SVG source at controlled sizes; dimensions are recorded per sample.
  const directSvgSamples = await page.evaluate(async (source) => {
    const image = new Image()
    image.src = source
    await image.decode()
    const sizes = [256, 384, 512, 768, 1024, 2048]
    const samples = []
    for (const size of sizes) {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable for direct SVG rasterization.')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, size, size)
      context.drawImage(image, 0, 0, size, size)
      const dataUrl = canvas.toDataURL('image/png')
      samples.push({ size, dataUrl })
    }
    return samples
  }, geometry.source)
  const rasterResults = directSvgSamples.map(({ size, dataUrl }) => {
    const bytes = Buffer.from(dataUrl.split(',')[1] ?? '', 'base64')
    return { size, bytes: bytes.byteLength, decoded: decodePngBytes(bytes) }
  })

  await page.getByTestId('export-resolution-1024').click()
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 60_000 })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-download').click(),
  ])
  const downloadPath = await download.path()
  if (!downloadPath) throw new Error('The verified WebP logo PNG did not produce a local file.')
  const finalPng = await readFile(downloadPath)
  const finalResult = decodePngBytes(finalPng)
  const finalDimensions = PNG.sync.read(finalPng)
  await download.delete()

  const result = {
    browser: browserName,
    browserVersion: browser.version(),
    payloadLengthUtf8: new TextEncoder().encode(expectedPayload).byteLength,
    ecc: 'H',
    logoFixture: 'synthetic-logo.webp',
    previewGeometry: {
      cssWidth: geometry.cssWidth,
      cssHeight: geometry.cssHeight,
      naturalWidth: geometry.naturalWidth,
      naturalHeight: geometry.naturalHeight,
      devicePixelRatio: geometry.devicePixelRatio,
      screenshotWidth: PNG.sync.read(visiblePng).width,
      screenshotHeight: PNG.sync.read(visiblePng).height,
    },
    visiblePreviewDecodedExact: visibleResult === expectedPayload,
    directSvgRasters: rasterResults.map(({ size, bytes, decoded }) => ({ size, bytes, decodedExact: decoded === expectedPayload })),
    finalPng: {
      width: finalDimensions.width,
      height: finalDimensions.height,
      bytes: finalPng.byteLength,
      decodedExact: finalResult === expectedPayload,
    },
  }
  console.info('QR005_01_LOGO_PREVIEW_AUDIT', JSON.stringify(result))
  await test.info().attach('qr-005-01-preview-logo.json', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })

  // A failure of the actual on-screen preview is a real finding even if the export passes.
  expect(visibleResult, 'uncropped preview screenshot must decode to the exact payload').toBe(expectedPayload)
  expect(rasterResults.every(({ decoded }) => decoded === expectedPayload), 'all direct SVG raster scales must decode').toBe(true)
  expect(finalResult, 'downloaded 1024 PNG must decode to the exact payload').toBe(expectedPayload)
  expect(finalDimensions.width).toBe(1024)
  expect(finalDimensions.height).toBe(1024)
})
