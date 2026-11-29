export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H'
export type HexColor = `#${string}`

export type QRForeground =
  | { kind: 'solid'; color: HexColor }
  | { kind: 'linear'; start: HexColor; end: HexColor; angle: 0 | 45 | 90 | 135 }

export type QRBackground = { kind: 'solid'; color: HexColor } | { kind: 'transparent' }
export type QRModuleStyle = 'square' | 'rounded' | 'dot'
export type QRFinderStyle = 'square' | 'rounded'

export interface QRLogo {
  /** A browser-normalized PNG data URI created from a local raster file. */
  dataUrl: string
  widthPx: number
  heightPx: number
  /** Visible logo width as a percentage of matrix width. Padding adds at most four points. */
  widthPercent: number
}

export interface QRDesign {
  foreground: QRForeground
  background: QRBackground
  dataModuleStyle: QRModuleStyle
  finderFrameStyle: QRFinderStyle
  finderCenterStyle: QRFinderStyle
  errorCorrection: ErrorCorrection
  quietZone: 4
  logo: QRLogo | null
}

export type QRDesignNormalization =
  | { valid: true; design: QRDesign }
  | { valid: false; errors: string[] }

export const DEFAULT_QR_DESIGN: QRDesign = Object.freeze({
  foreground: Object.freeze({ kind: 'solid', color: '#172033' }),
  background: Object.freeze({ kind: 'solid', color: '#FFFFFF' }),
  dataModuleStyle: 'square',
  finderFrameStyle: 'square',
  finderCenterStyle: 'square',
  errorCorrection: 'Q',
  quietZone: 4,
  logo: null,
})

export interface QRPreset {
  id: 'classic' | 'indigo' | 'ocean' | 'forest' | 'sunset' | 'monochrome-rounded'
  name: string
  descriptor: string
  design: QRDesign
}

const preset = (overrides: Partial<QRDesign>): QRDesign => ({ ...DEFAULT_QR_DESIGN, ...overrides, logo: null })

export const QR_PRESETS: readonly QRPreset[] = Object.freeze([
  { id: 'classic', name: 'Classic', descriptor: 'The original, in its best light.', design: preset({}) },
  { id: 'indigo', name: 'Indigo', descriptor: 'A confident violet with soft corners.', design: preset({ foreground: { kind: 'solid', color: '#4338CA' }, dataModuleStyle: 'rounded', finderFrameStyle: 'rounded', finderCenterStyle: 'rounded' }) },
  { id: 'ocean', name: 'Ocean', descriptor: 'Cool depth, clean contrast.', design: preset({ foreground: { kind: 'linear', start: '#075985', end: '#0F766E', angle: 90 }, dataModuleStyle: 'rounded' }) },
  { id: 'forest', name: 'Forest', descriptor: 'A grounded, botanical green.', design: preset({ foreground: { kind: 'solid', color: '#14532D' }, dataModuleStyle: 'dot' }) },
  { id: 'sunset', name: 'Sunset', descriptor: 'Warm coral into deep plum.', design: preset({ foreground: { kind: 'linear', start: '#C2410C', end: '#9D174D', angle: 45 }, dataModuleStyle: 'rounded', finderFrameStyle: 'rounded' }) },
  { id: 'monochrome-rounded', name: 'Monochrome Rounded', descriptor: 'Quietly distinctive, still crisp.', design: preset({ foreground: { kind: 'solid', color: '#111827' }, dataModuleStyle: 'rounded', finderFrameStyle: 'rounded', finderCenterStyle: 'rounded' }) },
])

const HEX_PATTERN = /^#[\da-f]{6}$/iu
const CORRECTION_LEVELS = new Set<ErrorCorrection>(['L', 'M', 'Q', 'H'])
const MODULE_STYLES = new Set<QRModuleStyle>(['square', 'rounded', 'dot'])
const FINDER_STYLES = new Set<QRFinderStyle>(['square', 'rounded'])

export function normalizeHexColor(value: string): HexColor | null {
  return HEX_PATTERN.test(value) ? value.toUpperCase() as HexColor : null
}

export function normalizeQRDesign(input: QRDesign): QRDesignNormalization {
  const errors: string[] = []
  let foreground: QRForeground = input.foreground
  let background: QRBackground = input.background

  if (input.foreground.kind === 'solid') {
    const color = normalizeHexColor(input.foreground.color)
    if (color) foreground = { kind: 'solid', color }
    else errors.push('Foreground color must be a six-digit hex value.')
  } else if (input.foreground.kind === 'linear') {
    const start = normalizeHexColor(input.foreground.start)
    const end = normalizeHexColor(input.foreground.end)
    if (start && end && [0, 45, 90, 135].includes(input.foreground.angle)) foreground = { ...input.foreground, start, end }
    else errors.push('Gradient colors or direction are invalid.')
  } else errors.push('Foreground mode is invalid.')

  if (input.background.kind === 'solid') {
    const color = normalizeHexColor(input.background.color)
    if (color) background = { kind: 'solid', color }
    else errors.push('Background color must be a six-digit hex value.')
  } else if (input.background.kind !== 'transparent') errors.push('Background mode is invalid.')

  if (!MODULE_STYLES.has(input.dataModuleStyle)) errors.push('Data module style is invalid.')
  if (!FINDER_STYLES.has(input.finderFrameStyle) || !FINDER_STYLES.has(input.finderCenterStyle)) errors.push('Finder style is invalid.')
  if (!CORRECTION_LEVELS.has(input.errorCorrection)) errors.push('Error-correction level is invalid.')
  if (input.quietZone !== 4) errors.push('The quiet zone must remain four modules.')

  let logo = input.logo
  if (logo) {
    if (!logo.dataUrl.startsWith('data:image/png;base64,') || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/u.test(logo.dataUrl)) {
      errors.push('Logo must be a normalized PNG data URI.')
    }
    if (!Number.isInteger(logo.widthPx) || !Number.isInteger(logo.heightPx) || logo.widthPx < 1 || logo.heightPx < 1 || logo.widthPx > 256 || logo.heightPx > 256) {
      errors.push('Normalized logo dimensions must be between 1 and 256 pixels.')
    }
    if (!Number.isFinite(logo.widthPercent) || logo.widthPercent < 8 || logo.widthPercent > 14) {
      errors.push('Logo width must stay within the approved visual limit.')
    }
    logo = { ...logo }
  }

  if (errors.length) return { valid: false, errors }

  const normalized: QRDesign = {
    foreground: foreground.kind === 'solid' ? Object.freeze({ ...foreground }) : Object.freeze({ ...foreground }),
    background: background.kind === 'solid' ? Object.freeze({ ...background }) : Object.freeze({ ...background }),
    dataModuleStyle: input.dataModuleStyle,
    finderFrameStyle: input.finderFrameStyle,
    finderCenterStyle: input.finderCenterStyle,
    errorCorrection: input.errorCorrection,
    quietZone: 4,
    logo: logo ? Object.freeze(logo) : null,
  }
  return { valid: true, design: Object.freeze(normalized) }
}

export function presetById(id: QRPreset['id']): QRPreset {
  const found = QR_PRESETS.find((item) => item.id === id)
  if (!found) throw new Error('Unknown QR preset.')
  return found
}
