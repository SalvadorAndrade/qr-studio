import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const [htmlPath, expectedRunId] = process.argv.slice(2)
if (!htmlPath || !expectedRunId) throw new Error('Usage: verify-portable-browser.mjs <html-file> <run-id>')

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const externalRequests = []
  const pageErrors = []
  page.on('request', (request) => {
    if (!request.url().startsWith('file:') && !request.url().startsWith('data:')) externalRequests.push(request.url())
  })
  page.on('pageerror', (error) => pageErrors.push(error.name))
  const source = await readFile(htmlPath, 'utf8')
  await page.goto(pathToFileURL(resolve(htmlPath)).href, { waitUntil: 'load' })
  const observed = await page.evaluate(() => {
    const pageDocument = globalThis.document
    return {
      title: pageDocument.title,
      runId: pageDocument.querySelector('header code')?.textContent?.trim() ?? null,
      sectionIds: [...pageDocument.querySelectorAll('main section[id]')].map((element) => element.id),
      anchorTargets: [...pageDocument.querySelectorAll('a[href^="#"]')].map((anchor) => anchor.getAttribute('href')?.slice(1) ?? ''),
      imageSources: [...pageDocument.images].map((image) => image.currentSrc),
    }
  })
  assert.match(observed.title, /QR Studio QA/u)
  assert.equal(observed.runId, expectedRunId)
  assert.ok(observed.sectionIds.length >= 6)
  assert.ok(observed.anchorTargets.every((target) => observed.sectionIds.includes(target)))
  assert.ok(observed.imageSources.every((src) => src.startsWith('data:image/')))
  assert.deepEqual(externalRequests, [])
  assert.deepEqual(pageErrors, [])
  assert.match(source, /Portable offline QA review/u)
  process.stdout.write(`${JSON.stringify({ status: 'passed', mode: 'file:// offline', runId: expectedRunId, sections: observed.sectionIds.length, embeddedImages: observed.imageSources.length, externalRequests: externalRequests.length, pageErrors: pageErrors.length })}\n`)
} finally {
  await browser.close()
}
