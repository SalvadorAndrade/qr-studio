export const EXPORT_RESOLUTIONS = [512, 1024, 2048, 4096] as const
export const MIN_CUSTOM_EXPORT_RESOLUTION = 256
export const MAX_EXPORT_RESOLUTION = 4096
export const MIN_PIXELS_PER_MODULE = 4
export const QR_QUIET_ZONE_MODULES = 4

export interface ResolutionAssessment {
  valid: boolean
  pixelsPerModule: number
  requiredResolution: number
  recommendedResolution: number | null
  message: string
}

export function isValidMatrixSize(matrixSize: number): boolean {
  return Number.isInteger(matrixSize)
    && matrixSize >= 21
    && matrixSize <= 177
    && (matrixSize - 17) % 4 === 0
}

export function minimumExportResolution(matrixSize: number): number {
  if (!isValidMatrixSize(matrixSize)) return Number.POSITIVE_INFINITY
  return (matrixSize + QR_QUIET_ZONE_MODULES * 2) * MIN_PIXELS_PER_MODULE
}

export function assessPngResolution(matrixSize: number, resolution: number | null): ResolutionAssessment {
  const requiredResolution = minimumExportResolution(matrixSize)
  if (!Number.isFinite(requiredResolution)) {
    return {
      valid: false,
      pixelsPerModule: 0,
      requiredResolution,
      recommendedResolution: null,
      message: 'The QR matrix size could not be verified. Rebuild the current preview before export.',
    }
  }
  if (!Number.isInteger(resolution) || resolution === null || resolution < MIN_CUSTOM_EXPORT_RESOLUTION || resolution > MAX_EXPORT_RESOLUTION) {
    return {
      valid: false,
      pixelsPerModule: 0,
      requiredResolution,
      recommendedResolution: null,
      message: `Enter a whole resolution from ${MIN_CUSTOM_EXPORT_RESOLUTION} to ${MAX_EXPORT_RESOLUTION} pixels.`,
    }
  }

  const pixelsPerModule = resolution / (matrixSize + QR_QUIET_ZONE_MODULES * 2)
  if (pixelsPerModule < MIN_PIXELS_PER_MODULE) {
    const recommendedResolution = EXPORT_RESOLUTIONS.find((size) => size >= requiredResolution) ?? null
    return {
      valid: false,
      pixelsPerModule,
      requiredResolution,
      recommendedResolution,
      message: `This size gives ${pixelsPerModule.toFixed(1)} pixels per module; the minimum is ${MIN_PIXELS_PER_MODULE.toFixed(1)} pixels per module. Use at least ${requiredResolution} pixels${recommendedResolution ? `, or the ${recommendedResolution} px preset` : ''}.`,
    }
  }

  return {
    valid: true,
    pixelsPerModule,
    requiredResolution,
    recommendedResolution: null,
    message: `${pixelsPerModule.toFixed(1)} pixels per module, including the quiet zone.`,
  }
}

/** Choose a bounded SVG verification raster with at least four pixels per module. */
export function svgVerificationResolution(matrixSize: number): number {
  const required = minimumExportResolution(matrixSize)
  if (!Number.isFinite(required) || required > 2048) {
    throw new Error('This QR is too dense for the approved SVG verification scale.')
  }
  return required <= 1024 ? 1024 : 2048
}
