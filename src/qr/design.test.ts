import { describe, expect, it } from 'vitest'
import { DEFAULT_QR_DESIGN, normalizeHexColor, normalizeQRDesign, QR_PRESETS } from './design'
import { evaluateQRDesign, contrastRatio } from './quality'
import { getQRLogoGeometry, logoPlateOverlapsModule } from './logoGeometry'

function matrix(size: number, functionMask = new Uint8Array(size ** 2), errorCorrection: 'L' | 'M' | 'Q' | 'H' = 'Q') {
  return { size, functionMask, errorCorrection }
}

describe('QR design normalization and scan guardrails', () => {
  it('normalizes hex colors and freezes the normalized design', () => {
    expect(normalizeHexColor('#aBcDeF')).toBe('#ABCDEF')
    expect(normalizeHexColor('#abcd')).toBeNull()
    const result = normalizeQRDesign({ ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: '#172033' } })
    expect(result.valid).toBe(true)
    if (result.valid) {
      expect(Object.isFrozen(result.design)).toBe(true)
      expect(Object.isFrozen(result.design.foreground)).toBe(true)
    }
  })

  it('rejects non-approved values and custom quiet-zone changes', () => {
    const badColor = normalizeQRDesign({ ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: 'url(#inject)' as `#${string}` } })
    expect(badColor.valid).toBe(false)
    const badQuietZone = normalizeQRDesign({ ...DEFAULT_QR_DESIGN, quietZone: 3 as 4 })
    expect(badQuietZone.valid).toBe(false)
  })

  it('requires strong contrast, warns for transparency, and restricts dense dot geometry', () => {
    expect(contrastRatio('#172033', '#FFFFFF')).toBeGreaterThan(4.5)
    const lowContrast = evaluateQRDesign(matrix(21), { ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: '#EEEEEE' } })
    expect(lowContrast.valid).toBe(false)
    const transparent = evaluateQRDesign(matrix(21), { ...DEFAULT_QR_DESIGN, background: { kind: 'transparent' } })
    expect(transparent.warnings[0]).toContain('Transparent')
    const denseDots = evaluateQRDesign(matrix(101), { ...DEFAULT_QR_DESIGN, dataModuleStyle: 'dot' })
    expect(denseDots.valid).toBe(false)
  })

  it('requires dark-on-light polarity for solid, gradient, and transparent designs', () => {
    const whiteOnBlack = evaluateQRDesign(matrix(21), {
      ...DEFAULT_QR_DESIGN,
      foreground: { kind: 'solid', color: '#FFFFFF' },
      background: { kind: 'solid', color: '#111111' },
    })
    expect(whiteOnBlack.contrastRatio).toBeGreaterThan(4.5)
    expect(whiteOnBlack.errors).toContain('QR modules must be darker than the effective background.')

    const invertedGradient = evaluateQRDesign(matrix(21), {
      ...DEFAULT_QR_DESIGN,
      foreground: { kind: 'linear', start: '#172033', end: '#FFFFFF', angle: 45 },
    })
    expect(invertedGradient.valid).toBe(false)
    expect(invertedGradient.errors).toContain('QR modules must be darker than the effective background.')

    const transparentLight = evaluateQRDesign(matrix(21), {
      ...DEFAULT_QR_DESIGN,
      foreground: { kind: 'solid', color: '#FFFFFF' },
      background: { kind: 'transparent' },
    })
    expect(transparentLight.valid).toBe(false)

    const nearThreshold = evaluateQRDesign(matrix(21), { ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: '#767676' } })
    expect(nearThreshold.valid).toBe(true)
    const belowThreshold = evaluateQRDesign(matrix(21), { ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: '#777777' } })
    expect(belowThreshold.valid).toBe(false)
  })

  it('requires H and rejects logos that touch functional modules', () => {
    const functionMask = new Uint8Array(21 ** 2)
    functionMask[10 * 21 + 10] = 1
    const logo = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', widthPx: 40, heightPx: 40, widthPercent: 12 }
    const logoAtQ = evaluateQRDesign(matrix(21, functionMask), { ...DEFAULT_QR_DESIGN, logo })
    expect(logoAtQ.valid).toBe(false)
    expect(logoAtQ.errors.join(' ')).toContain('High (H)')
    expect(logoAtQ.errors.join(' ')).toContain('function pattern')
  })

  it('rejects every positive logo backing intersection, but permits exact edge contact', () => {
    const logo = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', widthPx: 40, heightPx: 40, widthPercent: 12 }
    const partialMask = new Uint8Array(21 ** 2)
    partialMask[9 * 21 + 8] = 1
    const partial = evaluateQRDesign(matrix(21, partialMask, 'H'), { ...DEFAULT_QR_DESIGN, errorCorrection: 'H', logo })
    expect(partial.valid).toBe(false)
    expect(partial.errors.join(' ')).toContain('function pattern')

    const clearMask = new Uint8Array(21 ** 2)
    clearMask[9 * 21 + 7] = 1
    const clear = evaluateQRDesign(matrix(21, clearMask, 'H'), { ...DEFAULT_QR_DESIGN, errorCorrection: 'H', logo })
    expect(clear.valid).toBe(true)

    const edgeLogo = { ...logo, widthPercent: 100 * 13 / 101 - 4 }
    const edgeGeometry = getQRLogoGeometry(101, edgeLogo)
    expect(edgeGeometry.plateX).toBe(44)
    expect(edgeGeometry.plateSize).toBe(13)
    expect(logoPlateOverlapsModule(edgeGeometry, 43, 50)).toBe(false)
    expect(logoPlateOverlapsModule(edgeGeometry, 44, 50)).toBe(true)

    const edgeMask = new Uint8Array(101 ** 2)
    edgeMask[50 * 101 + 43] = 1
    const edgeOnly = evaluateQRDesign(matrix(101, edgeMask, 'H'), { ...DEFAULT_QR_DESIGN, errorCorrection: 'H', logo: edgeLogo })
    expect(edgeOnly.valid).toBe(true)
  })

  it('rejects an ECC mismatch before logo guard decisions can diverge', () => {
    const mismatch = evaluateQRDesign(matrix(21, undefined, 'Q'), { ...DEFAULT_QR_DESIGN, errorCorrection: 'H' })
    expect(mismatch.valid).toBe(false)
    expect(mismatch.errors[0]).toContain('matrix uses Q correction')

    const logo = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', widthPx: 40, heightPx: 40, widthPercent: 12 }
    const mismatchWithLogo = evaluateQRDesign(matrix(21, undefined, 'Q'), { ...DEFAULT_QR_DESIGN, errorCorrection: 'H', logo })
    expect(mismatchWithLogo.valid).toBe(false)
    expect(mismatchWithLogo.errors).toContain('QR matrix uses Q correction, but the design specifies H. Recreate the matrix explicitly.')
  })

  it('defines six named presets whose real rendering remains on the approved palette', () => {
    expect(QR_PRESETS.map((preset) => preset.name)).toEqual(['Classic', 'Indigo', 'Ocean', 'Forest', 'Sunset', 'Monochrome Rounded'])
    for (const preset of QR_PRESETS) {
      const result = normalizeQRDesign(preset.design)
      expect(result.valid, preset.name).toBe(true)
      const quality = evaluateQRDesign(matrix(21, undefined, preset.design.errorCorrection), preset.design)
      expect(quality.valid, preset.name).toBe(true)
    }
  })
})
