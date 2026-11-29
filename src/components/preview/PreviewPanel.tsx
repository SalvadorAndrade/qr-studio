import { useEffect, useState } from 'react'
import { ChevronDown, CircleCheck, CircleHelp, LockKeyhole, QrCode, ScanLine, ShieldCheck, TriangleAlert } from 'lucide-react'
import GlareHover from '../react-bits/GlareHover'
import { ExportPanel } from '../export/ExportPanel'
import type { QRDesignQuality } from '../../qr/quality'
import type { QRDesign } from '../../qr/design'
import type { ContentKind, PayloadBuildResult } from '../../payloads/types'
import type { QRMatrix } from '../../qr/engine'

interface PreviewPanelProps {
  kind: ContentKind
  payloadResult: PayloadBuildResult | null
  payload: string | null
  matrix: QRMatrix | null
  svg: string | null
  error: string | null
  quality: QRDesignQuality | null
  design: QRDesign
}

const SENSITIVE_KINDS = new Set<ContentKind>(['email', 'phone', 'wifi', 'vcard'])

export function PreviewPanel({ kind, payloadResult, payload, matrix, svg, error, quality, design }: PreviewPanelProps) {
  const [revealed, setRevealed] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const sensitive = SENSITIVE_KINDS.has(kind)
  const isReady = Boolean(svg && matrix && quality?.valid)
  const contentInvalid = Boolean((payloadResult && !payloadResult.valid) || error?.includes('too long for a QR code'))
  const imageSrc = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null

  useEffect(() => {
    setRevealed(false)
    setInspectorOpen(false)
  }, [kind, payload])

  function toggleInspector() {
    if (inspectorOpen) setRevealed(false)
    setInspectorOpen((open) => !open)
  }

  return (
    <section className="preview-column" id="preview-section" aria-labelledby="preview-title">
      <GlareHover className="preview-card" background="var(--surface)" borderColor="var(--line)" borderRadius="26px" glareColor="#bac5f7" glareOpacity={0.16} glareSize={26} softness={0.8} variant="sheen" rimGlint={false}>
        <div className="preview-card-inner">
          <div className="preview-topline">
            <div><div className="panel-kicker"><span>02</span> YOUR PREVIEW</div><h2 id="preview-title">Made to be remembered.</h2><p>Your next idea, in a scan.</p></div>
            <span className={`preview-status ${isReady ? 'is-ready' : error || (quality && !quality.valid) ? 'is-warning' : 'is-empty'}`} aria-live="polite"><span className="status-dot" />{isReady ? 'Ready to preview' : error || (quality && !quality.valid) ? 'Needs a quick adjustment' : 'Waiting for content'}</span>
          </div>

          <div className={`qr-stage ${isReady ? 'has-qr' : ''}`} data-testid="qr-preview" aria-label={isReady ? 'Generated QR code preview' : 'QR preview is unavailable'}>
            {isReady && imageSrc ? <div className={`qr-paper ${design.background.kind === 'transparent' ? 'transparent-preview' : ''}`}><img className="qr-image" src={imageSrc} alt="Generated QR code preview" data-testid="qr-image" /></div> : (
              <div className="empty-preview"><span className="empty-mark"><ScanLine size={34} strokeWidth={1.35} aria-hidden="true" /></span><strong>{contentInvalid ? 'Update your content to continue' : error || (quality && !quality.valid) ? 'Adjust this design to continue' : 'Your preview starts here'}</strong><span>{contentInvalid ? 'The previous QR is cleared while an error is present.' : 'The QR stays hidden until your content and design pass their checks.'}</span></div>
            )}
            {isReady && design.background.kind === 'transparent' && <span className="preview-surface-note"><TriangleAlert size={13} aria-hidden="true" /> Transparent · shown on white</span>}
          </div>

          <div className="preview-caption">
            <span><QrCode size={15} aria-hidden="true" />{matrix ? `Version ${matrix.version} · ${matrix.errorCorrection} correction` : 'A crisp code, built on your device'}</span>
            <span className="quiet-zone-label">04-module quiet zone</span>
          </div>
          {error && <p className="preview-error" role="alert">{error}</p>}
          {quality?.warnings.map((warning) => <p className="preview-warning" key={warning} role="status"><TriangleAlert size={14} aria-hidden="true" />{warning}</p>)}
          {!error && quality && !quality.valid && <p className="preview-error" role="alert">{quality.errors[0]}</p>}

          <div className="preview-meta"><span className={isReady ? 'is-generated' : 'is-blocked'}>{isReady ? <CircleCheck size={14} aria-hidden="true" /> : <TriangleAlert size={14} aria-hidden="true" />}{isReady ? 'Generated locally' : 'No QR is being shown'}</span><span>Contrast {quality?.contrastRatio.toFixed(1) ?? '—'}:1</span></div>
          <details className="payload-details" open={inspectorOpen} data-testid="payload-details">
            <summary onClick={(event) => { event.preventDefault(); toggleInspector() }}>Inspect encoded content <ChevronDown size={14} aria-hidden="true" /></summary>
            {payloadResult?.valid && payload ? (sensitive ? (
              revealed ? <><p className="sensitive-note"><LockKeyhole size={13} aria-hidden="true" /> This payload can contain private contact or network information.</p><button className="reveal-payload" type="button" onClick={() => setRevealed(false)}>Hide sensitive payload</button><code data-testid="encoded-payload">{payload}</code></>
                : <><p className="sensitive-note"><LockKeyhole size={13} aria-hidden="true" /> The encoded content can contain private information.</p><button className="reveal-payload" type="button" onClick={() => setRevealed(true)}>Reveal sensitive payload</button></>
            ) : <code data-testid="encoded-payload">{payload}</code>) : <code>No valid content yet</code>}
          </details>
        </div>
      </GlareHover>

      <div className="local-assurance"><span className="assurance-icon"><ShieldCheck size={16} aria-hidden="true" /></span><span><strong>Your content stays yours.</strong><small>Built in your browser. Nothing is sent or saved.</small></span><CircleHelp className="assurance-help" size={15} aria-hidden="true" /></div>
      <ExportPanel payload={payload} svg={svg} design={design} matrix={matrix} quality={quality} />
    </section>
  )
}
