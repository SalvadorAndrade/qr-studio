import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

test('URL and text editor validates input and replaces the live preview', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.getByText('Generated locally')).toBeVisible()

  const urlInput = page.getByTestId('url-input')
  for (const invalidUrl of ['relative/path', 'https:example.test', 'https:///example.test', 'https://?query=1']) {
    await urlInput.fill(invalidUrl)
    await expect(page.getByRole('alert')).toContainText('complete http:// or https://')
    await expect(page.getByTestId('qr-image')).not.toBeAttached()
  }

  await page.getByRole('button', { name: /plain text/i }).focus()
  await page.keyboard.press('Enter')
  const textInput = page.getByTestId('text-input')
  const exactText = 'Crème brûlée · 東京 · 🌱\nLine two'
  await textInput.fill(exactText)
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await page.getByText('Inspect encoded content').click()
  await expect(page.locator('.payload-details code')).toHaveText(exactText)
})

test('all six synthetic MVP payload formats decode from SVG and PNG exports', async ({ page }) => {
  await page.goto('/')
  const fixtures = [
    'https://qr.example.test/menu?table=7&campaign=autumn',
    'QR Studio sample — café, 東京, and 🌱',
    'mailto:studio@example.test?subject=Sample&body=Hello%20there',
    'tel:+14155550123',
    'WIFI:T:WPA;S:Studio Demo;P:quiet-sun-2048;;',
    'BEGIN:VCARD\nVERSION:4.0\nFN:Sample Contact\nEMAIL:person@example.test\nEND:VCARD',
  ]

  for (const payload of fixtures) {
    const rendered = await page.evaluate(async (value) => {
      const engine = await import('/src/qr/engine.ts')
      const artifact = engine.createQrArtifact(value, 'Q')
      const image = new Image()
      const svgUrl = URL.createObjectURL(new Blob([artifact.svg], { type: 'image/svg+xml;charset=utf-8' }))
      image.src = svgUrl
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, 512, 512)
      context.drawImage(image, 0, 0, 512, 512)
      const svgPixels = Array.from(context.getImageData(0, 0, 512, 512).data)
      URL.revokeObjectURL(svgUrl)
      const png = await engine.renderPng(artifact.svg, 512)
      const pngBytes = Array.from(new Uint8Array(await png.arrayBuffer()))
      return { payload: value, version: artifact.version, matrixSize: artifact.matrixSize, quietZoneModules: artifact.quietZoneModules, svgPixels, pngBytes }
    }, payload)

    const svgDecoded = jsQR(new Uint8ClampedArray(rendered.svgPixels), 512, 512, { inversionAttempts: 'attemptBoth' })
    const png = PNG.sync.read(Buffer.from(rendered.pngBytes))
    const pngDecoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'attemptBoth' })
    expect(rendered.quietZoneModules).toBe(4)
    expect(rendered.matrixSize).toBe(rendered.version * 4 + 17)
    expect(svgDecoded?.data).toBe(payload)
    expect(pngDecoded?.data).toBe(payload)
    expect(png.width).toBe(512)
    expect(png.height).toBe(512)
    expect(png.data[0]).toBe(255)
  }
})

test('the QR encoder supports each error correction level and reports capacity errors', async ({ page }) => {
  await page.goto('/')
  for (const level of ['L', 'M', 'Q', 'H'] as const) {
    const rendered = await page.evaluate(async ({ level }) => {
      const engine = await import('/src/qr/engine.ts')
      const artifact = engine.createQrArtifact('Correction level sample 123', level)
      const png = await engine.renderPng(artifact.svg, 360)
      return { level: artifact.errorCorrection, bytes: Array.from(new Uint8Array(await png.arrayBuffer())) }
    }, { level })
    const decodedPng = PNG.sync.read(Buffer.from(rendered.bytes))
    expect(rendered.level).toBe(level)
    expect(jsQR(new Uint8ClampedArray(decodedPng.data), decodedPng.width, decodedPng.height)?.data).toBe('Correction level sample 123')
  }
  const capacity = await page.evaluate(async () => {
    const engine = await import('/src/qr/engine.ts')
    try { engine.createQrArtifact('a'.repeat(3_000), 'L'); return false } catch { return true }
  })
  expect(capacity).toBe(true)
})

test('desktop, tablet, and mobile layouts have no horizontal overflow', async ({ page }) => {
  await page.goto('/')
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 980 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }))
    expect(dimensions.document, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport)
  }
})

test('keyboard flow, accessibility scan, and local-only processing', async ({ page }) => {
  const remoteRequests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') remoteRequests.push(request.url())
  })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.locator(':focus')).toHaveAccessibleName('QR Studio by Maginova Lab')
  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations).toEqual([])
  const storage = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))
  expect(storage).toEqual({ local: [], session: [] })
  await page.getByTestId('url-input').fill('https://private.example.test/local')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  expect(remoteRequests).toEqual([])
})

test('reduced-motion preference keeps the editor visible and disables the glare effect', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.content-panel')).toBeVisible()
  await expect(page.locator('.content-panel')).toHaveCSS('opacity', '1')
  const band = page.locator('.glare-hover__band').first()
  const before = await band.evaluate((element) => element.style.transform)
  const preview = await page.locator('.preview-card').boundingBox()
  if (!preview) throw new Error('Preview card is not laid out.')
  await page.mouse.move(preview.x + preview.width / 2, preview.y + preview.height / 2)
  await page.waitForTimeout(100)
  const after = await band.evaluate((element) => element.style.transform)
  expect(after).toBe(before)
})
