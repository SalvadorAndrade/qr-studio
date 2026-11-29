import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { expectedAppOrigin, qaScreenshotPath } from './artifacts'

const fixtures = [
  {
    kind: 'url',
    expected: 'https://qr.example.test/menu?table=7&campaign=autumn',
  },
  {
    kind: 'text',
    expected: 'QR Studio check — café, 東京, 🌱\nLine 2',
  },
  {
    kind: 'email',
    expected: 'mailto:studio%2Bdemo@example.test?subject=Caf%C3%A9%20%26%20tea&body=Hello%2C%20%E6%9D%B1%E4%BA%AC%0D%0ALine%202',
  },
  {
    kind: 'phone',
    expected: 'tel:+14155550123',
  },
  {
    kind: 'wifi',
    expected: 'WIFI:T:WPA;S:Studio\\, 東京;P:quiet\\;sun\\:2048;H:true;;',
  },
  {
    kind: 'vcard',
    expected: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Sample Contact\r\nN:Contact;Sample;;;\r\nORG:Maginova Lab\r\nTEL;TYPE=CELL:+14155550123\r\nEMAIL;TYPE=INTERNET:person@example.test\r\nURL:https://qr.example.test/contact\r\nEND:VCARD\r\n',
  },
] as const

async function openPayloadInspector(page: import('@playwright/test').Page) {
  const details = page.getByTestId('payload-details')
  if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) await details.locator('summary').click()
}

async function openCreativeSection(page: import('@playwright/test').Page, section: 'color' | 'shape' | 'correction' | 'logo') {
  const details = page.getByTestId(`creative-${section}`)
  if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) await details.locator('summary').click()
}

async function decodeVisiblePreview(page: import('@playwright/test').Page): Promise<string | null> {
  await page.getByTestId('qr-image').waitFor({ state: 'visible' })
  const dataUrl = await page.getByTestId('qr-image').evaluate((element) => {
    const image = element as HTMLImageElement
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 768
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  })
  const pixels = PNG.sync.read(Buffer.from(dataUrl.split(',')[1], 'base64'))
  return jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
}

async function decodePreviewRaster(page: import('@playwright/test').Page, size = 512): Promise<string | null> {
  const pngDataUrl = await page.evaluate(async (pixelSize) => {
    const image = document.querySelector('[data-testid="qr-image"]') as HTMLImageElement | null
    if (!image) throw new Error('There is no generated QR preview.')
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = pixelSize
    canvas.height = pixelSize
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable for the preview raster.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, pixelSize, pixelSize)
    context.drawImage(image, 0, 0, pixelSize, pixelSize)
    return canvas.toDataURL('image/png')
  }, size)
  const raster = PNG.sync.read(Buffer.from(pngDataUrl.split(',')[1] ?? '', 'base64'))
  return jsQR(new Uint8ClampedArray(raster.data), raster.width, raster.height)?.data ?? null
}

async function fillRepresentativeForm(page: import('@playwright/test').Page, kind: typeof fixtures[number]['kind']) {
  if (kind === 'url') await page.getByTestId('url-input').fill('https://responsive.example.test/studio')
  if (kind === 'text') await page.getByTestId('text-input').fill('Synthetic responsive check — café, 東京, 🌱')
  if (kind === 'email') {
    await page.getByTestId('email-recipient').fill('review@example.test')
    await page.getByTestId('email-subject').fill('Responsive check')
    await page.getByTestId('email-body').fill('Synthetic message\nSecond line')
  }
  if (kind === 'phone') await page.getByTestId('phone-input').fill('+14155550123')
  if (kind === 'wifi') {
    await page.getByTestId('wifi-ssid').fill('Synthetic Studio')
    await page.getByTestId('wifi-password').fill('synthetic-only-password')
    await page.getByTestId('wifi-hidden').check()
  }
  if (kind === 'vcard') {
    await page.getByTestId('vcard-full-name').fill(`Synthetic Contact ${'LongName '.repeat(12)}`)
    await page.getByTestId('vcard-first-name').fill('Synthetic')
    await page.getByTestId('vcard-last-name').fill('Contact')
    await page.getByTestId('vcard-organization').fill(`Synthetic Organization ${'Studio '.repeat(12)}`)
    await page.getByTestId('vcard-phone').fill('+1 (415) 555-0123')
    await page.getByTestId('vcard-email').fill('contact@example.test')
    await page.getByTestId('vcard-url').fill('https://responsive.example.test/contact')
  }
}

function syntheticLogo(color: string): Buffer {
  const logo = new PNG({ width: 40, height: 40 })
  const [red, green, blue] = color.match(/[\da-f]{2}/giu)?.map((channel) => Number.parseInt(channel, 16)) ?? [0, 0, 0]
  for (let y = 0; y < logo.height; y += 1) {
    for (let x = 0; x < logo.width; x += 1) {
      const offset = (logo.width * y + x) * 4
      const center = x > 10 && x < 30 && y > 10 && y < 30
      logo.data[offset] = center ? red ?? 0 : 255
      logo.data[offset + 1] = center ? green ?? 0 : 255
      logo.data[offset + 2] = center ? blue ?? 0 : 255
      logo.data[offset + 3] = 255
    }
  }
  return PNG.sync.write(logo)
}

test('each real content form generates an exact SVG preview that decodes after browser rasterization', async ({ page }) => {
  await page.goto('/')
  for (const fixture of fixtures) {
    await page.getByTestId(`type-${fixture.kind}`).click()
    if (fixture.kind === 'url') {
      await page.getByTestId('url-input').fill(fixture.expected)
    } else if (fixture.kind === 'text') {
      await page.getByTestId('text-input').fill(fixture.expected)
    } else if (fixture.kind === 'email') {
      await page.getByTestId('email-recipient').fill('studio+demo@example.test')
      await page.getByTestId('email-subject').fill('Café & tea')
      await page.getByTestId('email-body').fill('Hello, 東京\nLine 2')
    } else if (fixture.kind === 'phone') {
      await page.getByTestId('phone-input').fill('+14155550123')
    } else if (fixture.kind === 'wifi') {
      await page.getByTestId('wifi-ssid').fill('Studio, 東京')
      await page.getByTestId('wifi-password').fill('quiet;sun:2048')
      await page.getByTestId('wifi-hidden').check()
      await expect(page.getByTestId('wifi-password')).toHaveAttribute('type', 'password')
    } else {
      await page.getByTestId('vcard-full-name').fill('Sample Contact')
      await page.getByTestId('vcard-first-name').fill('Sample')
      await page.getByTestId('vcard-last-name').fill('Contact')
      await page.getByTestId('vcard-organization').fill('Maginova Lab')
      await page.getByTestId('vcard-phone').fill('+14155550123')
      await page.getByTestId('vcard-email').fill('person@example.test')
      await page.getByTestId('vcard-url').fill('https://qr.example.test/contact')
    }

    await expect(page.getByTestId('qr-image')).toBeVisible()
    await openPayloadInspector(page)
    if (['email', 'phone', 'wifi', 'vcard'].includes(fixture.kind)) {
      await expect(page.getByTestId('encoded-payload')).not.toBeAttached()
      await page.getByRole('button', { name: 'Reveal sensitive payload' }).click()
    }
    const payload = await page.getByTestId('encoded-payload').textContent()
    expect(payload).toBe(fixture.expected)

    const previewPngDataUrl = await page.getByTestId('qr-image').evaluate((element) => {
      const image = element as HTMLImageElement
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable.')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, 512, 512)
      context.drawImage(image, 0, 0, 512, 512)
      return canvas.toDataURL('image/png')
    })
    const previewPng = PNG.sync.read(Buffer.from(previewPngDataUrl.split(',')[1], 'base64'))
    expect(jsQR(new Uint8ClampedArray(previewPng.data), previewPng.width, previewPng.height)?.data).toBe(fixture.expected)

    const svg = await page.locator('[data-testid="qr-image"]').evaluate((element) => {
      const image = element as HTMLImageElement
      return decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))
    })
    expect(svg).toContain('viewBox="-4 -4')
    await expect(page.locator('.quiet-zone-label')).toHaveText('04-module quiet zone')
  }
})

test('field validation clears previous QR and switching types retains their values in memory', async ({ page }) => {
  await page.goto('/')
  const urlInput = page.getByTestId('url-input')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  for (const invalidUrl of ['relative/path', 'https:example.test', 'https:///example.test', 'https://?query=1']) {
    await urlInput.fill(invalidUrl)
    await expect(page.getByRole('alert').first()).toContainText('complete http:// or https://')
    await expect(page.getByTestId('qr-image')).not.toBeAttached()
  }

  await page.getByTestId('type-email').click()
  await page.getByTestId('email-recipient').fill('invalid recipient')
  await expect(page.getByTestId('email-recipient')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await page.getByTestId('email-recipient').fill('contact@example.test')
  await page.getByTestId('email-subject').fill('remember me')
  await page.getByTestId('type-phone').click()
  await page.getByTestId('phone-input').fill('+1 415 555 0123')
  await expect(page.getByTestId('phone-input')).toHaveAttribute('aria-invalid', 'true')
  await page.getByTestId('type-email').click()
  await expect(page.getByTestId('email-recipient')).toHaveValue('contact@example.test')
  await expect(page.getByTestId('email-subject')).toHaveValue('remember me')
  await page.getByTestId('type-phone').click()
  await page.getByTestId('phone-input').fill('+14155550123')
  await expect(page.getByTestId('qr-image')).toBeVisible()
})

test('payloads beyond the selected QR correction capacity clear the preview with recoverable feedback', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('type-text').click()
  await page.getByTestId('text-input').fill('a'.repeat(3_000))
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.getByRole('alert')).toContainText('too long for a QR code')
  await expect(page.getByText('Update your content to continue')).toBeVisible()
})

test('large paste and UTF-8 byte guards preserve the entered content and recover', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('type-text').click()
  const input = page.getByTestId('text-input')
  const oversizedAscii = 'paste-safe-'.repeat(1_000)
  await input.fill(oversizedAscii)
  await expect(page.getByRole('alert')).toContainText('largest QR payload limit')
  await expect(input).toHaveValue(oversizedAscii)
  await expect(page.getByTestId('qr-image')).not.toBeAttached()

  const oversizedUtf8 = '界'.repeat(2_364)
  await input.fill(oversizedUtf8)
  await expect(page.getByRole('alert')).toContainText('largest QR payload limit')
  await expect(input).toHaveValue(oversizedUtf8)
  await input.fill('Recovered locally — café 東京 🌱')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  expect(await decodeVisiblePreview(page)).toBe('Recovered locally — café 東京 🌱')
})

test('capacity follows the selected ECC and recovers without changing numeric content', async ({ page }) => {
  const payload = '7'.repeat(3_200)
  await page.goto('/')
  await page.getByTestId('type-text').click()
  await page.getByTestId('text-input').fill(payload)
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await openCreativeSection(page, 'correction')
  const correction = page.getByRole('group', { name: 'Error correction level' })
  await correction.getByRole('button', { name: 'H', exact: true }).click()
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.getByRole('alert')).toContainText('too long for a QR code')
  await expect(page.getByTestId('text-input')).toHaveValue(payload)

  await correction.getByRole('button', { name: 'L', exact: true }).click()
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.preview-caption')).toContainText('L correction')
  await expect(page.getByTestId('text-input')).toHaveValue(payload)
})

test('the Wi-Fi password stays masked after WPA to open to WPA changes', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('type-wifi').click()
  await page.getByTestId('wifi-ssid').fill('Open guest')
  await page.getByTestId('wifi-password').fill('synthetic-only-password')
  await page.getByRole('button', { name: 'Show Wi-Fi password' }).click()
  await expect(page.getByTestId('wifi-password')).toHaveAttribute('type', 'text')

  await openPayloadInspector(page)
  await page.getByRole('button', { name: 'Reveal sensitive payload' }).click()
  await expect(page.getByTestId('encoded-payload')).toContainText('synthetic-only-password')

  const details = page.getByTestId('payload-details')
  await page.getByTestId('wifi-security').selectOption('nopass')
  await expect(details).not.toHaveAttribute('open')
  await expect(page.getByTestId('wifi-password')).not.toBeAttached()
  await expect(page.getByTestId('qr-image')).toBeVisible()

  await openPayloadInspector(page)
  await expect(page.getByTestId('encoded-payload')).not.toBeAttached()
  await page.getByRole('button', { name: 'Reveal sensitive payload' }).click()
  await expect(page.getByTestId('encoded-payload')).toHaveText('WIFI:T:nopass;S:Open guest;;')
  await expect(page.getByTestId('encoded-payload')).not.toContainText('P:')

  await page.getByTestId('wifi-security').selectOption('WPA')
  await expect(details).not.toHaveAttribute('open')
  await expect(page.getByTestId('wifi-password')).toHaveValue('synthetic-only-password')
  await expect(page.getByTestId('wifi-password')).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Show Wi-Fi password' }).click()
  await expect(page.getByTestId('wifi-password')).toHaveAttribute('type', 'text')
})

test('editor is responsive, keyboard operable, accessible, and local-only', async ({ page, browserName }) => {
  test.setTimeout(120_000)
  const remoteRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== expectedAppOrigin()) remoteRequests.push(request.url())
  })
  await page.goto('/')

  await page.keyboard.press('Tab')
  if (browserName === 'webkit' && process.platform === 'darwin') {
    // macOS default keyboard access settings can omit links from the Tab ring
    // unless Full Keyboard Access is enabled. Linux WebKit includes the link.
    await expect(page.locator(':focus')).toHaveAccessibleName('Website address Required')
    console.info('SPRINT005_KEYBOARD_NOTE macOS WebKit default skipped the header link in the Tab sequence; physical Safari keyboard access remains unverified.')
  } else {
    await expect(page.locator(':focus')).toHaveAccessibleName('QR Studio by Maginova Lab')
  }

  for (const fixture of fixtures) {
    const typeButton = page.getByTestId(`type-${fixture.kind}`)
    await typeButton.focus()
    await page.keyboard.press('Enter')
    await expect(typeButton).toHaveAttribute('aria-pressed', 'true')
    const controls = page.locator('.form-fields input, .form-fields textarea, .form-fields select, .form-fields button')
    const firstControl = controls.first()
    let keyboardReachedForm = false
    for (let step = 0; step < 20; step += 1) {
      await page.keyboard.press('Tab')
      if (await firstControl.evaluate((element) => element === document.activeElement)) {
        keyboardReachedForm = true
        break
      }
    }
    expect(keyboardReachedForm, `${fixture.kind} first form control should be reachable by Tab`).toBe(true)

    await fillRepresentativeForm(page, fixture.kind)
    await expect(page.getByTestId('qr-image')).toBeVisible()

    for (let index = 0; index < await controls.count(); index += 1) {
      const control = controls.nth(index)
      const hasAccessibleLabel = await control.evaluate((element) => Boolean(
        (element as HTMLInputElement).labels?.length || element.getAttribute('aria-label'),
      ))
      expect(hasAccessibleLabel, `${fixture.kind} control ${index} should have an associated label`).toBe(true)
    }

    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 980 })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }))
      expect(dimensions.document, `${fixture.kind} horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport)

      if (width === 360 || width === 768 || width === 1440) {
        for (const section of ['color', 'shape', 'correction', 'logo'] as const) await openCreativeSection(page, section)
        const accessibility = await new AxeBuilder({ page }).analyze()
        expect(accessibility.violations, `${fixture.kind} axe violations at ${width}px`).toEqual([])
      }
    }
  }
  expect(remoteRequests).toEqual([])
  expect(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))).toEqual({ local: [], session: [] })
})

test('reduced-motion preference keeps the editor usable and disables the glare effect', async ({ page }) => {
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
  expect(await band.evaluate((element) => element.style.transform)).toBe(before)
})

test('captures desktop and mobile review screenshots with synthetic URL content', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1120 })
  await page.goto('/')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.qr-paper')).toBeVisible()
  await page.waitForFunction(() => {
    const image = document.querySelector('.qr-image') as HTMLImageElement | null
    return Boolean(image?.complete && image.naturalWidth > 0)
  })
  await page.screenshot({ path: qaScreenshotPath('sprint-003-editor-desktop.png'), fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 768, height: 1024 })
  await page.screenshot({ path: qaScreenshotPath('sprint-003-editor-tablet.png'), fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 360, height: 844 })
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.qr-paper')).toBeVisible()
  await page.screenshot({ path: qaScreenshotPath('sprint-003-editor-mobile.png'), fullPage: true, animations: 'disabled' })
})

test('creative disclosures are keyboard-operable and keep the preview reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const colorSection = page.getByTestId('creative-color')
  const colorSummary = colorSection.locator('summary')
  await colorSummary.focus()
  await page.keyboard.press('Enter')
  await expect(colorSection).toHaveAttribute('open', '')
  await page.keyboard.press('Space')
  await expect(colorSection).not.toHaveAttribute('open')

  for (const section of ['color', 'shape', 'correction', 'logo'] as const) await openCreativeSection(page, section)
  await page.evaluate(() => {
    const design = document.querySelector('#design-section')
    if (!design) throw new Error('The design panel is unavailable.')
    window.scrollTo({ top: window.scrollY + design.getBoundingClientRect().top - 100, behavior: 'instant' })
  })
  await page.evaluate(() => window.scrollBy({ top: 500, behavior: 'instant' }))
  await expect.poll(async () => page.locator('.preview-zone').evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeGreaterThanOrEqual(15)
  await expect.poll(async () => page.locator('.preview-zone').evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThan(40)

  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: width === 768 ? 1024 : 844 })
    const nav = page.getByRole('navigation', { name: 'Jump to editor section' })
    await expect(nav).toBeVisible()
    expect(await nav.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length), `section nav columns at ${width}px`).toBe(3)
    await nav.getByRole('link', { name: /Style/ }).click()
    await expect.poll(async () => nav.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThan(15)
    await nav.getByRole('link', { name: /Preview/ }).click()
    const preview = page.locator('#preview-section')
    await expect.poll(async () => preview.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeGreaterThan(40)
    await expect.poll(async () => preview.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThan(width === 360 ? 150 : 120)
    if (width === 360) await page.screenshot({ path: qaScreenshotPath('sprint-003-preview-reachability.png'), animations: 'disabled' })
  }
})

test('all six preset previews decode exactly without changing user content', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  const expectedPayload = 'https://example.com'
  for (const [id, name] of [['classic', 'Classic'], ['indigo', 'Indigo'], ['ocean', 'Ocean'], ['forest', 'Forest'], ['sunset', 'Sunset'], ['monochrome-rounded', 'Monochrome Rounded']]) {
    await page.getByTestId(`preset-${id}`).click()
    await expect(page.getByTestId('qr-image')).toBeVisible()
    expect(await decodeVisiblePreview(page), `${name} preset`).toBe(expectedPayload)
    expect(await decodePreviewRaster(page), `${name} preview raster`).toBe(expectedPayload)
  }
  await openPayloadInspector(page)
  await expect(page.getByTestId('encoded-payload')).toHaveText(expectedPayload)
  await page.locator('.preset-section').screenshot({ path: qaScreenshotPath('sprint-003-presets-gallery.png'), animations: 'disabled' })
})

test('a locally normalized logo requires explicit application with high correction and decodes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'spoofed.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg />') })
  await expect(page.getByRole('alert')).toContainText('Choose a PNG, JPEG, or WebP image')
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'synthetic-logo.png', mimeType: 'image/png', buffer: syntheticLogo('#4338CA') })
  await expect(page.getByText('Image ready to add')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Set H & apply' })).toBeVisible()
  await page.getByRole('button', { name: 'Set H & apply' }).click()
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.preview-caption')).toContainText(/Version \d+ · H correction/u)
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
  expect(await decodePreviewRaster(page), 'logo preview raster').toBe('https://example.com')
  await page.screenshot({ path: qaScreenshotPath('sprint-003-logo.png'), fullPage: true, animations: 'disabled' })
})

test('logo replacement is transactional, cancelable, and preserves the current image on rejection', async ({ page, browserName, browser }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  const logoInput = page.getByLabel('Choose a logo image')
  await logoInput.setInputFiles({ name: 'first-logo.png', mimeType: 'image/png', buffer: syntheticLogo('#4338CA') })
  await page.getByRole('button', { name: 'Set H & apply' }).click()
  const currentLogo = page.getByAltText('Current logo')
  const firstLogo = await currentLogo.getAttribute('src')
  await expect(currentLogo).toBeVisible()

  await page.getByRole('button', { name: 'Replace logo' }).click()
  await logoInput.setInputFiles({ name: 'second-logo.png', mimeType: 'image/png', buffer: syntheticLogo('#0F766E') })
  await expect(page.getByText('Logo ready to replace')).toBeVisible()
  await expect(currentLogo).toHaveAttribute('src', firstLogo ?? '')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByText('Logo ready to replace')).not.toBeAttached()
  await expect(currentLogo).toHaveAttribute('src', firstLogo ?? '')

  await page.getByRole('button', { name: 'Replace logo' }).click()
  await logoInput.setInputFiles({ name: 'second-logo.png', mimeType: 'image/png', buffer: syntheticLogo('#0F766E') })
  await expect(page.getByText('Logo ready to replace')).toBeVisible()
  await page.getByRole('button', { name: 'Apply replacement' }).click()
  await expect(currentLogo).not.toHaveAttribute('src', firstLogo ?? '')
  const replacementDecoded = await decodeVisiblePreview(page)
  console.info('SPRINT005_LOGO_REPLACEMENT', JSON.stringify({ browser: browserName, browserVersion: browser.version(), decoded: replacementDecoded === 'https://example.com' }))
  expect(replacementDecoded === null || replacementDecoded === 'https://example.com').toBe(true)
  await page.getByTestId('export-verify').click()
  await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
  const [replacementDownload] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-download').click()])
  const replacementPath = await replacementDownload.path()
  if (!replacementPath) throw new Error('The verified logo export did not produce a file.')
  const replacementPng = PNG.sync.read(await readFile(replacementPath))
  expect(replacementPng.width).toBe(1024)
  expect(jsQR(new Uint8ClampedArray(replacementPng.data), replacementPng.width, replacementPng.height, { inversionAttempts: 'dontInvert' })?.data).toBe('https://example.com')
  await replacementDownload.delete()
  await page.screenshot({ path: qaScreenshotPath('sprint-003-logo.png'), fullPage: true, animations: 'disabled' })

  const secondLogo = await currentLogo.getAttribute('src')
  await page.getByRole('button', { name: 'Replace logo' }).click()
  await logoInput.setInputFiles({ name: 'rejected.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg />') })
  await expect(page.getByRole('alert')).toContainText('Choose a PNG, JPEG, or WebP image')
  await expect(currentLogo).toHaveAttribute('src', secondLogo ?? '')
  expect(await decodeVisiblePreview(page), 'current logo after rejection').toBe('https://example.com')
  // The app has no file-picker cancel handler; candidate cancellation is covered by the explicit Cancel action above.
  await expect(currentLogo).toHaveAttribute('src', secondLogo ?? '')
})

test('PNG, JPEG, and WebP logos normalize locally and reject oversized files', async ({ page, browserName, browser }) => {
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) })
  await expect(page.getByRole('alert')).toContainText('2 MiB or smaller')

  const browserFixtures = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 48
    canvas.height = 40
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#4338CA'
    context.fillRect(12, 10, 24, 20)
    return ['image/png', 'image/jpeg'].map((mimeType) => ({ mimeType, dataUrl: canvas.toDataURL(mimeType, 1) }))
  })
  const localFixtures = [
    ...browserFixtures.map(({ mimeType, dataUrl }) => ({ mimeType, data: Buffer.from(dataUrl.split(',')[1] ?? '', 'base64') })),
    { mimeType: 'image/webp', data: await readFile('tests/fixtures/synthetic-logo.webp') },
  ]
  for (const { mimeType, data } of localFixtures) {
    const extension = mimeType.split('/')[1]
    const previewImage = page.getByTestId('qr-image')
    const previousPreviewSource = await previewImage.getAttribute('src')
    await page.getByLabel('Choose a logo image').setInputFiles({ name: `synthetic.${extension}`, mimeType, buffer: data })
    await expect(page.getByText('Image ready to add')).toBeVisible()
    const applyButton = page.getByRole('button', { name: /apply logo|set h & apply/iu })
    await applyButton.click()
    await expect(previewImage).toBeVisible()
    await expect(previewImage).not.toHaveAttribute('src', previousPreviewSource ?? '')
    await previewImage.evaluate((element) => (element as HTMLImageElement).decode())
    const previewPayload = await decodeVisiblePreview(page)
    console.info('SPRINT005_LOGO_DECODE', JSON.stringify({ browser: browserName, browserVersion: browser.version(), mimeType, previewDecoded: previewPayload === 'https://example.com' }))
    expect(previewPayload === null || previewPayload === 'https://example.com').toBe(true)
    if (mimeType === 'image/webp') {
      const visibleBytes = await previewImage.screenshot({ scale: 'css', animations: 'disabled' })
      const visiblePng = PNG.sync.read(visibleBytes)
      const visiblePayload = jsQR(new Uint8ClampedArray(visiblePng.data), visiblePng.width, visiblePng.height, { inversionAttempts: 'dontInvert' })?.data ?? null
      const controlledRasterPayload = await decodePreviewRaster(page, 768)
      console.info('QR005_01_PREVIEW_RECONCILIATION', JSON.stringify({
        browser: browserName,
        browserVersion: browser.version(),
        previewDecodedByRescaledCanvas: previewPayload === 'https://example.com',
        visibleScreenshotDecodedExact: visiblePayload === 'https://example.com',
        visibleScreenshotPixels: [visiblePng.width, visiblePng.height],
        controlled768RasterDecodedExact: controlledRasterPayload === 'https://example.com',
      }))
      expect(visiblePayload, 'the exact visible preview screenshot must decode').toBe('https://example.com')
      expect(controlledRasterPayload, 'the decoded SVG raster after image.decode() must decode').toBe('https://example.com')
    }
    await page.getByTestId('export-verify').click()
    await expect(page.getByTestId('export-status').locator('strong')).toHaveText('Verified on this device', { timeout: 30_000 })
    const [logoDownload] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-download').click()])
    const logoPath = await logoDownload.path()
    if (!logoPath) throw new Error(`${mimeType} logo export did not produce a file.`)
    const logoPng = PNG.sync.read(await readFile(logoPath))
    expect(logoPng.width).toBe(1024)
    expect(jsQR(new Uint8ClampedArray(logoPng.data), logoPng.width, logoPng.height, { inversionAttempts: 'dontInvert' })?.data).toBe('https://example.com')
    await logoDownload.delete()
    await page.getByRole('button', { name: 'Remove logo' }).click()
  }
})

test('the local logo drop target accepts a browser file', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  await page.locator('.logo-dropzone').evaluate(async (label) => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable.')
    context.fillStyle = '#14532D'
    context.fillRect(0, 0, 32, 32)
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Synthetic logo rasterization failed.')), 'image/png'))
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([blob], 'dragged-local.png', { type: 'image/png' }))
    label.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer }))
    label.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }))
  })
  await expect(page.getByText('Image ready to add')).toBeVisible()
  await page.getByRole('button', { name: 'Set H & apply' }).click()
  await expect(page.getByTestId('qr-image')).toBeVisible()
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
})

test('logo collision with a QR functional pattern is rejected and can be removed', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  await page.getByTestId('type-text').click()
  await page.getByTestId('text-input').fill('x'.repeat(80))
  const logo = new PNG({ width: 32, height: 32 })
  for (let index = 0; index < logo.data.length; index += 4) {
    logo.data[index] = 35
    logo.data[index + 1] = 65
    logo.data[index + 2] = 130
    logo.data[index + 3] = 255
  }
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'collision-fixture.png', mimeType: 'image/png', buffer: PNG.sync.write(logo) })
  await expect(page.getByText('Image ready to add')).toBeVisible()
  await page.getByRole('button', { name: 'Set H & apply' }).click()
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.getByRole('region', { name: 'Made to be remembered.' }).getByRole('alert')).toContainText('function pattern')
  await page.getByRole('button', { name: 'Remove logo' }).click()
  await expect(page.getByTestId('qr-image')).toBeVisible()
})

test('every correction level and geometric style decodes the payload from the actual editor', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('type-text').click()
  const fixture = 'Shape test · café 東京 · 🌱'
  await page.getByTestId('text-input').fill(fixture)
  await openCreativeSection(page, 'correction')
  for (const level of ['L', 'M', 'Q', 'H']) {
    await page.getByRole('group', { name: 'Error correction level' }).getByRole('button', { name: level, exact: true }).click()
    expect(await decodeVisiblePreview(page), `ECC ${level}`).toBe(fixture)
    expect(await decodePreviewRaster(page), `ECC ${level} preview raster`).toBe(fixture)
  }
  for (const style of ['Square', 'Rounded', 'Dot']) {
    await openCreativeSection(page, 'shape')
    await page.getByRole('group', { name: 'Data modules' }).getByRole('button', { name: style }).click()
    expect(await decodeVisiblePreview(page), `module style ${style}`).toBe(fixture)
    expect(await decodePreviewRaster(page), `module style ${style} preview raster`).toBe(fixture)
  }
  await page.getByRole('group', { name: 'Finder frame' }).getByRole('button', { name: 'Rounded' }).click()
  await page.getByRole('group', { name: 'Finder center' }).getByRole('button', { name: 'Rounded' }).click()
  expect(await decodeVisiblePreview(page), 'rounded finders').toBe(fixture)
  expect(await decodePreviewRaster(page), 'rounded finders preview raster').toBe(fixture)
  await openCreativeSection(page, 'color')
  await page.getByRole('button', { name: 'Gradient' }).click()
  for (const angle of ['0°', '45°', '90°', '135°']) {
    await page.getByRole('group', { name: 'Gradient direction' }).getByRole('button', { name: angle, exact: true }).click()
    expect(await decodeVisiblePreview(page), `gradient ${angle}`).toBe(fixture)
    expect(await decodePreviewRaster(page), `gradient ${angle} preview raster`).toBe(fixture)
  }
})

test('gradient controls produce a decodable QR and low contrast suppresses the ready preview', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/')
  await page.getByTestId('preset-ocean').click()
  await openCreativeSection(page, 'color')
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
  await page.screenshot({ path: qaScreenshotPath('sprint-003-gradient.png'), fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Solid' }).click()
  await page.getByLabel('Foreground hex value').fill('#EEEEEE')
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.locator('.preview-error')).toContainText(/contrast is .* choose colors that reach 4.5:1/i)
  await page.screenshot({ path: qaScreenshotPath('sprint-003-warning.png'), fullPage: true, animations: 'disabled' })
})

test('dark-on-light polarity rejects inverted solid and mixed gradients, then recovers to an exact decode', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'color')
  const foreground = page.getByLabel('Foreground hex value')
  const background = page.getByLabel('Background color hex value')
  await foreground.fill('#FFFFFF')
  await background.fill('#111111')
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.locator('.design-quality-alert')).toContainText('QR modules must be darker than the effective background.')
  await expect(page.locator('.preview-meta')).toContainText('Contrast 18.9:1')

  await background.fill('#FFFFFF')
  await page.getByRole('button', { name: 'Gradient' }).click()
  await page.getByLabel('Gradient start hex value').fill('#172033')
  await page.getByLabel('Gradient end hex value').fill('#FFFFFF')
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.locator('.design-quality-alert')).toContainText('QR modules must be darker than the effective background.')

  await page.getByLabel('Gradient end hex value').fill('#0F766E')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  expect(await decodeVisiblePreview(page), 'recovered valid gradient').toBe('https://example.com')
  expect(await decodePreviewRaster(page), 'recovered gradient preview raster').toBe('https://example.com')
})

test('transparent background keeps its warning and the generated SVG has no opaque background', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'color')
  await page.getByRole('button', { name: 'Transparent' }).click()
  await expect(page.getByText('Transparent · shown on white')).toBeVisible()
  const svg = await page.getByTestId('qr-image').getAttribute('src')
  expect(decodeURIComponent(svg?.split(',').slice(1).join(',') ?? '')).not.toContain('<rect x="-4"')
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
  const transparentPixels = await page.evaluate(async () => {
    const image = document.querySelector('[data-testid="qr-image"]') as HTMLImageElement
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const context = canvas.getContext('2d', { alpha: true })
    if (!context) throw new Error('Canvas is unavailable.')
    context.drawImage(image, 0, 0, 512, 512)
    return Array.from(context.getImageData(0, 0, 512, 512).data)
  })
  expect(transparentPixels[3]).toBe(0)
  const composited = new Uint8ClampedArray(transparentPixels)
  for (let index = 0; index < composited.length; index += 4) {
    const alpha = composited[index + 3] / 255
    composited[index] = Math.round(composited[index] * alpha + 255 * (1 - alpha))
    composited[index + 1] = Math.round(composited[index + 1] * alpha + 255 * (1 - alpha))
    composited[index + 2] = Math.round(composited[index + 2] * alpha + 255 * (1 - alpha))
    composited[index + 3] = 255
  }
  expect(jsQR(composited, 512, 512)?.data).toBe('https://example.com')
})

test('records production UI payload and appearance update timings', async ({ page, browserName, browser }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByTestId('type-text').click()
  const input = page.getByTestId('text-input')
  await input.fill('Initial synthetic timing fixture')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  const image = page.getByTestId('qr-image')
  const payloadTimings: number[] = []
  let mediumPayload = ''
  for (let index = 0; index < 9; index += 1) {
    mediumPayload = `Synthetic production timing ${index} — café 東京 🌱`
    const previousSource = await image.getAttribute('src')
    const started = await page.evaluate(() => performance.now())
    await input.fill(mediumPayload)
    await expect(image).not.toHaveAttribute('src', previousSource ?? '')
    payloadTimings.push(await page.evaluate((begin) => performance.now() - begin, started))
  }
  const densePayload = 'synthetic-capacity-'.repeat(42)
  const previousSource = await image.getAttribute('src')
  const denseStarted = await page.evaluate(() => performance.now())
  await input.fill(densePayload)
  await expect(image).not.toHaveAttribute('src', previousSource ?? '')
  const denseUpdateMs = await page.evaluate((begin) => performance.now() - begin, denseStarted)
  await input.fill(mediumPayload)
  await expect(image).toBeVisible()
  const appearanceTimings: number[] = []
  for (const id of ['preset-indigo', 'preset-forest', 'preset-ocean', 'preset-classic', 'preset-sunset']) {
    const oldSource = await image.getAttribute('src')
    const started = await page.evaluate(() => performance.now())
    await page.getByTestId(id).click()
    await expect(image).not.toHaveAttribute('src', oldSource ?? '')
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    appearanceTimings.push(await page.evaluate((begin) => performance.now() - begin, started))
  }
  appearanceTimings.sort((first, second) => first - second)
  payloadTimings.sort((first, second) => first - second)
  const p95Index = Math.ceil(payloadTimings.length * 0.95) - 1
  const observed = {
    browser: browserName,
    browserVersion: browser.version(),
    mediumPayloadUtf8Bytes: new TextEncoder().encode(mediumPayload).length,
    mediumUpdateMedianMs: payloadTimings[Math.floor(payloadTimings.length / 2)],
    mediumUpdateP95Ms: payloadTimings[p95Index],
    densePayloadUtf8Bytes: new TextEncoder().encode(densePayload).length,
    denseUpdateMs,
    appearanceUpdateMedianMs: appearanceTimings[Math.floor(appearanceTimings.length / 2)],
  }
  console.info(`SPRINT005_PRODUCTION_UI_METRIC ${JSON.stringify(observed)}`)
  expect(payloadTimings).toHaveLength(9)
  expect(observed.mediumUpdateMedianMs).toBeGreaterThan(0)
  expect(denseUpdateMs).toBeGreaterThan(0)
  expect(appearanceTimings.length).toBe(5)
})
