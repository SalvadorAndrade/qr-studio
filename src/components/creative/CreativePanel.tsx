import { useId, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ImagePlus, RotateCcw, Trash2, TriangleAlert, X } from 'lucide-react'
import type { QRPreset, QRDesign, HexColor } from '../../qr/design'
import type { QRMatrix } from '../../qr/engine'
import type { QRDesignQuality } from '../../qr/quality'
import { PresetGallery } from './PresetGallery'

interface CreativePanelProps {
  design: QRDesign
  matrix: QRMatrix | null
  quality: QRDesignQuality | null
  logoCandidate: QRDesign['logo']
  logoError: string | null
  activePresetId: QRPreset['id'] | null
  onUpdateDesign: (patch: Partial<QRDesign>) => void
  onApplyPreset: (preset: QRPreset) => void
  onChooseLogo: (file: File | undefined) => void
  onApplyLogo: () => void
  onCancelLogoCandidate: () => void
  onRemoveLogo: () => void
  onReset: () => void
}

const ANGLES = [0, 45, 90, 135] as const
const LEVELS = ['L', 'M', 'Q', 'H'] as const

export function CreativePanel(props: CreativePanelProps) {
  const { design, matrix, quality, logoCandidate, logoError, activePresetId, onUpdateDesign, onApplyPreset, onChooseLogo, onApplyLogo, onCancelLogoCandidate, onRemoveLogo, onReset } = props
  const fileInputId = useId()
  const logoInputRef = useRef<HTMLInputElement>(null)
  const [isDraggingLogo, setIsDraggingLogo] = useState(false)
  const foreground = design.foreground.kind === 'solid' ? design.foreground.color : design.foreground.start
  const linearForeground = design.foreground.kind === 'linear' ? design.foreground : null
  const hasWarnings = Boolean(quality?.warnings.length)
  const foregroundSummary = design.foreground.kind === 'solid'
    ? `Solid · ${design.foreground.color}`
    : `Gradient · ${design.foreground.angle}°`

  function chooseFile(file: File | undefined) {
    onChooseLogo(file)
  }

  return (
    <section className="creative-panel workbench-panel" id="design-section" aria-labelledby="creative-title">
      <div className="panel-kicker"><span>03</span> THE FINISH</div>
      <div className="creative-panel-title-row">
        <div><h2 id="creative-title">Make it yours.</h2><p>Fine-tune a look that still reads clearly.</p></div>
        <button className="icon-button reset-button" type="button" onClick={onReset} aria-label="Reset appearance" title="Reset appearance"><RotateCcw size={16} aria-hidden="true" /></button>
      </div>

      <PresetGallery activeId={activePresetId} onApply={onApplyPreset} />

      <div className="creative-disclosures" aria-label="QR appearance controls">
        <CreativeDisclosure id="color" eyebrow="01 · COLOR" title="Color & backdrop" current={foregroundSummary}>
          <div className="creative-section">
            <div className="mode-switch" role="group" aria-label="Foreground color style">
              <button type="button" aria-pressed={design.foreground.kind === 'solid'} onClick={() => onUpdateDesign({ foreground: { kind: 'solid', color: foreground } })}>Solid</button>
              <button type="button" aria-pressed={design.foreground.kind === 'linear'} onClick={() => onUpdateDesign({ foreground: { kind: 'linear', start: foreground, end: '#1D4ED8', angle: 45 } })}>Gradient</button>
            </div>
            <div className="color-row">
              {design.foreground.kind === 'solid' ? (
                <ColorControl label="Foreground" value={design.foreground.color} onChange={(color) => onUpdateDesign({ foreground: { kind: 'solid', color: color as HexColor } })} />
              ) : (
                <>
                  <ColorControl label="Gradient start" value={design.foreground.start} onChange={(color) => linearForeground && onUpdateDesign({ foreground: { ...linearForeground, start: color as HexColor } })} />
                  <ColorControl label="Gradient end" value={design.foreground.end} onChange={(color) => linearForeground && onUpdateDesign({ foreground: { ...linearForeground, end: color as HexColor } })} />
                </>
              )}
            </div>
            {design.foreground.kind === 'linear' && (
              <div className="angle-control"><span>Direction</span><div role="group" aria-label="Gradient direction" className="angle-options">
                {ANGLES.map((angle) => <button key={angle} type="button" aria-pressed={design.foreground.kind === 'linear' && design.foreground.angle === angle} onClick={() => { if (linearForeground) onUpdateDesign({ foreground: { ...linearForeground, angle } }) }}>{angle}°</button>)}
              </div></div>
            )}
            <div className="control-row background-control">
              <div><span className="control-label">Background</span><span className="control-hint">The quiet zone follows it.</span></div>
              <div className="background-actions">
                {design.background.kind === 'solid' && <ColorControl label="Background color" value={design.background.color} onChange={(color) => onUpdateDesign({ background: { kind: 'solid', color: color as HexColor } })} compact />}
                <button className="transparency-toggle" type="button" aria-pressed={design.background.kind === 'transparent'} onClick={() => onUpdateDesign({ background: design.background.kind === 'transparent' ? { kind: 'solid', color: '#FFFFFF' } : { kind: 'transparent' } })}><span className="checker-swatch" aria-hidden="true" /> Transparent</button>
              </div>
            </div>
          </div>
        </CreativeDisclosure>

        <CreativeDisclosure id="shape" eyebrow="02 · GEOMETRY" title="Modules & finder eyes" current={`${design.dataModuleStyle} modules`}>
          <div className="creative-section">
            <ShapeOptions label="Data modules" value={design.dataModuleStyle} options={[
              { value: 'square', label: 'Square', icon: <span className="shape-square" /> },
              { value: 'rounded', label: 'Rounded', icon: <span className="shape-rounded" /> },
              { value: 'dot', label: 'Dot', icon: <span className="shape-dot" /> },
            ]} onChange={(value) => onUpdateDesign({ dataModuleStyle: value as QRDesign['dataModuleStyle'] })} />
            <ShapeOptions label="Finder frame" value={design.finderFrameStyle} options={[
              { value: 'square', label: 'Square', icon: <span className="finder-sample square" /> },
              { value: 'rounded', label: 'Rounded', icon: <span className="finder-sample rounded" /> },
            ]} onChange={(value) => onUpdateDesign({ finderFrameStyle: value as QRDesign['finderFrameStyle'] })} />
            <ShapeOptions label="Finder center" value={design.finderCenterStyle} options={[
              { value: 'square', label: 'Square', icon: <span className="center-sample square" /> },
              { value: 'rounded', label: 'Rounded', icon: <span className="center-sample rounded" /> },
            ]} onChange={(value) => onUpdateDesign({ finderCenterStyle: value as QRDesign['finderCenterStyle'] })} />
          </div>
        </CreativeDisclosure>

        <CreativeDisclosure id="correction" eyebrow="03 · RESILIENCE" title="Error correction" current={`${design.errorCorrection} level`}>
          <div className="creative-section correction-section">
            <div className="level-control" role="group" aria-label="Error correction level">
              {LEVELS.map((level) => <button key={level} type="button" aria-pressed={design.errorCorrection === level} onClick={() => onUpdateDesign({ errorCorrection: level })}>{level}</button>)}
            </div>
            <p className="quality-note">Higher levels add recovery data and can reduce the room available for content.</p>
          </div>
        </CreativeDisclosure>

        <CreativeDisclosure id="logo" eyebrow="04 · SIGNATURE" title="Logo" current={design.logo ? 'Logo added' : 'Optional'}>
          <div className="creative-section logo-section">
            <p className="logo-intro">Your image is normalized here and stays in this browser.</p>
            <input
              ref={logoInputRef}
              id={fileInputId}
              className="visually-hidden-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                chooseFile(event.currentTarget.files?.[0])
                event.currentTarget.value = ''
              }}
              aria-label="Choose a logo image"
            />
            {!design.logo && !logoCandidate && <label className={`logo-dropzone ${isDraggingLogo ? 'is-dragging' : ''}`} htmlFor={fileInputId} onDragOver={(event) => { event.preventDefault(); setIsDraggingLogo(true) }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDraggingLogo(false) }} onDrop={(event) => { event.preventDefault(); setIsDraggingLogo(false); chooseFile(event.dataTransfer.files[0]) }}>
              <span className="logo-upload-icon"><ImagePlus size={18} aria-hidden="true" /></span><span><strong>Choose a local image</strong><small>PNG, JPEG or WebP · 2 MiB max</small></span><span className="upload-action">Browse</span>
            </label>}
            {logoCandidate && <div className="logo-candidate" role="status"><span className="candidate-icon"><ImagePlus size={16} aria-hidden="true" /></span><span><strong>{design.logo ? 'Logo ready to replace' : 'Image ready to add'}</strong><small>{design.logo ? 'Current logo stays until you apply this one.' : '12% width · stays on this device'}</small></span><div className="logo-candidate-actions"><button type="button" onClick={onCancelLogoCandidate} className="cancel-logo-button"><X size={14} aria-hidden="true" />Cancel</button><button type="button" onClick={onApplyLogo} className="apply-logo-button"><Check size={14} aria-hidden="true" />{design.logo ? 'Apply replacement' : design.errorCorrection === 'H' ? 'Apply logo' : 'Set H & apply'}</button></div></div>}
            {design.logo && <>
              <div className="logo-candidate applied-logo"><img src={design.logo.dataUrl} alt="Current logo" /><span><strong>Logo added</strong><small>{design.logo.widthPercent}% width · H correction</small></span><div className="applied-logo-actions"><button className="replace-logo-button" type="button" onClick={() => logoInputRef.current?.click()}>Replace logo</button><button className="icon-button remove-logo" type="button" onClick={onRemoveLogo} aria-label="Remove logo"><Trash2 size={15} aria-hidden="true" /></button></div></div>
              <label className="logo-size-control" htmlFor="logo-size"><span>Logo size</span><input id="logo-size" type="range" min="8" max="14" step="1" value={design.logo.widthPercent} onChange={(event) => onUpdateDesign({ logo: { ...design.logo as NonNullable<QRDesign['logo']>, widthPercent: Number(event.currentTarget.value) } })} /><output htmlFor="logo-size">{design.logo.widthPercent}%</output></label>
            </>}
            {logoError && <p className="inline-alert" role="alert"><TriangleAlert size={15} aria-hidden="true" />{logoError}</p>}
            {(logoCandidate || design.logo) && <p className="logo-limit-note">A logo covers data cells. QR Studio checks the quiet zone and functional patterns, but no correction level guarantees every scan.</p>}
            {quality?.warnings.some((warning) => warning.includes('logo')) && <p className="inline-alert warning" role="status"><TriangleAlert size={15} aria-hidden="true" />{quality.warnings.find((warning) => warning.includes('logo'))}</p>}
            {!matrix && <p className="logo-limit-note">Enter valid content first to check whether the logo has a clear central area.</p>}
          </div>
        </CreativeDisclosure>
      </div>

      {quality && !quality.valid && <div className="design-quality-alert" role="alert"><TriangleAlert size={17} aria-hidden="true" /><span>{quality.errors[0]}</span></div>}
      <div className="creative-footer"><span><span className="quiet-zone-mark" /> 4 modules stay clear around the code</span><span className="guard-state"><span className={`guard-dot ${quality?.valid ? hasWarnings ? 'warning' : 'valid' : ''}`} />{quality?.valid ? hasWarnings ? 'Valid · review the caution' : 'Design checks passed' : 'Needs a quick adjustment'}</span></div>
    </section>
  )
}

function CreativeDisclosure({ id, eyebrow, title, current, children }: { id: string; eyebrow: string; title: string; current: string; children: ReactNode }) {
  return <details className="creative-disclosure" data-testid={`creative-${id}`}>
    <summary aria-controls={`creative-controls-${id}`}>
      <span className="disclosure-copy"><span className="section-eyebrow">{eyebrow}</span><strong>{title}</strong></span>
      <span className="disclosure-current">{current}</span>
      <ChevronDown className="disclosure-chevron" size={17} aria-hidden="true" />
    </summary>
    <div className="creative-disclosure-content" id={`creative-controls-${id}`}>{children}</div>
  </details>
}

function ColorControl({ label, value, onChange, compact = false }: { label: string; value: string; onChange: (value: string) => void; compact?: boolean }) {
  const id = useId()
  const colorValue = /^#[\da-f]{6}$/iu.test(value) ? value : '#172033'
  return <div className={`color-control ${compact ? 'is-compact' : ''}`}>
    <input id={`${id}-picker`} type="color" value={colorValue} onChange={(event) => onChange(event.currentTarget.value.toUpperCase())} aria-label={`${label} color picker`} />
    {!compact && <span className="color-label">{label}</span>}
    <input id={`${id}-hex`} className="hex-input" type="text" value={value} onChange={(event) => onChange(event.currentTarget.value)} aria-label={`${label} hex value`} autoCapitalize="characters" spellCheck={false} />
  </div>
}

function ShapeOptions({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string; icon: ReactNode }>; onChange: (value: string) => void }) {
  return <div className="shape-control"><span className="control-label">{label}</span><div className="shape-options" role="group" aria-label={label}>{options.map((option) => <button key={option.value} type="button" className="shape-option" aria-pressed={value === option.value} onClick={() => onChange(option.value)}><span className="shape-preview" aria-hidden="true">{option.icon}</span><span>{option.label}</span></button>)}</div></div>
}
