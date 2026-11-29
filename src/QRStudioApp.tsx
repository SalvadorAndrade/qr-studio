import { useState } from 'react'
import { MotionConfig } from 'motion/react'
import { ArrowDown, LockKeyhole, QrCode, Sparkles } from 'lucide-react'
import { FadeUp } from './components/amicro/FadeUp'
import { ContentPanel } from './components/editor/ContentPanel'
import { CreativePanel } from './components/creative/CreativePanel'
import { PreviewPanel } from './components/preview/PreviewPanel'
import type { QRPreset } from './qr/design'
import { useQrStudio } from './hooks/useQrStudio'

export function QRStudioApp() {
  const studio = useQrStudio()
  const [activePresetId, setActivePresetId] = useState<QRPreset['id'] | null>('classic')

  function updateDesign(patch: Parameters<typeof studio.updateDesign>[0]) {
    setActivePresetId(null)
    studio.updateDesign(patch)
  }

  function applyPreset(preset: QRPreset) {
    const keepLogo = studio.design.logo
    studio.updateDesign({
      ...preset.design,
      logo: keepLogo,
      errorCorrection: keepLogo ? 'H' : preset.design.errorCorrection,
    })
    setActivePresetId(preset.id)
  }

  function resetAppearance() {
    studio.resetDesign()
    setActivePresetId('classic')
  }

  function applyLogo() {
    studio.applyLogo()
    setActivePresetId(null)
  }

  function removeLogo() {
    studio.removeLogo()
    setActivePresetId(null)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <header className="topbar">
          <a className="brand" href="#main">
            <span className="brand-mark" aria-hidden="true"><BrandMark /></span>
            <span className="brand-name">QR Studio</span><span className="brand-divider" aria-hidden="true" />
            <span className="brand-by">by <strong>Maginova Lab</strong></span>
          </a>
          <div className="privacy-badge"><LockKeyhole size={14} strokeWidth={2.2} aria-hidden="true" /><span>Stays in your browser</span></div>
        </header>

        <main id="main" className="workspace">
          <section className="studio-intro" aria-labelledby="page-title">
            <div className="intro-copy-block">
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR IDEAS, IN A SCAN</div>
              <h1 id="page-title">Make something<br className="desktop-break" /> <span>worth sharing.</span></h1>
              <p>Create a QR code for a link, a message, a person — and give it a look of its own.</p>
            </div>
            <div className="intro-art" aria-hidden="true"><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><span className="art-orb"><Sparkles size={25} strokeWidth={1.4} /></span><span className="art-caption">DESIGNED IN THE MOMENT</span></div>
          </section>

          <nav className="mobile-section-nav" aria-label="Jump to editor section">
            <a href="#content-section"><span>01</span> Content <ArrowDown size={13} aria-hidden="true" /></a>
            <a href="#preview-section"><span>02</span> Preview <QrCode size={13} aria-hidden="true" /></a>
            <a href="#design-section"><span>03</span> Style <Sparkles size={13} aria-hidden="true" /></a>
          </nav>

          <div className="editor-grid">
            <FadeUp className="editor-zone content-zone" yOffset={12} duration={0.42}>
              <ContentPanel kind={studio.kind} fields={studio.fieldsByKind} errors={studio.fieldErrors} onSelectKind={studio.selectKind} onUpdateFields={studio.updateFields} />
            </FadeUp>

            <FadeUp className="editor-zone preview-zone" yOffset={12} delay={0.06} duration={0.46}>
              <PreviewPanel kind={studio.kind} payloadResult={studio.payloadResult} payload={studio.payload} matrix={studio.matrix} svg={studio.preview.svg} error={studio.preview.error ?? null} quality={studio.quality} design={studio.design} />
            </FadeUp>

            <FadeUp className="editor-zone creative-zone" yOffset={12} delay={0.1} duration={0.5}>
              <CreativePanel
                design={studio.design}
                matrix={studio.matrix}
                quality={studio.quality}
                logoCandidate={studio.logoCandidate}
                logoError={studio.logoError}
                activePresetId={activePresetId}
                onUpdateDesign={updateDesign}
                onApplyPreset={applyPreset}
                onChooseLogo={(file) => { setActivePresetId(null); void studio.chooseLogo(file) }}
                onApplyLogo={applyLogo}
                onCancelLogoCandidate={studio.cancelLogoCandidate}
                onRemoveLogo={removeLogo}
                onReset={resetAppearance}
              />
            </FadeUp>
          </div>

          <footer className="page-footer"><span>Made with care by <strong>Maginova Lab</strong></span><span>Static QR codes. No account. No tracking.</span><a href="#main">Back to top <ArrowDown size={12} aria-hidden="true" /></a></footer>
        </main>
      </div>
    </MotionConfig>
  )
}

function BrandMark() {
  return <svg viewBox="0 0 32 32" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4z" fill="currentColor" />
    <path d="M19 19h3v3h-3zM25 19h3v3h-3zM19 25h3v3h-3zM25 25h3v3h-3z" fill="currentColor" />
    <path d="M8 8h2v2H8zM22 8h2v2h-2zM8 22h2v2H8z" fill="var(--surface)" />
  </svg>
}
