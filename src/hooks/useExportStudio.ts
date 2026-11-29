import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ErrorCorrection, QRDesign } from '../qr/design'
import type { QRDesignQuality } from '../qr/quality'
import type { QRMatrix } from '../qr/engine'
import { ExportService, type ExportOperation } from '../qr/export/exportService'
import { startVerifiedDownload } from '../qr/export/download'
import { assessPngResolution } from '../qr/export/resolution'
import { ExportCancelledError, ExportServiceError, type ExportFormat, type ExportPhase, type ExportProgress, type ExportSnapshot, type VerifiedExport } from '../qr/export/types'

export interface ExportStudioInput {
  payload: string | null
  svg: string | null
  design: QRDesign
  matrix: QRMatrix | null
  quality: QRDesignQuality | null
}

export interface ExportStudioState {
  phase: ExportPhase
  progress: ExportProgress | null
  message: string
}

interface PreparedFile {
  snapshot: ExportSnapshot
  file: VerifiedExport
}

function freezeDesign(design: QRDesign): Readonly<QRDesign> {
  return Object.freeze({
    ...design,
    foreground: Object.freeze({ ...design.foreground }),
    background: Object.freeze({ ...design.background }),
    logo: design.logo ? Object.freeze({ ...design.logo }) : null,
  })
}

function freezeQuality(quality: QRDesignQuality): Readonly<QRDesignQuality> {
  return Object.freeze({
    ...quality,
    errors: Object.freeze([...quality.errors]) as unknown as string[],
    warnings: Object.freeze([...quality.warnings]) as unknown as string[],
  })
}

function parseResolution(value: string): number | null {
  if (!/^\d+$/u.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function progressLabel(progress: ExportProgress): string {
  if (progress === 'loading') return 'Starting the local verification worker…'
  if (progress === 'rendering') return 'Preparing the file from the current QR design…'
  return 'Decoding the final file on this device…'
}

const IDLE_STATE: ExportStudioState = {
  phase: 'idle',
  progress: null,
  message: 'The file will be prepared and checked locally before download.',
}

export function useExportStudio(input: ExportStudioInput) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [resolutionInput, setResolutionInput] = useState('1024')
  const [state, setState] = useState<ExportStudioState>(IDLE_STATE)
  const [prepared, setPrepared] = useState<PreparedFile | null>(null)
  const serviceRef = useRef<ExportService | null>(null)
  const operationRef = useRef<{ id: number; operation: ExportOperation } | null>(null)
  const operationSequenceRef = useRef(0)
  const currentSnapshotRef = useRef<ExportSnapshot | null>(null)
  const preparedRef = useRef<PreparedFile | null>(null)
  const resolution = parseResolution(resolutionInput)

  if (!serviceRef.current) serviceRef.current = new ExportService()

  const snapshot = useMemo(() => {
    if (!input.payload || !input.svg || !input.matrix || !input.quality) return null
    return Object.freeze({
      payload: input.payload,
      svg: input.svg,
      design: freezeDesign(input.design),
      format,
      resolution: format === 'png' ? resolution : null,
      matrixSize: input.matrix.size,
      matrixErrorCorrection: input.matrix.errorCorrection as ErrorCorrection,
      quality: freezeQuality(input.quality),
    }) satisfies ExportSnapshot
  }, [input.payload, input.svg, input.design, input.matrix, input.quality, format, resolution])
  currentSnapshotRef.current = snapshot

  const resolutionAssessment = input.matrix ? assessPngResolution(input.matrix.size, resolution) : null
  const canPrepare = Boolean(snapshot && (format === 'svg' || resolutionAssessment?.valid))
  const effectivePrepared = prepared?.snapshot === snapshot ? prepared : null

  function isCurrentOperation(id: number, operationSnapshot: ExportSnapshot): boolean {
    return operationSequenceRef.current === id && currentSnapshotRef.current === operationSnapshot
  }

  function invalidateOperation() {
    operationSequenceRef.current += 1
    const current = operationRef.current
    operationRef.current = null
    current?.operation.cancel()
  }

  useLayoutEffect(() => {
    serviceRef.current?.invalidate()
    invalidateOperation()
    preparedRef.current = null
    setPrepared(null)
    setState(IDLE_STATE)
  }, [snapshot])

  useEffect(() => () => {
    invalidateOperation()
    serviceRef.current?.invalidate()
  }, [])

  useEffect(() => {
    if (!prepared) return
    const timer = setTimeout(() => {
      if (preparedRef.current !== prepared) return
      preparedRef.current = null
      setPrepared(null)
      setState({ phase: 'idle', progress: null, message: 'The verified file was cleared from memory. Verify it again when ready to download.' })
    }, 60_000)
    return () => clearTimeout(timer)
  }, [prepared])

  function selectFormat(next: ExportFormat) {
    if (next === format) return
    invalidateOperation()
    preparedRef.current = null
    setPrepared(null)
    setState(IDLE_STATE)
    setFormat(next)
  }

  function editResolution(next: string) {
    invalidateOperation()
    preparedRef.current = null
    setPrepared(null)
    setState(IDLE_STATE)
    setResolutionInput(next)
  }

  async function prepareFile() {
    const currentSnapshot = snapshot
    const service = serviceRef.current
    if (!currentSnapshot || !service || !canPrepare) return
    if (operationRef.current) return

    const operationId = ++operationSequenceRef.current

    preparedRef.current = null
    setPrepared(null)
    setState({ phase: 'checking', progress: 'loading', message: progressLabel('loading') })
    const operation = service.prepare(currentSnapshot, (progress) => {
      if (isCurrentOperation(operationId, currentSnapshot)) {
        setState({ phase: 'checking', progress, message: progressLabel(progress) })
      }
    })
    operationRef.current = { id: operationId, operation }

    try {
      const file = await operation.promise
      if (!isCurrentOperation(operationId, currentSnapshot)) return
      if (operationRef.current?.id === operationId) operationRef.current = null
      const ready: PreparedFile = { snapshot: currentSnapshot, file }
      preparedRef.current = ready
      setPrepared(ready)
      setState({
        phase: 'ready',
        progress: null,
        message: `The ${file.format.toUpperCase()} file was checked locally and is ready to download.`,
      })
    } catch (error) {
      if (!isCurrentOperation(operationId, currentSnapshot)) return
      if (operationRef.current?.id === operationId) operationRef.current = null
      if (error instanceof ExportCancelledError) {
        setState({ phase: 'idle', progress: null, message: 'Validation canceled. You can start again when ready.' })
        return
      }
      const message = error instanceof ExportServiceError ? error.message : 'Local export validation failed. No file was prepared.'
      setState({ phase: 'error', progress: null, message })
    }
  }

  function cancelValidation() {
    invalidateOperation()
    preparedRef.current = null
    setPrepared(null)
    setState({ phase: 'idle', progress: null, message: 'Validation canceled. You can start again when ready.' })
  }

  function downloadPreparedFile() {
    const current = preparedRef.current
    if (!current || current.snapshot !== currentSnapshotRef.current) {
      preparedRef.current = null
      setPrepared(null)
      setState({ phase: 'idle', progress: null, message: 'The export changed. Verify the current file again before downloading.' })
      return
    }
    try {
      startVerifiedDownload(current.file)
      preparedRef.current = null
      setPrepared(null)
      setState({
        phase: 'initiated',
        progress: null,
        message: 'Download started in your browser. QR Studio cannot confirm where the browser saves it.',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The browser could not start this download.'
      setState({ phase: 'error', progress: null, message })
    }
  }

  return {
    format,
    resolutionInput,
    resolution,
    resolutionAssessment,
    state,
    prepared: effectivePrepared,
    canPrepare: canPrepare && state.phase !== 'checking',
    selectFormat,
    editResolution,
    prepareFile,
    cancelValidation,
    downloadPreparedFile,
  }
}
