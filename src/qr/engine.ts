import QRCode from 'qrcode'
import { DEFAULT_QR_DESIGN, normalizeQRDesign, type ErrorCorrection, type QRDesign, type QRForeground, type QRFinderStyle } from './design'
import { evaluateQRDesign } from './quality'

export interface QRMatrix {
  readonly data: Uint8Array
  /** True for finder/timing/alignment/separator/format/version/dark modules. */
  readonly functionMask: Uint8Array
  readonly size: number
  readonly version: number
  readonly errorCorrection: ErrorCorrection
  readonly maskPattern: number | undefined
}

export interface QRArtifact {
  svg: string
  version: number
  matrixSize: number
  errorCorrection: ErrorCorrection
  quietZoneModules: 4
}

export class QRDesignRejectedError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super(issues[0] ?? 'This QR design is not valid.')
    this.name = 'QRDesignRejectedError'
    this.issues = issues
  }
}

/** Encodes once through the approved qrcode adapter and copies its public matrix mask. */
export function encodeMatrix(payload: string, errorCorrection: ErrorCorrection = 'Q'): QRMatrix {
  if (!payload) throw new Error('A QR payload cannot be empty.')
  const qr = QRCode.create(payload, { errorCorrectionLevel: errorCorrection })
  const { size, data } = qr.modules
  const functionMask = new Uint8Array(size * size)

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      functionMask[row * size + column] = qr.modules.isReserved(row, column) ? 1 : 0
    }
  }

  return Object.freeze({
    data: data.slice(),
    functionMask,
    size,
    version: qr.version,
    errorCorrection,
    maskPattern: qr.maskPattern,
  })
}

function foregroundColor(foreground: QRForeground): string {
  return foreground.kind === 'solid' ? foreground.color : foreground.start
}

function modulePath(x: number, y: number, style: QRDesign['dataModuleStyle']): string {
  if (style === 'square') return `M${x} ${y}h1v1h-1z`
  if (style === 'dot') {
    const radius = 0.38
    const diameter = radius * 2
    return `M${x + 0.5 - radius} ${y + 0.5}a${radius} ${radius} 0 1 0 ${diameter} 0a${radius} ${radius} 0 1 0 -${diameter} 0`
  }

  const radius = 0.22
  const span = 1 - radius * 2
  return `M${x + radius} ${y}h${span}a${radius} ${radius} 0 0 1 ${radius} ${radius}v${span}a${radius} ${radius} 0 0 1 -${radius} ${radius}h-${span}a${radius} ${radius} 0 0 1 -${radius} -${radius}v-${span}a${radius} ${radius} 0 0 1 ${radius} -${radius}z`
}

function roundedRectPath(x: number, y: number, width: number, height: number, style: QRFinderStyle): string {
  if (style === 'square') return `M${x} ${y}h${width}v${height}h-${width}z`
  const radius = Math.min(width, height) * 0.2
  return `M${x + radius} ${y}h${width - radius * 2}q${radius} 0 ${radius} ${radius}v${height - radius * 2}q0 ${radius} -${radius} ${radius}h-${width - radius * 2}q-${radius} 0 -${radius} -${radius}v-${height - radius * 2}q0 -${radius} ${radius} -${radius}z`
}

function finderFramePath(x: number, y: number, style: QRFinderStyle): string {
  return `${roundedRectPath(x, y, 7, 7, style)} ${roundedRectPath(x + 1, y + 1, 5, 5, style)}`
}

function finderOrigins(size: number): Array<{ x: number; y: number }> {
  return [{ x: 0, y: 0 }, { x: size - 7, y: 0 }, { x: 0, y: size - 7 }]
}

function finderAt(x: number, y: number, origins: Array<{ x: number; y: number }>): { x: number; y: number } | undefined {
  return origins.find((origin) => x >= origin.x && x < origin.x + 7 && y >= origin.y && y < origin.y + 7)
}

function createGradientDefinition(foreground: Extract<QRForeground, { kind: 'linear' }>, size: number): string {
  const radians = foreground.angle * Math.PI / 180
  const dx = Math.cos(radians) * size / 2
  const dy = Math.sin(radians) * size / 2
  const middle = size / 2
  const x1 = (middle - dx).toFixed(3)
  const y1 = (middle - dy).toFixed(3)
  const x2 = (middle + dx).toFixed(3)
  const y2 = (middle + dy).toFixed(3)
  return `<defs><linearGradient id="qr-fg" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${foreground.start}"/><stop offset="100%" stop-color="${foreground.end}"/></linearGradient></defs>`
}

function createLogoMarkup(design: QRDesign, matrixSize: number): string {
  const logo = design.logo
  if (!logo) return ''
  const side = matrixSize * logo.widthPercent / 100
  const ratio = logo.widthPx / logo.heightPx
  const width = ratio >= 1 ? side : side * ratio
  const height = ratio >= 1 ? side / ratio : side
  const plate = matrixSize * Math.min(18, logo.widthPercent + 4) / 100
  const x = (matrixSize - plate) / 2
  const y = (matrixSize - plate) / 2
  const imageX = (matrixSize - width) / 2
  const imageY = (matrixSize - height) / 2
  return `<rect x="${x.toFixed(3)}" y="${y.toFixed(3)}" width="${plate.toFixed(3)}" height="${plate.toFixed(3)}" rx="0.65" fill="#FFFFFF"/><image href="${logo.dataUrl}" x="${imageX.toFixed(3)}" y="${imageY.toFixed(3)}" width="${width.toFixed(3)}" height="${height.toFixed(3)}" preserveAspectRatio="xMidYMid meet"/>`
}

/** Renders the canonical SVG from a matrix and validated appearance without encoding again. */
export function renderSvg(matrix: QRMatrix, input: QRDesign): string {
  const normalized = normalizeQRDesign(input)
  if (!normalized.valid) throw new QRDesignRejectedError(normalized.errors)
  const design = normalized.design
  const quality = evaluateQRDesign(matrix, design)
  if (!quality.valid) throw new QRDesignRejectedError(quality.errors)

  const size = matrix.size
  const quietZone = design.quietZone
  const total = size + quietZone * 2
  const origins = finderOrigins(size)
  let dataPath = ''
  let functionPath = ''

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = y * size + x
      if (!matrix.data[index]) continue
      if (finderAt(x, y, origins)) continue
      if (matrix.functionMask[index]) functionPath += `M${x} ${y}h1v1h-1z`
      else dataPath += modulePath(x, y, design.dataModuleStyle)
    }
  }

  const background = design.background.kind === 'solid'
    ? `<rect x="-${quietZone}" y="-${quietZone}" width="${total}" height="${total}" fill="${design.background.color}"/>`
    : ''
  const gradient = design.foreground.kind === 'linear' ? createGradientDefinition(design.foreground, size) : ''
  const dark = foregroundColor(design.foreground)
  const dataFill = design.foreground.kind === 'linear' ? 'url(#qr-fg)' : dark
  const finders = origins.map(({ x, y }) => [
    `<path d="${finderFramePath(x, y, design.finderFrameStyle)}" fill="${dark}" fill-rule="evenodd"/>`,
    `<path d="${roundedRectPath(x + 2, y + 2, 3, 3, design.finderCenterStyle)}" fill="${dark}"/>`,
  ].join('')).join('')
  const logo = createLogoMarkup(design, size)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total * 8}" height="${total * 8}" viewBox="-${quietZone} -${quietZone} ${total} ${total}" role="img" aria-label="Generated QR code" focusable="false">`,
    gradient,
    background,
    functionPath ? `<path d="${functionPath}" fill="${dark}" shape-rendering="crispEdges"/>` : '',
    finders,
    dataPath ? `<path d="${dataPath}" fill="${dataFill}"/>` : '',
    logo,
    '</svg>',
  ].join('')
}

export function createQrArtifact(payload: string, errorCorrection: ErrorCorrection = 'Q', design?: QRDesign): QRArtifact {
  const level = design?.errorCorrection ?? errorCorrection
  const matrix = encodeMatrix(payload, level)
  const appearance = design ? { ...design, errorCorrection: level } : { ...DEFAULT_QR_DESIGN, errorCorrection: level }
  return {
    svg: renderSvg(matrix, appearance),
    version: matrix.version,
    matrixSize: matrix.size,
    errorCorrection: matrix.errorCorrection,
    quietZoneModules: 4,
  }
}

/** Browser-only technical rasterization. Transparent SVG backgrounds remain transparent. */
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
    context.drawImage(image, 0, 0, pixelSize, pixelSize)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG rasterization failed.')), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
