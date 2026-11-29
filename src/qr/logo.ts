import type { QRLogo } from './design'

export const MAX_LOGO_BYTES = 2 * 1024 * 1024
export const MAX_LOGO_SIDE = 2048
export const MAX_NORMALIZED_LOGO_SIDE = 256

export class LogoFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LogoFileError'
  }
}

export interface RasterHeader {
  width: number
  height: number
  format: 'image/png' | 'image/jpeg' | 'image/webp'
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  return [...text].every((character, index) => bytes[offset + index] === character.charCodeAt(0))
}

function byteAt(bytes: Uint8Array, offset: number): number {
  return bytes[offset] ?? 0
}

function parsePngDimensions(bytes: Uint8Array): [number, number] | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (!signature.every((byte, index) => bytes[index] === byte) || !matchesAscii(bytes, 12, 'IHDR') || bytes.length < 24) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return [view.getUint32(16), view.getUint32(20)]
}

function parseJpegDimensions(bytes: Uint8Array): [number, number] | null {
  if (byteAt(bytes, 0) !== 0xff || byteAt(bytes, 1) !== 0xd8) return null
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
  let offset = 2

  while (offset + 3 < bytes.length) {
    if (byteAt(bytes, offset) !== 0xff) {
      offset += 1
      continue
    }
    while (byteAt(bytes, offset) === 0xff) offset += 1
    const marker = byteAt(bytes, offset)
    offset += 1
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (offset + 1 >= bytes.length) return null
    const length = (byteAt(bytes, offset) << 8) | byteAt(bytes, offset + 1)
    if (length < 2 || offset + length > bytes.length) return null
    if (marker === 0xda) return null
    if (startOfFrame.has(marker)) {
      if (length < 7) return null
      const height = (byteAt(bytes, offset + 3) << 8) | byteAt(bytes, offset + 4)
      const width = (byteAt(bytes, offset + 5) << 8) | byteAt(bytes, offset + 6)
      return [width, height]
    }
    offset += length
  }
  return null
}

function parseWebpDimensions(bytes: Uint8Array): [number, number] | null {
  if (!matchesAscii(bytes, 0, 'RIFF') || !matchesAscii(bytes, 8, 'WEBP') || bytes.length < 25) return null
  if (matchesAscii(bytes, 12, 'VP8X') && bytes.length >= 30) {
    const width = 1 + byteAt(bytes, 24) + (byteAt(bytes, 25) << 8) + (byteAt(bytes, 26) << 16)
    const height = 1 + byteAt(bytes, 27) + (byteAt(bytes, 28) << 8) + (byteAt(bytes, 29) << 16)
    return [width, height]
  }
  if (matchesAscii(bytes, 12, 'VP8 ')) {
    if (bytes.length < 30 || byteAt(bytes, 23) !== 0x9d || byteAt(bytes, 24) !== 0x01 || byteAt(bytes, 25) !== 0x2a) return null
    const width = ((byteAt(bytes, 27) & 0x3f) << 8) | byteAt(bytes, 26)
    const height = ((byteAt(bytes, 29) & 0x3f) << 8) | byteAt(bytes, 28)
    return [width, height]
  }
  if (matchesAscii(bytes, 12, 'VP8L')) {
    if (byteAt(bytes, 20) !== 0x2f || bytes.length < 25) return null
    const width = 1 + (((byteAt(bytes, 22) & 0x3f) << 8) | byteAt(bytes, 21))
    const height = 1 + (((byteAt(bytes, 24) & 0x0f) << 10) | (byteAt(bytes, 23) << 2) | ((byteAt(bytes, 22) & 0xc0) >> 6))
    return [width, height]
  }
  return null
}

export function readRasterHeader(bytes: Uint8Array, mimeType: string): RasterHeader {
  const parsers: Record<string, (() => [number, number] | null) | undefined> = {
    'image/png': () => parsePngDimensions(bytes),
    'image/jpeg': () => parseJpegDimensions(bytes),
    'image/webp': () => parseWebpDimensions(bytes),
  }
  const parse = parsers[mimeType]
  if (!parse) throw new LogoFileError('Choose a PNG, JPEG, or WebP image.')
  const dimensions = parse()
  if (!dimensions) throw new LogoFileError('The file signature or image header is invalid for its MIME type.')
  const [width, height] = dimensions
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new LogoFileError('The image dimensions are invalid.')
  }
  if (width > MAX_LOGO_SIDE || height > MAX_LOGO_SIDE) {
    throw new LogoFileError('Image dimensions must not exceed 2048 by 2048 pixels.')
  }
  return { width, height, format: mimeType as RasterHeader['format'] }
}

export async function normalizeLogoFile(file: File): Promise<QRLogo> {
  if (file.size < 1) throw new LogoFileError('Choose a non-empty image file.')
  if (file.size > MAX_LOGO_BYTES) throw new LogoFileError('Logo files must be 2 MiB or smaller.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const header = readRasterHeader(bytes, file.type)

  if (typeof createImageBitmap !== 'function') throw new LogoFileError('This browser cannot safely normalize local images.')
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
    if (bitmap.width < 1 || bitmap.height < 1 || bitmap.width > MAX_LOGO_SIDE || bitmap.height > MAX_LOGO_SIDE) {
      throw new LogoFileError('Decoded image dimensions must not exceed 2048 by 2048 pixels.')
    }
    const sameDimensions = bitmap.width === header.width && bitmap.height === header.height
    const exifRotatedJpeg = header.format === 'image/jpeg' && bitmap.width === header.height && bitmap.height === header.width
    if (!sameDimensions && !exifRotatedJpeg) {
      throw new LogoFileError('The decoded image dimensions do not match its file header.')
    }

    const scale = Math.min(1, MAX_NORMALIZED_LOGO_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: true })
    if (!context) throw new LogoFileError('Canvas is unavailable for logo normalization.')
    context.clearRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    const dataUrl = canvas.toDataURL('image/png')
    if (!dataUrl.startsWith('data:image/png;base64,')) throw new LogoFileError('The browser could not normalize this image to PNG.')
    return { dataUrl, widthPx: width, heightPx: height, widthPercent: 12 }
  } catch (error) {
    if (error instanceof LogoFileError) throw error
    throw new LogoFileError('This image could not be decoded. Try another PNG, JPEG, or WebP file.')
  } finally {
    bitmap?.close()
  }
}
