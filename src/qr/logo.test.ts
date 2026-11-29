import { describe, expect, it } from 'vitest'
import { LogoFileError, readRasterHeader, MAX_LOGO_SIDE, MAX_LOGO_BYTES } from './logo'

function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10], 0)
  bytes.set([0, 0, 0, 13, 73, 72, 68, 82], 8)
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, height)
  return bytes
}

function jpegHeader(width: number, height: number): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0])
}

function webpHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(30)
  bytes.set([82, 73, 70, 70], 0)
  bytes.set([87, 69, 66, 80, 86, 80, 56, 88], 8)
  bytes[24] = (width - 1) & 255
  bytes[25] = ((width - 1) >> 8) & 255
  bytes[26] = ((width - 1) >> 16) & 255
  bytes[27] = (height - 1) & 255
  bytes[28] = ((height - 1) >> 8) & 255
  bytes[29] = ((height - 1) >> 16) & 255
  return bytes
}

describe('local raster logo validation', () => {
  it.each([
    ['image/png', pngHeader(128, 96), 128, 96],
    ['image/jpeg', jpegHeader(128, 96), 128, 96],
    ['image/webp', webpHeader(128, 96), 128, 96],
  ] as const)('reads the dimensions of a correctly signed %s', (mime, bytes, width, height) => {
    expect(readRasterHeader(bytes, mime)).toMatchObject({ width, height, format: mime })
  })

  it('rejects MIME/signature mismatches and malformed headers', () => {
    expect(() => readRasterHeader(pngHeader(20, 20), 'image/jpeg')).toThrow(LogoFileError)
    expect(() => readRasterHeader(new Uint8Array(32), 'image/png')).toThrow(/signature or image header/u)
    expect(() => readRasterHeader(pngHeader(1, 1), 'image/svg+xml')).toThrow(/PNG, JPEG, or WebP/u)
  })

  it('rejects decoded image dimensions above the approved limit before rasterizing', () => {
    expect(MAX_LOGO_SIDE).toBe(2048)
    expect(() => readRasterHeader(pngHeader(MAX_LOGO_SIDE + 1, 100), 'image/png')).toThrow(/2048/u)
    expect(MAX_LOGO_BYTES).toBe(2 * 1024 * 1024)
  })
})
