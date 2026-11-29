import { useMemo } from 'react'
import { Check } from 'lucide-react'
import { encodeMatrix, renderSvg } from '../../qr/engine'
import { QR_PRESETS, type QRPreset } from '../../qr/design'

const PRESET_FIXTURE = 'QR Studio · Maginova Lab'

interface PresetGalleryProps {
  activeId: QRPreset['id'] | null
  onApply: (preset: QRPreset) => void
}

export function PresetGallery({ activeId, onApply }: PresetGalleryProps) {
  const thumbnails = useMemo(() => {
    const matrix = encodeMatrix(PRESET_FIXTURE, 'Q')
    return QR_PRESETS.map((preset) => ({
      id: preset.id,
      svg: renderSvg(matrix, { ...preset.design, errorCorrection: 'Q', logo: null }),
    }))
  }, [])

  return (
    <section className="creative-section preset-section" aria-labelledby="presets-title">
      <div className="creative-section-heading">
        <div><span className="section-eyebrow">START WITH A MOOD</span><h3 id="presets-title">Six considered looks</h3></div>
        <span className="preset-count">06</span>
      </div>
      <div className="preset-grid">
        {QR_PRESETS.map((preset) => {
          const thumbnail = thumbnails.find((item) => item.id === preset.id)
          return (
              <button key={preset.id} className={`preset-card ${activeId === preset.id ? 'is-active' : ''}`} type="button" onClick={() => onApply(preset)} aria-pressed={activeId === preset.id} data-testid={`preset-${preset.id}`} title={`Apply ${preset.name} preset`}>
              <span className="preset-art"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(thumbnail?.svg ?? '')}`} alt="" aria-hidden="true" />{activeId === preset.id && <span className="preset-check"><Check size={12} aria-hidden="true" /></span>}</span>
              <span className="preset-name">{preset.name}</span>
              <span className="preset-description">{preset.descriptor}</span>
            </button>
          )
        })}
      </div>
      <p className="preset-footnote">Real previews from a fixed sample. Your content and logo stay untouched.</p>
    </section>
  )
}
