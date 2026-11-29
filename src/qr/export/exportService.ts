import { assessPngResolution, isValidMatrixSize, svgVerificationResolution } from './resolution'
import type { ExportProgress, ExportSnapshot, ExportWorkerRequest, ExportWorkerResponse, VerifiedExport } from './types'
import { ExportCancelledError, ExportServiceError } from './types'

const WORKER_TIMEOUT_MS = 60_000
const MAX_ARTIFACT_BYTES = 32 * 1024 * 1024
const MAX_SVG_CHARS = 8 * 1024 * 1024

interface WorkerLike {
  postMessage(message: ExportWorkerRequest, transfer?: Transferable[]): void
  terminate(): void
  onmessage: ((event: MessageEvent<ExportWorkerResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  onmessageerror: ((event: MessageEvent) => void) | null
}

export interface ExportOperation {
  readonly promise: Promise<VerifiedExport>
  cancel(): void
}

type ProgressListener = (phase: ExportProgress) => void
type SourceBitmapFactory = (artifact: Blob, rasterizationResolution: number) => Promise<ImageBitmap>

interface ActiveOperation {
  readonly id: number
  readonly snapshot: ExportSnapshot
  worker: WorkerLike | null
  readonly operation: ExportOperation
  readonly fail: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

function createBrowserWorker(): WorkerLike {
  if (typeof Worker === 'undefined') {
    throw new ExportServiceError('worker-unavailable', 'Local file validation is not available in this browser. Try a current browser.')
  }
  return new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module', name: 'qr-studio-export-validator' }) as unknown as WorkerLike
}

function resizeSvgIntrinsicDimensions(svg: string, resolution: number): string {
  const rootEnd = svg.indexOf('>')
  if (rootEnd < 0) throw new ExportServiceError('invalid-svg', 'The current SVG could not be prepared for local rendering.')
  const root = svg.slice(0, rootEnd + 1)
  if (!/^<svg\s/u.test(root) || !/\bwidth="\d+"/u.test(root) || !/\bheight="\d+"/u.test(root)) {
    throw new ExportServiceError('invalid-svg', 'The current SVG dimensions could not be verified.')
  }
  const resizedRoot = root
    .replace(/\bwidth="\d+"/u, `width="${resolution}"`)
    .replace(/\bheight="\d+"/u, `height="${resolution}"`)
  return `${resizedRoot}${svg.slice(rootEnd + 1)}`
}

async function createSourceBitmap(artifact: Blob, rasterizationResolution: number): Promise<ImageBitmap> {
  const canonicalMarkup = await artifact.text()
  const source = new Blob([resizeSvgIntrinsicDimensions(canonicalMarkup, rasterizationResolution)], { type: 'image/svg+xml' })
  // Chromium rejects createImageBitmap(SVG Blob); decode the local Blob as an image, then transfer its bitmap to the Worker.
  const objectUrl = URL.createObjectURL(source)
  const image = new Image()
  try {
    image.src = objectUrl
    await image.decode()
    return await createImageBitmap(image)
  } catch {
    throw new ExportServiceError('svg-render', 'The canonical QR artwork could not be rendered locally. No file was prepared.')
  } finally {
    image.removeAttribute('src')
    URL.revokeObjectURL(objectUrl)
  }
}

function validateSnapshot(snapshot: ExportSnapshot): void {
  if (!snapshot.payload || !snapshot.svg.startsWith('<svg ') || snapshot.svg.length > MAX_SVG_CHARS || !isValidMatrixSize(snapshot.matrixSize)) {
    throw new ExportServiceError('invalid-snapshot', 'The current QR preview is unavailable or too large to export. Rebuild it and try again.')
  }
  if (!snapshot.quality.valid) {
    throw new ExportServiceError('invalid-design', snapshot.quality.errors[0] ?? 'Adjust the design before exporting.')
  }
  if (snapshot.matrixErrorCorrection !== snapshot.design.errorCorrection) {
    throw new ExportServiceError('ecc-mismatch', 'The preview and design use different correction levels. Rebuild the preview before exporting.')
  }
  if (snapshot.design.quietZone !== 4) {
    throw new ExportServiceError('quiet-zone', 'The current quiet zone does not meet the approved export requirement.')
  }
  if (snapshot.format === 'png') {
    const assessment = assessPngResolution(snapshot.matrixSize, snapshot.resolution)
    if (!assessment.valid) throw new ExportServiceError('resolution', assessment.message)
  } else if (snapshot.format !== 'svg') {
    throw new ExportServiceError('format', 'Choose SVG or PNG before validating the export.')
  } else {
    try {
      svgVerificationResolution(snapshot.matrixSize)
    } catch {
      throw new ExportServiceError('svg-density', 'This QR is too dense for the approved SVG verification scale.')
    }
  }
}

function rejectedOperation(error: Error): ExportOperation {
  return { promise: Promise.reject(error), cancel() {} }
}

/** Single-flight local export preparation; every result is verified before it can be downloaded. */
export class ExportService {
  private active: ActiveOperation | null = null
  private requestSequence = 0
  private graphicPreparation: Promise<ImageBitmap> | null = null

  constructor(
    private readonly workerFactory: () => WorkerLike = createBrowserWorker,
    private readonly timeoutMs = WORKER_TIMEOUT_MS,
    private readonly sourceBitmapFactory: SourceBitmapFactory = createSourceBitmap,
  ) {}

  prepare(snapshot: ExportSnapshot, onProgress?: ProgressListener): ExportOperation {
    if (this.active?.snapshot === snapshot) return this.active.operation
    this.cancel()

    try {
      validateSnapshot(snapshot)
    } catch (error) {
      return rejectedOperation(error instanceof Error ? error : new ExportServiceError('invalid-snapshot', 'This export could not be prepared.'))
    }

    const requestId = ++this.requestSequence
    let resolvePromise!: (value: VerifiedExport) => void
    let rejectPromise!: (error: Error) => void
    const promise = new Promise<VerifiedExport>((resolve, reject) => {
      resolvePromise = resolve
      rejectPromise = reject
    })
    const operation: ExportOperation = {
      promise,
      cancel: () => this.cancel(requestId),
    }

    const finish = (value: VerifiedExport) => {
      const active = this.active
      if (!active || active.id !== requestId) return
      clearTimeout(active.timer)
      active.worker?.terminate()
      this.active = null
      resolvePromise(value)
    }
    const fail = (error: Error) => {
      const active = this.active
      if (!active || active.id !== requestId) return
      clearTimeout(active.timer)
      active.worker?.terminate()
      this.active = null
      rejectPromise(error)
    }

    const timer = setTimeout(() => {
      fail(new ExportServiceError('timeout', 'Local file verification took too long. No download was prepared; try a smaller PNG size.'))
    }, this.timeoutMs)
    this.active = { id: requestId, snapshot, worker: null, operation, fail, timer }
    let sourcePreparationMs = 0

    const handleMessage = (event: MessageEvent<ExportWorkerResponse>) => {
      const message = event.data
      if (!message || message.requestId !== requestId || this.active?.id !== requestId) return
      if (message.type === 'progress') {
        try {
          onProgress?.(message.phase)
        } catch {
          fail(new ExportServiceError('progress-callback', 'Export progress could not be updated. No file was prepared.'))
        }
        return
      }
      if (message.type === 'failure') {
        fail(new ExportServiceError(message.code, message.message))
        return
      }

      const expectedMime = snapshot.format === 'svg' ? 'image/svg+xml' : 'image/png'
      const expectedFilename = snapshot.format === 'svg' ? 'qr-studio.svg' : 'qr-studio.png'
      const validMetrics = [sourcePreparationMs, message.workerMs, message.renderMs, message.verificationMs, message.rgbaBufferBytes].every(Number.isFinite)
      const matchingResolution = message.format === snapshot.format && message.resolution === snapshot.resolution
      const validVerificationResolution = snapshot.format === 'png'
        ? message.verificationResolution === snapshot.resolution
        : Number.isInteger(message.verificationResolution) && message.verificationResolution >= 1024 && message.verificationResolution <= 2048
      if (!(message.blob instanceof Blob)
        || message.blob.type !== expectedMime
        || message.blob.size === 0
        || message.blob.size > MAX_ARTIFACT_BYTES
        || !matchingResolution
        || !validMetrics
        || !validVerificationResolution) {
        fail(new ExportServiceError('artifact-invalid', 'The prepared file failed its integrity checks. No download was started.'))
        return
      }

      finish({
        blob: message.blob,
        filename: expectedFilename,
        format: snapshot.format,
        resolution: snapshot.resolution,
        mimeType: expectedMime,
        metrics: {
          sourcePreparationMs,
          workerMs: message.workerMs,
          renderMs: message.renderMs,
          verificationMs: message.verificationMs,
          verificationResolution: message.verificationResolution,
          rgbaBufferBytes: message.rgbaBufferBytes,
          outputBytes: message.blob.size,
        },
      })
    }

    const request = {
      type: 'prepare' as const,
      requestId,
      payload: snapshot.payload,
      svgBlob: new Blob([snapshot.svg], { type: 'image/svg+xml' }),
      format: snapshot.format,
      resolution: snapshot.resolution,
      matrixSize: snapshot.matrixSize,
    }
    try {
      onProgress?.('loading')
    } catch {
      fail(new ExportServiceError('progress-callback', 'Export progress could not be updated. No file was prepared.'))
      return operation
    }
    const rasterizationResolution = snapshot.format === 'svg'
      ? svgVerificationResolution(snapshot.matrixSize)
      : snapshot.resolution
    if (rasterizationResolution === null) {
      fail(new ExportServiceError('resolution', 'Choose a valid PNG resolution before validating the export.'))
      return operation
    }

    const sourceStartedAt = performance.now()
    void this.prepareSourceBitmap(requestId, request.svgBlob, rasterizationResolution).then((sourceBitmap) => {
      sourcePreparationMs = performance.now() - sourceStartedAt
      if (this.active?.id !== requestId) {
        sourceBitmap.close()
        return
      }

      let worker: WorkerLike
      try {
        worker = this.workerFactory()
      } catch {
        sourceBitmap.close()
        fail(new ExportServiceError('worker-unavailable', 'The local verification worker could not start. Reload the page and try again.'))
        return
      }

      const active = this.active
      if (!active || active.id !== requestId) {
        sourceBitmap.close()
        worker.terminate()
        return
      }
      active.worker = worker
      worker.onmessage = handleMessage
      worker.onerror = () => fail(new ExportServiceError('worker-failed', 'The local verification worker stopped unexpectedly. No file was prepared.'))
      worker.onmessageerror = () => fail(new ExportServiceError('worker-message', 'The local verification result could not be read. No file was prepared.'))
      try {
        worker.postMessage({ ...request, sourceBitmap }, [sourceBitmap])
      } catch {
        sourceBitmap.close()
        fail(new ExportServiceError('worker-message', 'The export could not be sent to the local validator. No file was prepared.'))
      }
    }).catch((error: unknown) => {
      if (this.active?.id !== requestId) return
      fail(error instanceof ExportServiceError
        ? error
        : new ExportServiceError('svg-render', 'The canonical QR artwork could not be rendered locally. No file was prepared.'))
    })

    return operation
  }

  private async prepareSourceBitmap(requestId: number, artifact: Blob, rasterizationResolution: number): Promise<ImageBitmap> {
    const previousPreparation = this.graphicPreparation
    if (previousPreparation) {
      try {
        await previousPreparation
      } catch {
        // A failed or canceled preparation releases the single-flight slot before the latest request proceeds.
      }
    }
    if (this.active?.id !== requestId) throw new ExportCancelledError()

    const preparation = Promise.resolve().then(() => this.sourceBitmapFactory(artifact, rasterizationResolution))
    this.graphicPreparation = preparation
    try {
      const sourceBitmap = await preparation
      if (this.active?.id !== requestId) {
        sourceBitmap.close()
        throw new ExportCancelledError()
      }
      return sourceBitmap
    } finally {
      if (this.graphicPreparation === preparation) this.graphicPreparation = null
    }
  }

  cancel(requestId?: number): void {
    const active = this.active
    if (!active || (requestId !== undefined && active.id !== requestId)) return
    active.fail(new ExportCancelledError())
  }

  invalidate(): void {
    this.cancel()
  }
}
