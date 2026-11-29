import { normalizeQRDesign, type QRDesign } from './design'

export interface QRDesignQuality {
  valid: boolean
  errors: string[]
  warnings: string[]
  contrastRatio: number
}

interface QRMatrixQualityInput {
  size: number
  functionMask: Uint8Array
}

function linearChannel(value: number): number {
  const channel = value / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function luminance(color: string): number {
  const red = linearChannel(Number.parseInt(color.slice(1, 3), 16))
  const green = linearChannel(Number.parseInt(color.slice(3, 5), 16))
  const blue = linearChannel(Number.parseInt(color.slice(5, 7), 16))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

export function contrastRatio(foreground: string, background: string): number {
  const first = luminance(foreground)
  const second = luminance(background)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

function activeBackground(design: QRDesign): string {
  return design.background.kind === 'transparent' ? '#FFFFFF' : design.background.color
}

function mixHexColor(start: string, end: string, position: number): string {
  const channels = [1, 3, 5].map((offset) => {
    const first = Number.parseInt(start.slice(offset, offset + 2), 16)
    const second = Number.parseInt(end.slice(offset, offset + 2), 16)
    return Math.round(first + (second - first) * position).toString(16).padStart(2, '0')
  })
  return `#${channels.join('')}`
}

function foregroundSamples(design: QRDesign): string[] {
  const foreground = design.foreground
  if (foreground.kind === 'solid') return [foreground.color]
  return Array.from({ length: 17 }, (_, index) => mixHexColor(foreground.start, foreground.end, index / 16))
}

function logoCollidesWithFunctionModules(matrix: QRMatrixQualityInput, design: QRDesign): boolean {
  const logo = design.logo
  if (!logo) return false
  const platePercent = Math.min(18, logo.widthPercent + 4)
  const plateSide = matrix.size * platePercent / 100
  const start = (matrix.size - plateSide) / 2
  const end = start + plateSide

  for (let row = 0; row < matrix.size; row += 1) {
    for (let column = 0; column < matrix.size; column += 1) {
      const index = row * matrix.size + column
      if (matrix.functionMask[index] && column + 0.5 >= start && column + 0.5 < end && row + 0.5 >= start && row + 0.5 < end) {
        return true
      }
    }
  }
  return false
}

export function evaluateQRDesign(matrix: QRMatrixQualityInput, input: QRDesign): QRDesignQuality {
  const normalized = normalizeQRDesign(input)
  if (!normalized.valid) {
    return { valid: false, errors: normalized.errors, warnings: [], contrastRatio: 0 }
  }

  const design = normalized.design
  const errors: string[] = []
  const warnings: string[] = []
  const background = activeBackground(design)
  const ratios = foregroundSamples(design).map((foreground) => contrastRatio(foreground, background))
  const minimumContrast = Math.min(...ratios)

  if (minimumContrast < 4.5) {
    errors.push(`Foreground contrast is ${minimumContrast.toFixed(2)}:1; choose colors that reach 4.5:1 on the preview surface.`)
  }
  if (design.background.kind === 'transparent') {
    warnings.push('Transparent backgrounds are previewed on white; the receiving surface must remain light.')
  }
  if (design.dataModuleStyle === 'dot') {
    warnings.push('Dot modules reduce dark coverage; use this style with short or medium payloads and review the decode checks.')
    if (matrix.size > 97) errors.push('This matrix is too dense for dot modules. Switch to square or rounded modules.')
  }
  if (design.logo) {
    if (design.errorCorrection !== 'H') errors.push('A logo requires High (H) error correction. Confirm the level change before applying it.')
    if (logoCollidesWithFunctionModules(matrix, design)) errors.push('This logo backing would overlap a QR function pattern. Remove the logo or shorten the payload.')
    warnings.push('A logo covers data modules. High correction does not guarantee that every reader can scan this design.')
  }

  return { valid: errors.length === 0, errors, warnings, contrastRatio: minimumContrast }
}
