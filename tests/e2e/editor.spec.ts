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
      const pngBlob = await engine.renderPng(artifact.svg, 512)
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
        pngBytes: Array.from(new Uint8Array(await pngBlob.arrayBuffer())),
        quietZoneModules: artifact.quietZoneModules,
        matrixSize: artifact.matrixSize,
        version: artifact.version,
      }
    }, fixture.expected)
    const svgDecoded = jsQR(new Uint8ClampedArray(technicalArtifacts.svgPixels), 512, 512, { inversionAttempts: 'attemptBoth' })
    const artifactPng = PNG.sync.read(Buffer.from(technicalArtifacts.pngBytes))
    const pngDecoded = jsQR(new Uint8ClampedArray(artifactPng.data), artifactPng.width, artifactPng.height, { inversionAttempts: 'attemptBoth' })
    expect(technicalArtifacts.quietZoneModules).toBe(4)
    expect(technicalArtifacts.matrixSize).toBe(technicalArtifacts.version * 4 + 17)
    expect(svgDecoded?.data).toBe(fixture.expected)
    expect(pngDecoded?.data).toBe(fixture.expected)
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

      if (width === 360 || width === 1440) {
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
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.qr-paper')).toBeVisible()
  await page.waitForFunction(() => {
    const image = document.querySelector('.qr-image') as HTMLImageElement | null
    return Boolean(image?.complete && image.naturalWidth > 0)
  })
  await page.screenshot({ path: 'docs/evidence/sprint-002-desktop.png', fullPage: true, animations: 'disabled' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByTestId('qr-image')).toBeVisible()
  await expect(page.locator('.qr-paper')).toBeVisible()
  await page.screenshot({ path: 'docs/evidence/sprint-002-mobile.png', fullPage: true, animations: 'disabled' })
})
