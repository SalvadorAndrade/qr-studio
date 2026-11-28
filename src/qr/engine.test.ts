import { describe, expect, it } from 'vitest'
import { createQrArtifact } from './engine'

describe('QR engine adapter', () => {
  it('creates a real versioned SVG with four quiet-zone modules', () => {
    const artifact = createQrArtifact('https://example.test/menu')
    expect(artifact.version).toBeGreaterThanOrEqual(1)
    expect(artifact.matrixSize).toBe(artifact.version * 4 + 17)
    expect(artifact.quietZoneModules).toBe(4)
    expect(artifact.svg).toContain('viewBox="-4 -4')
    expect(artifact.svg).toContain('<path d="M')
    expect(artifact.svg).toContain('aria-label="Generated QR code"')
    expect(artifact.svg).not.toContain('https://example.test/menu')
  })

  it.each(['L', 'M', 'Q', 'H'] as const)('accepts error correction level %s', (level) => {
    const artifact = createQrArtifact('QR Studio technical fixture', level)
    expect(artifact.errorCorrection).toBe(level)
    expect(artifact.version).toBeGreaterThanOrEqual(1)
  })

  it('automatically increases the QR version for longer content and rejects over-capacity input', () => {
    const short = createQrArtifact('x', 'L')
    const long = createQrArtifact('a'.repeat(2_900), 'L')
    expect(long.version).toBeGreaterThan(short.version)
    expect(() => createQrArtifact('a'.repeat(3_000), 'L')).toThrow()
  })

  it('encodes a large level-Q payload near capacity and rejects the next over-capacity case', () => {
    const nearCapacity = createQrArtifact('a'.repeat(1_600), 'Q')
    expect(nearCapacity.version).toBe(40)
    expect(() => createQrArtifact('a'.repeat(1_700), 'Q')).toThrow()
  })

  it('requires a non-empty payload', () => {
    expect(() => createQrArtifact('')).toThrow('A QR payload cannot be empty.')
  })
})
