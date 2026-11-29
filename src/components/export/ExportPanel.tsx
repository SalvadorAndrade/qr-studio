import { useEffect, useRef } from 'react'
import { BadgeCheck, Download, FileCode2, Image, LoaderCircle, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useExportStudio } from '../../hooks/useExportStudio'
import { EXPORT_RESOLUTIONS, MAX_EXPORT_RESOLUTION, MIN_CUSTOM_EXPORT_RESOLUTION } from '../../qr/export/resolution'
import type { ExportStudioInput } from '../../hooks/useExportStudio'

type ExportPanelProps = ExportStudioInput

export function ExportPanel(props: ExportPanelProps) {
  const studio = useExportStudio(props)
  const actionRef = useRef<HTMLButtonElement>(null)
  const readyFile = studio.prepared?.file
  const invalidContent = !props.payload || !props.svg || !props.matrix
  const disabledReason = !props.quality?.valid
    ? props.quality?.errors[0] ?? 'Adjust the design before exporting.'
    : invalidContent
      ? 'Add valid content to prepare an export.'
      : null
  const fileSize = readyFile ? `${(readyFile.blob.size / 1024).toFixed(1)} kB` : null

  useEffect(() => {
    if (studio.state.phase === 'checking' || studio.state.phase === 'ready' || studio.state.phase === 'initiated') {
      actionRef.current?.focus({ preventScroll: true })
    }
  }, [studio.state.phase])

  return (
    <section className="export-panel" aria-labelledby="export-title" data-testid="export-panel">
      <div className="export-heading">
        <span className="export-heading-icon"><Download size={17} aria-hidden="true" /></span>
        <div>
          <span className="section-eyebrow">04 · TAKE IT WITH YOU</span>
          <h3 id="export-title">Export Studio</h3>
          <p>Every file is checked on this device before download.</p>
        </div>
      </div>

      <fieldset className="export-choice-group">
        <legend>File format</legend>
        <div className="export-format-options">
          <button className={`export-format-option ${studio.format === 'png' ? 'is-selected' : ''}`} type="button" aria-pressed={studio.format === 'png'} onClick={() => studio.selectFormat('png')} data-testid="export-format-png">
            <Image size={17} aria-hidden="true" /><span><strong>PNG</strong><small>Pixel-perfect image</small></span>
            <span className="export-selection-mark" aria-hidden="true" />
          </button>
          <button className={`export-format-option ${studio.format === 'svg' ? 'is-selected' : ''}`} type="button" aria-pressed={studio.format === 'svg'} onClick={() => studio.selectFormat('svg')} data-testid="export-format-svg">
            <FileCode2 size={17} aria-hidden="true" /><span><strong>SVG</strong><small>Scalable vector</small></span>
            <span className="export-selection-mark" aria-hidden="true" />
          </button>
        </div>
      </fieldset>

      {studio.format === 'png' ? (
        <fieldset className="export-choice-group export-resolution-group">
          <legend>PNG resolution</legend>
          <div className="export-resolution-options" role="group" aria-label="PNG resolution presets">
            {EXPORT_RESOLUTIONS.map((size) => (
              <button
                className="export-resolution-option"
                type="button"
                key={size}
                aria-pressed={studio.resolutionInput === String(size)}
                onClick={() => studio.editResolution(String(size))}
                data-testid={`export-resolution-${size}`}
              >
                {size >= 1000 ? `${size / 1000}k` : size}
              </button>
            ))}
            <label className={`export-custom-resolution ${studio.resolutionInput && !EXPORT_RESOLUTIONS.includes(Number(studio.resolutionInput) as typeof EXPORT_RESOLUTIONS[number]) ? 'is-selected' : ''}`}>
              <span>Custom</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                aria-label="Custom PNG resolution in pixels"
                aria-describedby={studio.resolution === MAX_EXPORT_RESOLUTION ? 'export-resolution-help export-memory-warning' : 'export-resolution-help'}
                value={studio.resolutionInput}
                onChange={(event) => studio.editResolution(event.currentTarget.value)}
                data-testid="export-resolution-custom"
              />
              <span>px</span>
            </label>
          </div>
          <p id="export-resolution-help" data-testid="export-resolution-help" className={`export-resolution-help ${studio.resolutionAssessment?.valid ? 'is-valid' : studio.resolutionInput ? 'is-invalid' : ''}`} role={studio.resolutionAssessment && !studio.resolutionAssessment.valid ? 'status' : undefined}>
            {studio.resolutionAssessment?.message ?? `Enter a whole number from ${MIN_CUSTOM_EXPORT_RESOLUTION} to ${MAX_EXPORT_RESOLUTION} pixels.`}
          </p>
          {studio.resolution === MAX_EXPORT_RESOLUTION && <p id="export-memory-warning" className="export-memory-warning" role="note" data-testid="export-memory-warning"><TriangleAlert size={14} aria-hidden="true" />4096 px uses high memory: local verification reads at least one 64 MiB pixel buffer, with additional browser graphics memory.</p>}
        </fieldset>
      ) : (
        <div className="export-vector-note"><FileCode2 size={15} aria-hidden="true" /><span>Vector artwork keeps the current quiet zone and scales without changing the QR matrix.</span></div>
      )}

      <div className="export-file-note">
        <span>File name</span><code>{studio.format === 'svg' ? 'qr-studio.svg' : 'qr-studio.png'}</code>
        <span className="export-mime">{studio.format === 'svg' ? 'image/svg+xml' : 'image/png'}</span>
      </div>

      {disabledReason && <p className="export-blocked-note"><TriangleAlert size={15} aria-hidden="true" />{disabledReason}</p>}

      <div
        className={`export-status export-status--${studio.state.phase}`}
        data-testid="export-status"
        data-export-source-preparation-ms={readyFile?.metrics.sourcePreparationMs}
        data-export-worker-ms={readyFile?.metrics.workerMs}
        data-export-render-ms={readyFile?.metrics.renderMs}
        data-export-verification-ms={readyFile?.metrics.verificationMs}
        data-export-rgba-buffer-bytes={readyFile?.metrics.rgbaBufferBytes}
        data-export-output-bytes={readyFile?.metrics.outputBytes}
        role={studio.state.phase === 'error' ? 'alert' : 'status'}
        aria-live="polite"
      >
        {studio.state.phase === 'checking' ? <LoaderCircle className="export-status-icon is-spinning" size={16} aria-hidden="true" />
          : studio.state.phase === 'error' ? <TriangleAlert className="export-status-icon" size={16} aria-hidden="true" />
            : studio.state.phase === 'ready' ? <BadgeCheck className="export-status-icon" size={16} aria-hidden="true" />
              : studio.state.phase === 'initiated' ? <Download className="export-status-icon" size={16} aria-hidden="true" />
                : <ShieldCheck className="export-status-icon" size={16} aria-hidden="true" />}
        <span>
          <strong>{studio.state.phase === 'checking' ? 'Checking the final file' : studio.state.phase === 'ready' ? 'Verified on this device' : studio.state.phase === 'initiated' ? 'Download initiated' : studio.state.phase === 'error' ? 'Export needs attention' : 'Local export check'}</strong>
          <small>{studio.state.message}</small>
          {studio.state.phase === 'ready' && readyFile && <small className="export-verification-detail">{readyFile.metrics.verificationResolution}px verification · {fileSize} · exact payload match</small>}
        </span>
      </div>

      <div className="export-actions">
        {studio.state.phase === 'checking' ? (
          <button ref={actionRef} className="export-primary-button is-cancel" type="button" onClick={studio.cancelValidation} data-testid="export-cancel"><X size={16} aria-hidden="true" />Cancel check</button>
        ) : readyFile ? (
          <button ref={actionRef} className="export-primary-button" type="button" onClick={studio.downloadPreparedFile} data-testid="export-download"><Download size={16} aria-hidden="true" />Download verified {studio.format.toUpperCase()}</button>
        ) : (
          <button ref={actionRef} className="export-primary-button" type="button" onClick={() => void studio.prepareFile()} disabled={!studio.canPrepare} data-testid="export-verify"><ShieldCheck size={16} aria-hidden="true" />{studio.state.phase === 'error' ? 'Try verification again' : `Verify ${studio.format.toUpperCase()} file`}</button>
        )}
      </div>

      <p className="export-privacy-note"><ShieldCheck size={14} aria-hidden="true" />The QR contains the information you entered. Share the downloaded file with care; no content is sent or saved by QR Studio.</p>
    </section>
  )
}
