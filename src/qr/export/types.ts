import type { ErrorCorrection, QRDesign } from '../design'
import type { QRDesignQuality } from '../quality'

export type ExportFormat = 'svg' | 'png'
export type ExportPhase = 'idle' | 'checking' | 'error' | 'ready' | 'initiated'
export type ExportProgress = 'loading' | 'rendering' | 'verifying'

export interface ExportSnapshot {
  readonly payload: string
  readonly svg: string
  readonly design: Readonly<QRDesign>
  readonly format: ExportFormat
  readonly resolution: number | null
  readonly matrixSize: number
  readonly matrixErrorCorrection: ErrorCorrection
  readonly quality: Readonly<QRDesignQuality>
}

export interface ExportMetrics {
  readonly sourcePreparationMs: number
  readonly workerMs: number
  readonly renderMs: number
  readonly verificationMs: number
  readonly verificationResolution: number
  readonly rgbaBufferBytes: number
  readonly outputBytes: number
}

export interface VerifiedExport {
  readonly blob: Blob
  readonly filename: 'qr-studio.svg' | 'qr-studio.png'
  readonly format: ExportFormat
  readonly resolution: number | null
  readonly mimeType: 'image/svg+xml' | 'image/png'
  readonly metrics: ExportMetrics
}

export type ExportWorkerRequest = {
  type: 'prepare'
  requestId: number
  payload: string
  svgBlob: Blob
  sourceBitmap: ImageBitmap
  format: ExportFormat
  resolution: number | null
  matrixSize: number
}

export type ExportWorkerResponse =
  | { type: 'progress'; requestId: number; phase: 'rendering' | 'verifying' }
  | {
    type: 'success'
    requestId: number
    blob: Blob
    format: ExportFormat
    resolution: number | null
    verificationResolution: number
    rgbaBufferBytes: number
    workerMs: number
    renderMs: number
    verificationMs: number
  }
  | { type: 'failure'; requestId: number; code: string; message: string }

export class ExportServiceError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ExportServiceError'
  }
}

export class ExportCancelledError extends ExportServiceError {
  constructor() {
    super('cancelled', 'Export validation was canceled.')
    this.name = 'ExportCancelledError'
  }
}
