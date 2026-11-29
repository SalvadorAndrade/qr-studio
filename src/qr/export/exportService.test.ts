import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_QR_DESIGN } from '../design'
import { encodeMatrix, renderSvg } from '../engine'
import { evaluateQRDesign } from '../quality'
import { ExportService } from './exportService'
import type { ExportSnapshot, ExportWorkerRequest, ExportWorkerResponse } from './types'

class ControlledWorker {
  request: ExportWorkerRequest | null = null
  transferList: Transferable[] | undefined
  terminated = false
  onmessage: ((event: MessageEvent<ExportWorkerResponse>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  onmessageerror: ((event: MessageEvent) => void) | null = null

  postMessage(message: ExportWorkerRequest, transfer?: Transferable[]) {
    this.request = message
    this.transferList = transfer
  }

  terminate() {
    this.terminated = true
  }

  emit(response: ExportWorkerResponse) {
    this.onmessage?.({ data: response } as MessageEvent<ExportWorkerResponse>)
  }
}

function testBitmap(width = 360, height = 360) {
  const close = vi.fn()
  const bitmap = { width, height, close } as unknown as ImageBitmap
  return { bitmap, close }
}

function testBitmapFactory(): Promise<ImageBitmap> {
  return Promise.resolve(testBitmap().bitmap)
}

function makeSnapshot(overrides: Partial<ExportSnapshot> = {}): ExportSnapshot {
  const payload = 'https://qr.example.test/export?demo=1'
  const matrix = encodeMatrix(payload, 'Q')
  const design = DEFAULT_QR_DESIGN
  const quality = evaluateQRDesign(matrix, design)
  return {
    payload,
    svg: renderSvg(matrix, design),
    design,
    format: 'svg',
    resolution: null,
    matrixSize: matrix.size,
    matrixErrorCorrection: matrix.errorCorrection,
    quality,
    ...overrides,
  }
}

function successResponse(worker: ControlledWorker, overrides: Partial<Extract<ExportWorkerResponse, { type: 'success' }>> = {}): Extract<ExportWorkerResponse, { type: 'success' }> {
  if (!worker.request) throw new Error('The worker has not received an export request.')
  const request = worker.request
  return {
    type: 'success',
    requestId: request.requestId,
    blob: new Blob(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], { type: request.format === 'svg' ? 'image/svg+xml' : 'image/png' }),
    format: request.format,
    resolution: request.resolution,
    verificationResolution: 1024,
    rgbaBufferBytes: 1024 * 1024 * 4,
    workerMs: 42,
    renderMs: 10,
    verificationMs: 32,
    ...overrides,
  }
}

afterEach(() => vi.useRealTimers())

describe('local export service', () => {
  it('uses one Worker for a single-flight request and returns a neutral verified file', async () => {
    const worker = new ControlledWorker()
    const service = new ExportService(() => worker, 60_000, testBitmapFactory)
    const snapshot = makeSnapshot()
    const first = service.prepare(snapshot)
    const second = service.prepare(snapshot)

    expect(second).toBe(first)
    await vi.waitFor(() => expect(worker.request).not.toBeNull())
    expect(worker.request?.payload).toBe(snapshot.payload)
    expect(worker.request?.sourceBitmap.width).toBe(360)
    expect(worker.transferList).toEqual([worker.request?.sourceBitmap])
    worker.emit(successResponse(worker))

    const result = await first.promise
    expect(result.filename).toBe('qr-studio.svg')
    expect(result.mimeType).toBe('image/svg+xml')
    expect(result.format).toBe('svg')
    expect(result.metrics.workerMs).toBe(42)
    expect(worker.terminated).toBe(true)
  })

  it('cancels and terminates an in-flight operation', async () => {
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 60_000, testBitmapFactory).prepare(makeSnapshot())
    const rejected = expect(operation.promise).rejects.toThrow('was canceled')

    operation.cancel()

    await rejected
    expect(worker.terminated).toBe(true)
  })

  it('closes a locally rendered bitmap when cancellation wins the preparation race', async () => {
    let resolveBitmap!: (bitmap: ImageBitmap) => void
    const factory = () => new Promise<ImageBitmap>((resolve) => { resolveBitmap = resolve })
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 60_000, factory).prepare(makeSnapshot())
    const rejected = expect(operation.promise).rejects.toThrow('was canceled')
    operation.cancel()
    const { bitmap, close } = testBitmap()
    resolveBitmap(bitmap)

    await rejected
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(worker.request).toBeNull()
    expect(worker.terminated).toBe(true)
  })

  it('invalidates a previous snapshot before preparing a newer one', async () => {
    const workers: ControlledWorker[] = []
    const service = new ExportService(() => {
      const worker = new ControlledWorker()
      workers.push(worker)
      return worker
    }, 60_000, testBitmapFactory)
    const oldOperation = service.prepare(makeSnapshot())
    const oldRejected = expect(oldOperation.promise).rejects.toThrow('was canceled')
    const currentSnapshot = makeSnapshot({ payload: 'https://qr.example.test/current' })
    const currentOperation = service.prepare(currentSnapshot)

    await oldRejected
    expect(workers).toHaveLength(2)
    expect(workers[0]?.terminated).toBe(true)
    await vi.waitFor(() => expect(workers[1]?.request).not.toBeNull())
    workers[1]?.emit(successResponse(workers[1]))
    await expect(currentOperation.promise).resolves.toMatchObject({ filename: 'qr-studio.svg' })
  })

  it('fails closed for invalid designs without starting a Worker', async () => {
    const matrix = encodeMatrix('https://qr.example.test')
    const invalidDesign = { ...DEFAULT_QR_DESIGN, foreground: { kind: 'solid' as const, color: '#FFFFFF' as const } }
    const snapshot = makeSnapshot({
      design: invalidDesign,
      svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      quality: evaluateQRDesign(matrix, invalidDesign),
    })
    const factory = vi.fn(() => new ControlledWorker())
    const operation = new ExportService(factory).prepare(snapshot)

    await expect(operation.promise).rejects.toThrow('darker than the effective background')
    expect(factory).not.toHaveBeenCalled()
  })

  it('rejects mismatched correction levels before starting a Worker', async () => {
    const snapshot = makeSnapshot({ matrixErrorCorrection: 'H' })
    const factory = vi.fn(() => new ControlledWorker())
    const operation = new ExportService(factory).prepare(snapshot)

    await expect(operation.promise).rejects.toThrow('different correction levels')
    expect(factory).not.toHaveBeenCalled()
  })

  it('does not accept a file with the wrong MIME type or dimensions', async () => {
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 60_000, testBitmapFactory).prepare(makeSnapshot())
    await vi.waitFor(() => expect(worker.request).not.toBeNull())
    const rejected = expect(operation.promise).rejects.toThrow('integrity checks')
    worker.emit(successResponse(worker, { blob: new Blob(['not an svg'], { type: 'image/png' }) }))
    await rejected
    expect(worker.terminated).toBe(true)
  })

  it('blocks a response that belongs to another operation', async () => {
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 60_000, testBitmapFactory).prepare(makeSnapshot())
    await vi.waitFor(() => expect(worker.request).not.toBeNull())
    const expected = successResponse(worker)
    worker.emit({ ...expected, requestId: expected.requestId + 1 })
    expect(worker.terminated).toBe(false)
    worker.emit(expected)
    await expect(operation.promise).resolves.toMatchObject({ format: 'svg' })
  })

  it('blocks an explicit decoder failure without preparing a downloadable file', async () => {
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 60_000, testBitmapFactory).prepare(makeSnapshot())
    await vi.waitFor(() => expect(worker.request).not.toBeNull())
    const rejected = expect(operation.promise).rejects.toThrow('did not decode')
    worker.emit({ type: 'failure', requestId: worker.request!.requestId, code: 'decode-failed', message: 'The final file did not decode locally.' })

    await rejected
    expect(worker.terminated).toBe(true)
  })

  it('terminates a worker that exceeds the local validation time budget', async () => {
    vi.useFakeTimers()
    const worker = new ControlledWorker()
    const operation = new ExportService(() => worker, 20, testBitmapFactory).prepare(makeSnapshot())
    const rejected = expect(operation.promise).rejects.toThrow('took too long')

    await vi.advanceTimersByTimeAsync(20)

    await rejected
    expect(worker.terminated).toBe(true)
  })
})
