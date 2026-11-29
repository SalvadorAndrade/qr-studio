import { describe, expect, it } from 'vitest'
import { DEFAULT_QR_DESIGN, normalizeHexColor, normalizeQRDesign, QR_PRESETS } from './design'
import { evaluateQRDesign, contrastRatio } from './quality'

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
    const lowContrast = evaluateQRDesign({ size: 21, functionMask: new Uint8Array(441) }, { ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid', color: '#EEEEEE' } })
    expect(lowContrast.valid).toBe(false)
    const transparent = evaluateQRDesign({ size: 21, functionMask: new Uint8Array(441) }, { ...DEFAULT_QR_DESIGN, background: { kind: 'transparent' } })
    expect(transparent.warnings[0]).toContain('Transparent')
    const denseDots = evaluateQRDesign({ size: 101, functionMask: new Uint8Array(101 ** 2) }, { ...DEFAULT_QR_DESIGN, dataModuleStyle: 'dot' })
    expect(denseDots.valid).toBe(false)
  })

  it('requires H and rejects logos that touch functional modules', () => {
    const functionMask = new Uint8Array(21 ** 2)
    functionMask[10 * 21 + 10] = 1
    const logo = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', widthPx: 40, heightPx: 40, widthPercent: 12 }
    const logoAtQ = evaluateQRDesign({ size: 21, functionMask }, { ...DEFAULT_QR_DESIGN, logo })
    expect(logoAtQ.valid).toBe(false)
    expect(logoAtQ.errors.join(' ')).toContain('High (H)')
    expect(logoAtQ.errors.join(' ')).toContain('function pattern')
  })

  it('defines six named presets whose real rendering remains on the approved palette', () => {
    expect(QR_PRESETS.map((preset) => preset.name)).toEqual(['Classic', 'Indigo', 'Ocean', 'Forest', 'Sunset', 'Monochrome Rounded'])
    for (const preset of QR_PRESETS) {
      const result = normalizeQRDesign(preset.design)
      expect(result.valid, preset.name).toBe(true)
    }
  })
})
