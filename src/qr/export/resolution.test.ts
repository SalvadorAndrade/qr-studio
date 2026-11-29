import { describe, expect, it } from 'vitest'
import { assessPngResolution, minimumExportResolution, svgVerificationResolution } from './resolution'

describe('export resolution guard', () => {
  it('calculates the density using the complete quiet zone', () => {
    expect(minimumExportResolution(21)).toBe((21 + 8) * 4)
    expect(assessPngResolution(21, 512).valid).toBe(true)
  })

  it('blocks a low preset for a dense matrix and names the next approved preset', () => {
    const result = assessPngResolution(177, 512)
    expect(result.valid).toBe(false)
    expect(result.requiredResolution).toBe(740)
    expect(result.recommendedResolution).toBe(1024)
    expect(result.message).toContain('minimum is 4.0 pixels per module')
  })

  it('accepts the exact custom minimum without rounding and rejects fractional values', () => {
    expect(assessPngResolution(177, 740).valid).toBe(true)
    expect(assessPngResolution(177, 739).valid).toBe(false)
    expect(assessPngResolution(177, 740.5).valid).toBe(false)
  })

  it('rejects invalid matrix sizes and out-of-range resolutions', () => {
    expect(assessPngResolution(22, 512).valid).toBe(false)
    expect(assessPngResolution(25, 255).valid).toBe(false)
    expect(assessPngResolution(25, 4097).valid).toBe(false)
    expect(assessPngResolution(25, null).valid).toBe(false)
  })

  it('selects a bounded SVG verification scale from matrix density', () => {
    expect(svgVerificationResolution(21)).toBe(1024)
    expect(svgVerificationResolution(177)).toBe(1024)
    expect(() => svgVerificationResolution(22)).toThrow()
  })
})
