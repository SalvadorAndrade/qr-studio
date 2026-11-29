import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expectedAppOrigin, qaScreenshotPath } from './artifacts'

test('records production browser APIs, security headers, and local-only behavior', async ({ page, browser, browserName }) => {
  const remoteRequests: string[] = []
  const appOrigin = expectedAppOrigin()
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin) remoteRequests.push(request.url())
  })
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  const headers = response?.headers() ?? {}
  const csp = headers['content-security-policy'] ?? ''
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("worker-src 'self' blob:")
  expect(csp).toContain("img-src 'self' data: blob:")
  expect(csp).not.toContain("'unsafe-eval'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')

  const runtime = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    worker: typeof Worker === 'function',
    offscreenCanvas: typeof OffscreenCanvas === 'function',
    imageBitmap: typeof createImageBitmap === 'function' && typeof ImageBitmap === 'function',
    download: 'download' in HTMLAnchorElement.prototype,
    localStorage: Object.keys(localStorage),
    sessionStorage: Object.keys(sessionStorage),
  }))
  console.info('SPRINT005_BROWSER_RUNTIME', JSON.stringify({ browser: browserName, version: browser.version(), ...runtime }))
  expect(runtime.worker).toBe(true)
  expect(runtime.offscreenCanvas).toBe(true)
  expect(runtime.imageBitmap).toBe(true)
  expect(runtime.download).toBe(true)
  expect(runtime.localStorage).toEqual([])
  expect(runtime.sessionStorage).toEqual([])
  expect(remoteRequests).toEqual([])
  if (process.env.QA_RUN_ID) {
    const directory = join(process.env.QA_ARTIFACTS_DIR ?? '.qa-artifacts', 'privacy')
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, `${browserName}.json`), `${JSON.stringify({
      runId: process.env.QA_RUN_ID,
      project: browserName,
      requestsObserved: true,
      externalRequestCount: remoteRequests.length,
      localStorage: runtime.localStorage,
      sessionStorage: runtime.sessionStorage,
      worker: runtime.worker,
      offscreenCanvas: runtime.offscreenCanvas,
      imageBitmap: runtime.imageBitmap,
      download: runtime.download,
    }, null, 2)}\n`, { flag: 'wx' })
  }
})

test('captures the production editor at desktop and mobile sizes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Single Chromium capture avoids duplicate artifacts across engines.')
  await page.goto('/')
  await page.setViewportSize({ width: 1440, height: 1120 })
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await page.screenshot({ path: qaScreenshotPath('sprint-005-production-desktop.png'), fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 360, height: 844 })
  const width = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }))
  expect(width.document).toBeLessThanOrEqual(width.viewport)
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await page.screenshot({ path: qaScreenshotPath('sprint-005-production-mobile.png'), fullPage: true, animations: 'disabled' })
})

test('keeps the editor usable at the 720 CSS px equivalent of 200% zoom on a 1440 px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 960 })
  await page.goto('/')
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }))
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport)
  await page.getByTestId('type-text').click()
  await page.getByTestId('text-input').fill('200% zoom check — café 東京 🌱')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
