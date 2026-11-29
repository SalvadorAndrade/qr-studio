import { useId, useState } from 'react'
import { Check, ImagePlus, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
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
  onRemoveLogo: () => void
  onReset: () => void
}

const ANGLES = [0, 45, 90, 135] as const
const LEVELS = ['L', 'M', 'Q', 'H'] as const

export function CreativePanel(props: CreativePanelProps) {
  const { design, matrix, quality, logoCandidate, logoError, activePresetId, onUpdateDesign, onApplyPreset, onChooseLogo, onApplyLogo, onRemoveLogo, onReset } = props
  const fileInputId = useId()
  const [isDraggingLogo, setIsDraggingLogo] = useState(false)
  const foreground = design.foreground.kind === 'solid' ? design.foreground.color : design.foreground.start
  const linearForeground = design.foreground.kind === 'linear' ? design.foreground : null
  const hasWarnings = Boolean(quality?.warnings.length)

  return (
    <section className="creative-panel workbench-panel" id="design-section" aria-labelledby="creative-title">
      <div className="panel-kicker"><span>03</span> THE FINISH</div>
      <div className="creative-panel-title-row">
        <div><h2 id="creative-title">Make it yours.</h2><p>Fine-tune a look that still reads clearly.</p></div>
        <button className="icon-button reset-button" type="button" onClick={onReset} aria-label="Reset appearance" title="Reset appearance"><RotateCcw size={16} aria-hidden="true" /></button>
      </div>

      <PresetGallery activeId={activePresetId} onApply={onApplyPreset} />

      <div className="creative-divider" />
      <section className="creative-section" aria-labelledby="color-title">
        <div className="creative-section-heading"><div><span className="section-eyebrow">01 · COLOR</span><h3 id="color-title">A little character.</h3></div></div>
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
      </section>

      <div className="creative-divider" />
      <section className="creative-section" aria-labelledby="shape-title">
        <div className="creative-section-heading"><div><span className="section-eyebrow">02 · GEOMETRY</span><h3 id="shape-title">Shape with intent.</h3></div></div>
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
      </section>

      <div className="creative-divider" />
      <section className="creative-section correction-section" aria-labelledby="correction-title">
        <div className="creative-section-heading"><div><span className="section-eyebrow">03 · RESILIENCE</span><h3 id="correction-title">Error correction</h3></div><strong className="level-current">{design.errorCorrection}</strong></div>
        <div className="level-control" role="group" aria-label="Error correction level">
          {LEVELS.map((level) => <button key={level} type="button" aria-pressed={design.errorCorrection === level} onClick={() => onUpdateDesign({ errorCorrection: level })}>{level}</button>)}
        </div>
        <p className="quality-note">Higher levels add recovery data and can reduce the room available for content.</p>
      </section>

      <div className="creative-divider" />
      <section className="creative-section logo-section" aria-labelledby="logo-title">
        <div className="creative-section-heading"><div><span className="section-eyebrow">04 · SIGNATURE</span><h3 id="logo-title">Add your mark.</h3></div></div>
        <p className="logo-intro">Your image is normalized on this device and embedded in the preview.</p>
        <input id={fileInputId} className="visually-hidden-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => onChooseLogo(event.currentTarget.files?.[0])} aria-label="Choose a logo image" />
        {!design.logo && !logoCandidate && <label className={`logo-dropzone ${isDraggingLogo ? 'is-dragging' : ''}`} htmlFor={fileInputId} onDragOver={(event) => { event.preventDefault(); setIsDraggingLogo(true) }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDraggingLogo(false) }} onDrop={(event) => { event.preventDefault(); setIsDraggingLogo(false); onChooseLogo(event.dataTransfer.files[0]) }}>
          <span className="logo-upload-icon"><ImagePlus size={18} aria-hidden="true" /></span><span><strong>Choose a local image</strong><small>PNG, JPEG or WebP · 2 MiB max</small></span><span className="upload-action">Browse</span>
        </label>}
        {logoCandidate && <div className="logo-candidate" role="status"><span className="candidate-icon"><ImagePlus size={16} aria-hidden="true" /></span><span><strong>Image ready to add</strong><small>12% width · stays on this device</small></span><button type="button" onClick={onApplyLogo} className="apply-logo-button"><Check size={14} aria-hidden="true" />{design.errorCorrection === 'H' ? 'Apply logo' : 'Set H & apply'}</button></div>}
        {design.logo && <>
          <div className="logo-candidate applied-logo"><img src={design.logo.dataUrl} alt="Current logo" /><span><strong>Logo added</strong><small>{design.logo.widthPercent}% width · H correction</small></span><button className="icon-button remove-logo" type="button" onClick={onRemoveLogo} aria-label="Remove logo"><Trash2 size={15} aria-hidden="true" /></button></div>
          <label className="logo-size-control" htmlFor="logo-size"><span>Logo size</span><input id="logo-size" type="range" min="8" max="14" step="1" value={design.logo.widthPercent} onChange={(event) => onUpdateDesign({ logo: { ...design.logo as NonNullable<QRDesign['logo']>, widthPercent: Number(event.currentTarget.value) } })} /><output htmlFor="logo-size">{design.logo.widthPercent}%</output></label>
        </>}
        {logoError && <p className="inline-alert" role="alert"><TriangleAlert size={15} aria-hidden="true" />{logoError}</p>}
        {(logoCandidate || design.logo) && <p className="logo-limit-note">A logo covers data cells. QR Studio checks the quiet zone and functional patterns, but no correction level guarantees every scan.</p>}
        {quality?.warnings.some((warning) => warning.includes('logo')) && <p className="inline-alert warning" role="status"><TriangleAlert size={15} aria-hidden="true" />{quality.warnings.find((warning) => warning.includes('logo'))}</p>}
        {!matrix && <p className="logo-limit-note">Enter valid content first to check whether the logo has a clear central area.</p>}
      </section>

      {quality && !quality.valid && design.logo && <div className="inline-alert invalid-logo" role="alert"><TriangleAlert size={15} aria-hidden="true" /><span>{quality.errors.find((error) => error.toLowerCase().includes('logo')) ?? quality.errors[0]}</span></div>}
      <div className="creative-footer"><span><span className="quiet-zone-mark" /> 4 modules stay clear around the code</span><span className="guard-state"><span className={`guard-dot ${quality?.valid ? hasWarnings ? 'warning' : 'valid' : ''}`} />{quality?.valid ? hasWarnings ? 'Valid · review the caution' : 'Design checks passed' : 'Needs a quick adjustment'}</span></div>
    </section>
  )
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

function ShapeOptions({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string; icon: import('react').ReactNode }>; onChange: (value: string) => void }) {
  return <div className="shape-control"><span className="control-label">{label}</span><div className="shape-options" role="group" aria-label={label}>{options.map((option) => <button key={option.value} type="button" className="shape-option" aria-pressed={value === option.value} onClick={() => onChange(option.value)}><span className="shape-preview" aria-hidden="true">{option.icon}</span><span>{option.label}</span></button>)}</div></div>
}
