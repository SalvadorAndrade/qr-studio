import { useMemo, useRef, useState } from 'react'
import { buildPayload } from '../payloads/registry'
import { createInitialPayloadFields, type ContentKind, type FieldErrors, type PayloadFieldMap, type PayloadFieldsByKind } from '../payloads/types'
import { DEFAULT_QR_DESIGN, type QRDesign } from '../qr/design'
import { encodeMatrix, renderSvg, QRDesignRejectedError, type QRMatrix } from '../qr/engine'
import { evaluateQRDesign } from '../qr/quality'
import { LogoFileError, normalizeLogoFile } from '../qr/logo'

export function useQrStudio() {
  const [kind, setKind] = useState<ContentKind>('url')
  const [fieldsByKind, setFieldsByKind] = useState<PayloadFieldMap>(createInitialPayloadFields)
  const [design, setDesign] = useState<QRDesign>(DEFAULT_QR_DESIGN)
  const [logoCandidate, setLogoCandidate] = useState<QRDesign['logo']>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoRequestRef = useRef(0)

  const payloadEvaluation = useMemo(() => {
    try {
      return { result: buildPayload(kind, fieldsByKind), serializationError: null }
    } catch {
      return {
        result: null,
        serializationError: 'The content could not be serialized. Check its characters and try again.',
      }
    }
  }, [kind, fieldsByKind[kind]])
  const payloadResult = payloadEvaluation.result
  const fieldErrors: FieldErrors = payloadResult && !payloadResult.valid ? payloadResult.errors : {}
  const payload = payloadResult?.valid ? payloadResult.payload : null

  const matrixEvaluation = useMemo(() => {
    if (!payload) return { matrix: null as QRMatrix | null, error: payloadEvaluation.serializationError }
    try {
      return { matrix: encodeMatrix(payload, design.errorCorrection), error: null }
    } catch {
      return { matrix: null, error: 'This content is too long for a QR code. Shorten it and try again.' }
    }
  }, [payload, design.errorCorrection, payloadEvaluation.serializationError])

  const quality = useMemo(() => matrixEvaluation.matrix ? evaluateQRDesign(matrixEvaluation.matrix, design) : null, [matrixEvaluation.matrix, design])
  const preview = useMemo(() => {
    if (!matrixEvaluation.matrix || !quality?.valid) return { svg: null as string | null, error: quality?.errors[0] ?? matrixEvaluation.error }
    try {
      return { svg: renderSvg(matrixEvaluation.matrix, design), error: null }
    } catch (error) {
      return { svg: null, error: error instanceof QRDesignRejectedError ? error.issues[0] : 'The QR preview could not be rendered.' }
    }
  }, [matrixEvaluation.matrix, matrixEvaluation.error, quality, design])

  function updateFields<K extends ContentKind>(target: K, patch: Partial<PayloadFieldsByKind[K]>) {
    setFieldsByKind((current) => ({ ...current, [target]: { ...current[target], ...patch } }) as PayloadFieldMap)
  }

  function selectKind(next: ContentKind) {
    setKind(next)
  }

  function updateDesign(patch: Partial<QRDesign>) {
    setDesign((current) => ({ ...current, ...patch }))
  }

  async function chooseLogo(file: File | undefined) {
    const requestId = logoRequestRef.current + 1
    logoRequestRef.current = requestId
    setLogoError(null)
    setLogoCandidate(null)
    if (!file) return
    try {
      const candidate = await normalizeLogoFile(file)
      if (logoRequestRef.current === requestId) setLogoCandidate(candidate)
    } catch (error) {
      if (logoRequestRef.current === requestId) {
        setLogoError(error instanceof LogoFileError ? error.message : 'This image could not be processed locally.')
      }
    }
  }

  function applyLogo() {
    if (!logoCandidate) return
    logoRequestRef.current += 1
    setDesign((current) => ({ ...current, errorCorrection: 'H', logo: logoCandidate }))
    setLogoCandidate(null)
    setLogoError(null)
  }

  function cancelLogoCandidate() {
    logoRequestRef.current += 1
    setLogoCandidate(null)
    setLogoError(null)
  }

  function removeLogo() {
    logoRequestRef.current += 1
    setDesign((current) => ({ ...current, logo: null }))
    setLogoCandidate(null)
    setLogoError(null)
  }

  function resetDesign() {
    logoRequestRef.current += 1
    setDesign(DEFAULT_QR_DESIGN)
    setLogoCandidate(null)
    setLogoError(null)
  }

  return {
    kind,
    fieldsByKind,
    design,
    logoCandidate,
    logoError,
    payloadResult,
    payload,
    fieldErrors,
    matrix: matrixEvaluation.matrix,
    preview,
    quality,
    updateFields,
    selectKind,
    updateDesign,
    chooseLogo,
    applyLogo,
    cancelLogoCandidate,
    removeLogo,
    resetDesign,
  }
}
