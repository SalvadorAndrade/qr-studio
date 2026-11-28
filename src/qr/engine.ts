import QRCode from 'qrcode'

export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H'

export interface QRArtifact {
  svg: string
  version: number
  matrixSize: number
  errorCorrection: ErrorCorrection
  quietZoneModules: 4
}

export function createQrArtifact(payload: string, errorCorrection: ErrorCorrection = 'Q'): QRArtifact {
  if (!payload) throw new Error('A QR payload cannot be empty.')
  const qr = QRCode.create(payload, { errorCorrectionLevel: errorCorrection })
  const size = qr.modules.size
  const matrix = qr.modules.data
  const quietZone = 4
  const path = matrix.reduce<string>((current, dark, index) => {
    if (!dark) return current
    const x = index % size
    const y = Math.floor(index / size)
    return `${current}M${x} ${y}h1v1h-1z`
  }, '')
  const total = size + quietZone * 2
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total * 8}" height="${total * 8}" viewBox="-${quietZone} -${quietZone} ${total} ${total}" role="img" aria-label="Generated QR code">`,
    '<rect x="-4" y="-4" width="100%" height="100%" fill="#ffffff"/>',
    `<path d="${path}" fill="#172033" shape-rendering="crispEdges"/>`,
    '</svg>',
  ].join('')

  return {
    svg,
    version: qr.version,
    matrixSize: size,
    errorCorrection,
    quietZoneModules: 4,
  }
}

/** Browser-only rasterization utility, exercised in Playwright; not exposed as a user download in Sprint 001. */
export async function renderPng(svg: string, pixelSize = 1024): Promise<Blob> {
  if (typeof document === 'undefined') throw new Error('PNG rendering requires a browser canvas.')
  if (!Number.isInteger(pixelSize) || pixelSize < 64 || pixelSize > 4096) throw new Error('PNG size must be between 64 and 4096 pixels.')

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const objectUrl = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = pixelSize
    canvas.height = pixelSize
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is unavailable in this browser.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, pixelSize, pixelSize)
    context.drawImage(image, 0, 0, pixelSize, pixelSize)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG rasterization failed.')), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
