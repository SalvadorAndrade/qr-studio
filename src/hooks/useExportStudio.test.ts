import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useExportStudio, type ExportStudioInput } from './useExportStudio'
import { ExportService } from '../qr/export/exportService'
import { DEFAULT_QR_DESIGN } from '../qr/design'
import { encodeMatrix, renderSvg } from '../qr/engine'
import { evaluateQRDesign } from '../qr/quality'
import { ExportServiceError, type ExportProgress, type VerifiedExport } from '../qr/export/types'

interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
  reject(error: Error): void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function makeInput(payload: string): ExportStudioInput {
  const matrix = encodeMatrix(payload, 'Q')
  return {
    payload,
    svg: renderSvg(matrix, DEFAULT_QR_DESIGN),
    design: DEFAULT_QR_DESIGN,
    matrix,
    quality: evaluateQRDesign(matrix, DEFAULT_QR_DESIGN),
  }
}

const verifiedFile: VerifiedExport = {
  blob: new Blob(['<svg></svg>'], { type: 'image/svg+xml' }),
  filename: 'qr-studio.svg',
  format: 'svg',
  resolution: null,
  mimeType: 'image/svg+xml',
  metrics: {
    sourcePreparationMs: 3,
    workerMs: 7,
    renderMs: 1,
    verificationMs: 6,
    verificationResolution: 1024,
    rgbaBufferBytes: 4_194_304,
    outputBytes: 10,
  },
}

describe('useExportStudio operation identity', () => {
  afterEach(() => vi.restoreAllMocks())

  it('ignores late progress and success from a canceled request before a same-snapshot retry', async () => {
    const operations: Array<{ gate: Deferred<VerifiedExport>; cancel: ReturnType<typeof vi.fn>; progress?: (phase: ExportProgress) => void }> = []
    const prepare = vi.spyOn(ExportService.prototype, 'prepare').mockImplementation((_snapshot, progress) => {
      const gate = deferred<VerifiedExport>()
      const cancel = vi.fn()
      operations.push({ gate, cancel, progress })
      return { promise: gate.promise, cancel }
    })
    const input = makeInput('https://qr.example.test/monotonic')
    const { result } = renderHook(() => useExportStudio(input))

    act(() => { void result.current.prepareFile() })
    expect(prepare).toHaveBeenCalledOnce()
    act(() => result.current.cancelValidation())
    act(() => { void result.current.prepareFile() })
    expect(prepare).toHaveBeenCalledTimes(2)
    expect(operations[0]?.cancel).toHaveBeenCalledOnce()

    act(() => operations[0]?.progress?.('verifying'))
    expect(result.current.state).toMatchObject({ phase: 'checking', progress: 'loading' })
    await act(async () => {
      operations[0]?.gate.resolve(verifiedFile)
      await operations[0]?.gate.promise
    })
    expect(result.current.state.phase).toBe('checking')
    expect(result.current.prepared).toBeNull()

    await act(async () => {
      operations[1]?.gate.resolve(verifiedFile)
      await operations[1]?.gate.promise
    })
    expect(result.current.state.phase).toBe('ready')
    expect(result.current.prepared?.file).toBe(verifiedFile)
  })

  it('ignores a late failure after the snapshot changes and prevents duplicate starts', async () => {
    const operations: Array<{ gate: Deferred<VerifiedExport>; cancel: ReturnType<typeof vi.fn> }> = []
    const prepare = vi.spyOn(ExportService.prototype, 'prepare').mockImplementation(() => {
      const gate = deferred<VerifiedExport>()
      const cancel = vi.fn()
      operations.push({ gate, cancel })
      return { promise: gate.promise, cancel }
    })
    let input = makeInput('https://qr.example.test/old')
    const { result, rerender } = renderHook(() => useExportStudio(input))

    act(() => {
      void result.current.prepareFile()
      void result.current.prepareFile()
    })
    expect(prepare).toHaveBeenCalledOnce()
    input = makeInput('https://qr.example.test/current')
    rerender()
    expect(operations[0]?.cancel).toHaveBeenCalledOnce()
    await act(async () => {
      operations[0]?.gate.reject(new ExportServiceError('worker-failed', 'late worker failure'))
      await operations[0]?.gate.promise.catch(() => undefined)
    })
    expect(result.current.state.phase).toBe('idle')
    expect(result.current.prepared).toBeNull()
  })

  it('invalidates the active operation during unmount before late progress or success', async () => {
    let gate: Deferred<VerifiedExport> | null = null
    let progress: ((phase: ExportProgress) => void) | undefined
    const cancel = vi.fn()
    vi.spyOn(ExportService.prototype, 'prepare').mockImplementation((_snapshot, onProgress) => {
      gate = deferred<VerifiedExport>()
      progress = onProgress
      return { promise: gate.promise, cancel }
    })
    const input = makeInput('https://qr.example.test/unmount')
    const { result, unmount } = renderHook(() => useExportStudio(input))

    act(() => { void result.current.prepareFile() })
    unmount()
    expect(cancel).toHaveBeenCalledOnce()
    await act(async () => {
      progress?.('verifying')
      gate?.resolve(verifiedFile)
      await gate?.promise
    })
  })
})
