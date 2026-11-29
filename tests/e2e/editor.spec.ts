import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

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

async function decodeRendererPng(page: import('@playwright/test').Page, size = 512): Promise<string | null> {
  const bytes = await page.evaluate(async (pixelSize) => {
    const image = document.querySelector('[data-testid="qr-image"]') as HTMLImageElement | null
    if (!image) throw new Error('There is no generated QR preview.')
    const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))
    const engine = await import('/src/qr/engine.ts')
    const png = await engine.renderPng(svg, pixelSize)
    return Array.from(new Uint8Array(await png.arrayBuffer()))
  }, size)
  const raster = PNG.sync.read(Buffer.from(bytes))
  return jsQR(new Uint8ClampedArray(raster.data), raster.width, raster.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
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

test('each real content form generates a preview and exact SVG/PNG round-trips', async ({ page }) => {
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

    const technicalArtifacts = await page.evaluate(async (value) => {
      const engine = await import('/src/qr/engine.ts')
      const artifact = engine.createQrArtifact(value, 'Q')
      const rasterCases = await Promise.all([256, 512, 1024].map(async (size) => {
        const pngBlob = await engine.renderPng(artifact.svg, size)
        return { size, bytes: Array.from(new Uint8Array(await pngBlob.arrayBuffer())) }
      }))
      const image = new Image()
      const svgUrl = URL.createObjectURL(new Blob([artifact.svg], { type: 'image/svg+xml;charset=utf-8' }))
      image.src = svgUrl
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable.')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, 512, 512)
      context.drawImage(image, 0, 0, 512, 512)
      URL.revokeObjectURL(svgUrl)
      return {
        svgPixels: Array.from(context.getImageData(0, 0, 512, 512).data),
        rasterCases,
        quietZoneModules: artifact.quietZoneModules,
        matrixSize: artifact.matrixSize,
        version: artifact.version,
      }
    }, fixture.expected)
    const svgDecoded = jsQR(new Uint8ClampedArray(technicalArtifacts.svgPixels), 512, 512, { inversionAttempts: 'attemptBoth' })
    expect(technicalArtifacts.quietZoneModules).toBe(4)
    expect(technicalArtifacts.matrixSize).toBe(technicalArtifacts.version * 4 + 17)
    expect(svgDecoded?.data).toBe(fixture.expected)
    for (const raster of technicalArtifacts.rasterCases) {
      const artifactPng = PNG.sync.read(Buffer.from(raster.bytes))
      expect(artifactPng.width, `PNG width ${raster.size}`).toBe(raster.size)
      const pngDecoded = jsQR(new Uint8ClampedArray(artifactPng.data), artifactPng.width, artifactPng.height, { inversionAttempts: 'attemptBoth' })
      expect(pngDecoded?.data, `PNG at ${raster.size}px`).toBe(fixture.expected)
    }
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

test('editor is responsive, keyboard operable, accessible, and local-only', async ({ page }) => {
  const remoteRequests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') remoteRequests.push(request.url())
  })
  await page.goto('/')

  await page.keyboard.press('Tab')
  await expect(page.locator(':focus')).toHaveAccessibleName('QR Studio by Maginova Lab')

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
  await page.screenshot({ path: 'docs/evidence/sprint-003-editor-desktop.png', fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 768, height: 1024 })
  await page.screenshot({ path: 'docs/evidence/sprint-003-editor-tablet.png', fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 360, height: 844 })
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.qr-paper')).toBeVisible()
  await page.screenshot({ path: 'docs/evidence/sprint-003-editor-mobile.png', fullPage: true, animations: 'disabled' })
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
    if (width === 360) await page.screenshot({ path: 'docs/evidence/sprint-003-preview-reachability.png', animations: 'disabled' })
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
    expect(await decodeRendererPng(page), `${name} PNG`).toBe(expectedPayload)
  }
  await openPayloadInspector(page)
  await expect(page.getByTestId('encoded-payload')).toHaveText(expectedPayload)
  await page.locator('.preset-section').screenshot({ path: 'docs/evidence/sprint-003-presets-gallery.png', animations: 'disabled' })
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
  expect(await decodeRendererPng(page), 'logo PNG').toBe('https://example.com')
  await page.screenshot({ path: 'docs/evidence/sprint-003-logo.png', fullPage: true, animations: 'disabled' })
})

test('logo replacement is transactional, cancelable, and preserves the current image on rejection', async ({ page }) => {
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
  expect(await decodeVisiblePreview(page), 'replacement preview').toBe('https://example.com')
  expect(await decodeRendererPng(page), 'replacement PNG').toBe('https://example.com')
  await page.screenshot({ path: 'docs/evidence/sprint-003-logo.png', fullPage: true, animations: 'disabled' })

  const secondLogo = await currentLogo.getAttribute('src')
  await page.getByRole('button', { name: 'Replace logo' }).click()
  await logoInput.setInputFiles({ name: 'rejected.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg />') })
  await expect(page.getByRole('alert')).toContainText('Choose a PNG, JPEG, or WebP image')
  await expect(currentLogo).toHaveAttribute('src', secondLogo ?? '')
  expect(await decodeVisiblePreview(page), 'current logo after rejection').toBe('https://example.com')
  await logoInput.dispatchEvent('cancel')
  await expect(currentLogo).toHaveAttribute('src', secondLogo ?? '')
})

test('PNG, JPEG, and WebP logos normalize locally and reject oversized files', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'logo')
  await page.getByLabel('Choose a logo image').setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) })
  await expect(page.getByRole('alert')).toContainText('2 MiB or smaller')

  const localFixtures = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 48
    canvas.height = 40
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#4338CA'
    context.fillRect(12, 10, 24, 20)
    return ['image/png', 'image/jpeg', 'image/webp'].map((mimeType) => ({ mimeType, dataUrl: canvas.toDataURL(mimeType) }))
  })
  for (const { mimeType, dataUrl } of localFixtures) {
    const encoded = dataUrl.split(',')[1]
    if (!encoded) throw new Error(`The browser could not create ${mimeType}.`)
    const buffer = Buffer.from(encoded, 'base64')
    const extension = mimeType.split('/')[1]
    await page.getByLabel('Choose a logo image').setInputFiles({ name: `synthetic.${extension}`, mimeType, buffer })
    await expect(page.getByText('Image ready to add')).toBeVisible()
    const applyButton = page.getByRole('button', { name: /apply logo|set h & apply/iu })
    await applyButton.click()
    await expect(page.getByTestId('qr-image')).toBeVisible()
    expect(await decodeVisiblePreview(page), `${mimeType} logo`).toBe('https://example.com')
    expect(await decodeRendererPng(page), `${mimeType} logo PNG`).toBe('https://example.com')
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
    expect(await decodeRendererPng(page), `ECC ${level} PNG`).toBe(fixture)
  }
  for (const style of ['Square', 'Rounded', 'Dot']) {
    await openCreativeSection(page, 'shape')
    await page.getByRole('group', { name: 'Data modules' }).getByRole('button', { name: style }).click()
    expect(await decodeVisiblePreview(page), `module style ${style}`).toBe(fixture)
    expect(await decodeRendererPng(page), `module style ${style} PNG`).toBe(fixture)
  }
  await page.getByRole('group', { name: 'Finder frame' }).getByRole('button', { name: 'Rounded' }).click()
  await page.getByRole('group', { name: 'Finder center' }).getByRole('button', { name: 'Rounded' }).click()
  expect(await decodeVisiblePreview(page), 'rounded finders').toBe(fixture)
  expect(await decodeRendererPng(page), 'rounded finders PNG').toBe(fixture)
  await openCreativeSection(page, 'color')
  await page.getByRole('button', { name: 'Gradient' }).click()
  for (const angle of ['0°', '45°', '90°', '135°']) {
    await page.getByRole('group', { name: 'Gradient direction' }).getByRole('button', { name: angle, exact: true }).click()
    expect(await decodeVisiblePreview(page), `gradient ${angle}`).toBe(fixture)
    expect(await decodeRendererPng(page), `gradient ${angle} PNG`).toBe(fixture)
  }
})

test('gradient controls produce a decodable QR and low contrast suppresses the ready preview', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/')
  await page.getByTestId('preset-ocean').click()
  await openCreativeSection(page, 'color')
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
  await page.screenshot({ path: 'docs/evidence/sprint-003-gradient.png', fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Solid' }).click()
  await page.getByLabel('Foreground hex value').fill('#EEEEEE')
  await expect(page.getByTestId('qr-image')).not.toBeAttached()
  await expect(page.locator('.preview-error')).toContainText(/contrast is .* choose colors that reach 4.5:1/i)
  await page.screenshot({ path: 'docs/evidence/sprint-003-warning.png', fullPage: true, animations: 'disabled' })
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
  expect(await decodeRendererPng(page), 'recovered gradient PNG').toBe('https://example.com')
})

test('transparent background keeps its warning and the generated SVG has no opaque background', async ({ page }) => {
  await page.goto('/')
  await openCreativeSection(page, 'color')
  await page.getByRole('button', { name: 'Transparent' }).click()
  await expect(page.getByText('Transparent · shown on white')).toBeVisible()
  const svg = await page.getByTestId('qr-image').getAttribute('src')
  expect(decodeURIComponent(svg?.split(',').slice(1).join(',') ?? '')).not.toContain('<rect x="-4"')
  expect(await decodeVisiblePreview(page)).toBe('https://example.com')
  const pngBytes = await page.evaluate(async () => {
    const image = document.querySelector('[data-testid="qr-image"]') as HTMLImageElement
    const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))
    const engine = await import('/src/qr/engine.ts')
    const blob = await engine.renderPng(svg, 512)
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  })
  const transparentPng = PNG.sync.read(Buffer.from(pngBytes))
  expect(transparentPng.data[3]).toBe(0)
  const composited = new Uint8ClampedArray(transparentPng.data)
  for (let index = 0; index < composited.length; index += 4) {
    const alpha = composited[index + 3] / 255
    composited[index] = Math.round(composited[index] * alpha + 255 * (1 - alpha))
    composited[index + 1] = Math.round(composited[index + 1] * alpha + 255 * (1 - alpha))
    composited[index + 2] = Math.round(composited[index + 2] * alpha + 255 * (1 - alpha))
    composited[index + 3] = 255
  }
  expect(jsQR(composited, transparentPng.width, transparentPng.height)?.data).toBe('https://example.com')
})

test('records local encoder, renderer, and appearance update timings', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  const engineTimings = await page.evaluate(async () => {
    const engine = await import('/src/qr/engine.ts')
    const design = {
      foreground: { kind: 'solid' as const, color: '#172033' as const },
      background: { kind: 'solid' as const, color: '#FFFFFF' as const },
      dataModuleStyle: 'square' as const,
      finderFrameStyle: 'square' as const,
      finderCenterStyle: 'square' as const,
      errorCorrection: 'Q' as const,
      quietZone: 4 as const,
      logo: null,
    }
    const samples = (action: () => unknown, count: number) => {
      const times: number[] = []
      for (let index = 0; index < count; index += 1) {
        const start = performance.now()
        action()
        times.push(performance.now() - start)
      }
      return times.sort((first, second) => first - second)
    }
    const median = (values: number[]) => values[Math.floor(values.length / 2)] ?? 0
    const mediumPayload = 'https://qr.example.test/menu?campaign=creative-editor&table=studio-01'
    const matrixSamples = samples(() => engine.encodeMatrix(mediumPayload, 'Q'), 31)
    const matrix = engine.encodeMatrix(mediumPayload, 'Q')
    const appearanceSet = [
      design,
      { ...design, dataModuleStyle: 'rounded' as const },
      { ...design, dataModuleStyle: 'dot' as const },
      { ...design, foreground: { kind: 'linear' as const, start: '#075985' as const, end: '#0F766E' as const, angle: 45 as const } },
    ]
    let appearanceIndex = 0
    const renderSamples = samples(() => {
      const current = appearanceSet[appearanceIndex % appearanceSet.length] ?? design
      appearanceIndex += 1
      engine.renderSvg(matrix, current)
    }, 31)
    const densePayload = 'synthetic-capacity-'.repeat(42)
    const denseStart = performance.now()
    const denseMatrix = engine.encodeMatrix(densePayload, 'Q')
    const denseEncodeMs = performance.now() - denseStart
    return {
      chromium: navigator.userAgent.match(/Chrome\/([\d.]+)/u)?.[1] ?? 'unknown',
      mediumBytes: new TextEncoder().encode(mediumPayload).length,
      mediumMatrix: matrix.size,
      encodeMedianMs: median(matrixSamples),
      renderMedianMs: median(renderSamples),
      denseBytes: new TextEncoder().encode(densePayload).length,
      denseVersion: denseMatrix.version,
      denseEncodeMs,
    }
  })
  const appearanceTimings: number[] = []
  for (const id of ['preset-indigo', 'preset-forest', 'preset-ocean', 'preset-classic', 'preset-sunset']) {
    const image = page.getByTestId('qr-image')
    const oldSource = await image.getAttribute('src')
    const started = await page.evaluate(() => performance.now())
    await page.getByTestId(id).click()
    await expect(image).not.toHaveAttribute('src', oldSource ?? '')
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
    appearanceTimings.push(await page.evaluate((begin) => performance.now() - begin, started))
  }
  appearanceTimings.sort((first, second) => first - second)
  console.log(`SPRINT003_PERFORMANCE ${JSON.stringify({ ...engineTimings, appearanceUpdateMedianMs: appearanceTimings[Math.floor(appearanceTimings.length / 2)] })}`)
  expect(engineTimings.mediumMatrix).toBeGreaterThanOrEqual(21)
  expect(engineTimings.renderMedianMs).toBeGreaterThan(0)
  expect(appearanceTimings.length).toBe(5)
})
