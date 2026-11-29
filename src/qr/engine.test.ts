import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import { createQrArtifact, encodeMatrix, renderSvg } from './engine'
import { DEFAULT_QR_DESIGN } from './design'

describe('QR engine adapter', () => {
  it.each([
    ['L', 'numeric', '1', 7_089], ['L', 'alphanumeric', 'A', 4_296], ['L', 'byte', 'a', 2_953],
    ['M', 'numeric', '1', 5_596], ['M', 'alphanumeric', 'A', 3_391], ['M', 'byte', 'a', 2_331],
    ['Q', 'numeric', '1', 3_993], ['Q', 'alphanumeric', 'A', 2_420], ['Q', 'byte', 'a', 1_663],
    ['H', 'numeric', '1', 3_057], ['H', 'alphanumeric', 'A', 1_852], ['H', 'byte', 'a', 1_273],
  ] as const)('measures the version 40 %s %s capacity using qrcode@1.5.4', (level, _mode, character, capacity) => {
    expect(QRCode.create(character.repeat(capacity), { errorCorrectionLevel: level }).version).toBe(40)
    expect(() => QRCode.create(character.repeat(capacity + 1), { errorCorrectionLevel: level })).toThrow()
  })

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

  it('keeps matrix encoding separate from appearance rendering', () => {
    const matrix = encodeMatrix('separation fixture', 'Q')
    const svg = renderSvg(matrix, { ...DEFAULT_QR_DESIGN, foreground: { kind: 'linear', start: '#1D4ED8', end: '#0F766E', angle: 45 } })
    expect(matrix.data).toHaveLength(matrix.size ** 2)
    expect(matrix.functionMask).toHaveLength(matrix.size ** 2)
    expect(svg).toContain('<linearGradient')
    expect(svg).not.toContain('separation fixture')
  })

  it('rejects an ECC mismatch at the renderer boundary without re-encoding', () => {
    const matrix = encodeMatrix('ECC consistency fixture', 'Q')
    expect(() => renderSvg(matrix, { ...DEFAULT_QR_DESIGN, errorCorrection: 'H' }))
      .toThrow('QR matrix uses Q correction, but the design specifies H.')

    const logo = { dataUrl: 'data:image/png;base64,iVBORw0KGgo=', widthPx: 40, heightPx: 40, widthPercent: 12 }
    expect(() => renderSvg(matrix, { ...DEFAULT_QR_DESIGN, errorCorrection: 'H', logo }))
      .toThrow('QR matrix uses Q correction, but the design specifies H.')

    const highMatrix = encodeMatrix('ECC consistency fixture', 'H')
    expect(renderSvg(highMatrix, { ...DEFAULT_QR_DESIGN, errorCorrection: 'H' })).toContain('<svg')
  })

  it('preserves a clear four-module quiet zone and exposes the four direction values safely', () => {
    const matrix = encodeMatrix('quiet zone fixture')
    const svg = renderSvg(matrix, DEFAULT_QR_DESIGN)
    expect(svg).toContain(`viewBox="-4 -4 ${matrix.size + 8} ${matrix.size + 8}"`)
    expect(svg).not.toContain('href="http')
    expect(svg).toContain('shape-rendering="crispEdges"')
  })

  it('renders transparent backgrounds without adding an opaque white base', () => {
    const matrix = encodeMatrix('transparent fixture')
    const svg = renderSvg(matrix, { ...DEFAULT_QR_DESIGN, background: { kind: 'transparent' } })
    expect(svg).not.toContain('<rect x="-4"')
  })
})
