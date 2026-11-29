import jsQR from 'jsqr'
import { assessPngResolution, svgVerificationResolution } from './resolution'
import { payloadMatchesExactly } from './payloadVerification'
import type { ExportWorkerRequest, ExportWorkerResponse } from './types'

const MAX_SVG_BYTES = 8 * 1024 * 1024
const MAX_ARTIFACT_BYTES = 32 * 1024 * 1024
const workerScope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<ExportWorkerRequest>) => void) | null
  postMessage: (message: ExportWorkerResponse) => void
}

workerScope.onmessage = (event) => {
  const request = event.data
  if (request?.type !== 'prepare' || !Number.isInteger(request.requestId)) return
  void prepareExport(request)
}

async function prepareExport(request: ExportWorkerRequest): Promise<void> {
  const totalStartedAt = performance.now()
  let renderMs = 0
  let sourceBitmap: ImageBitmap | null = request.sourceBitmap
  let canvas: OffscreenCanvas | null = null

  try {
    if (!request.payload || request.svgBlob.type !== 'image/svg+xml' || request.svgBlob.size === 0 || request.svgBlob.size > MAX_SVG_BYTES) {
      return fail(request, 'snapshot-invalid', 'The current QR preview is too large or could not be verified. Rebuild it and try again.')
    }

    let artifact = request.svgBlob
    let verificationResolution: number

    if (request.format === 'png') {
      const assessment = assessPngResolution(request.matrixSize, request.resolution)
      if (!assessment.valid || request.resolution === null) {
        return fail(request, 'resolution', assessment.message)
      }

      workerScope.postMessage({ type: 'progress', requestId: request.requestId, phase: 'rendering' })
      const renderStartedAt = performance.now()
      canvas = new OffscreenCanvas(request.resolution, request.resolution)
      const context = canvas.getContext('2d', { alpha: true })
      if (!context) return fail(request, 'canvas-unavailable', 'This browser could not prepare the PNG locally.')
      context.clearRect(0, 0, request.resolution, request.resolution)
      if (!sourceBitmap || sourceBitmap.width !== request.resolution || sourceBitmap.height !== request.resolution) {
        return fail(request, 'svg-dimensions', 'The canonical QR artwork did not render at the selected resolution.')
      }
      context.drawImage(sourceBitmap, 0, 0, request.resolution, request.resolution)
      sourceBitmap.close()
      sourceBitmap = null
      artifact = await canvas.convertToBlob({ type: 'image/png' })
      canvas.width = 0
      canvas.height = 0
      canvas = null
      renderMs = performance.now() - renderStartedAt
      if (artifact.type !== 'image/png' || artifact.size === 0) {
        return fail(request, 'png-render', 'PNG rendering did not produce a valid image. Try another resolution.')
      }
      if (artifact.size > MAX_ARTIFACT_BYTES) {
        return fail(request, 'output-too-large', 'This PNG exceeds the local 32 MiB safety limit. Try a smaller resolution.')
      }
      verificationResolution = request.resolution
    } else if (request.format === 'svg') {
      verificationResolution = svgVerificationResolution(request.matrixSize)
    } else {
      return fail(request, 'format', 'Choose SVG or PNG before validating the export.')
    }

    if (request.format === 'svg') {
      if (artifact.size > MAX_ARTIFACT_BYTES) {
        return fail(request, 'output-too-large', 'This SVG exceeds the local 32 MiB safety limit. Shorten the content or remove the logo.')
      }
    }

    workerScope.postMessage({ type: 'progress', requestId: request.requestId, phase: 'verifying' })
    const verifyStartedAt = performance.now()
    const { decoded, rgbaBufferBytes } = await rasterAndDecode(
      artifact,
      request.format === 'png' ? request.resolution : null,
      verificationResolution,
      sourceBitmap,
    )
    sourceBitmap = null
    const verificationMs = performance.now() - verifyStartedAt
    if (!decoded) {
      return fail(request, 'decode-failed', 'The final file did not decode locally. Adjust the design or choose a larger PNG size.')
    }

    if (!payloadMatchesExactly(decoded, request.payload)) {
      return fail(request, 'payload-mismatch', 'The final file decodes to different content. No file was prepared; rebuild the preview and retry.')
    }

    workerScope.postMessage({
      type: 'success',
      requestId: request.requestId,
      blob: artifact,
      format: request.format,
      resolution: request.resolution,
      verificationResolution,
      rgbaBufferBytes,
      workerMs: performance.now() - totalStartedAt,
      renderMs,
      verificationMs,
    })
  } catch (error) {
    if (error instanceof ExportRasterError) fail(request, error.code, error.message)
    else fail(request, 'verification-error', 'Local rendering or verification failed. No file was prepared; you can retry.')
  } finally {
    sourceBitmap?.close()
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
  }
}

async function rasterAndDecode(
  artifact: Blob,
  expectedPngSize: number | null,
  verificationResolution: number,
  svgBitmap: ImageBitmap | null,
): Promise<{ decoded: ReturnType<typeof jsQR>; rgbaBufferBytes: number }> {
  let bitmap: ImageBitmap | null = null
  let canvas: OffscreenCanvas | null = null
  try {
    bitmap = svgBitmap ?? await createImageBitmap(artifact)
    if (expectedPngSize !== null && (bitmap.width !== expectedPngSize || bitmap.height !== expectedPngSize)) {
      throw new ExportRasterError('dimensions', 'The PNG dimensions do not match the selected resolution. No file was prepared.')
    }
    if (expectedPngSize === null && (bitmap.width !== verificationResolution || bitmap.height !== verificationResolution)) {
      throw new ExportRasterError('svg-scale', 'The SVG was not rasterized at its approved verification scale. No file was prepared.')
    }

    canvas = new OffscreenCanvas(verificationResolution, verificationResolution)
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!context) throw new ExportRasterError('canvas-unavailable', 'This browser could not verify the final file locally.')
    context.fillStyle = '#FFFFFF'
    context.fillRect(0, 0, verificationResolution, verificationResolution)
    context.drawImage(bitmap, 0, 0, verificationResolution, verificationResolution)
    bitmap.close()
    bitmap = null
    const pixels = context.getImageData(0, 0, verificationResolution, verificationResolution)
    const rgbaBufferBytes = pixels.data.byteLength
    const decoded = jsQR(pixels.data, verificationResolution, verificationResolution, { inversionAttempts: 'dontInvert' })
    canvas.width = 0
    canvas.height = 0
    canvas = null
    return { decoded, rgbaBufferBytes }
  } finally {
    bitmap?.close()
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
  }
}

class ExportRasterError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
    this.name = 'ExportRasterError'
  }
}

function fail(request: ExportWorkerRequest, code: string, message: string): void {
  workerScope.postMessage({ type: 'failure', requestId: request.requestId, code, message })
}
