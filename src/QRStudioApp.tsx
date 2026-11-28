import { useMemo, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { ChevronDown, CircleHelp, FileText, Link2, LockKeyhole, QrCode, ScanLine, ShieldCheck, Sparkles } from 'lucide-react'
import { FadeUp } from './components/amicro/FadeUp'
import { Input } from './components/ui/Input'
import GlareHover from './components/react-bits/GlareHover'
import { createQrArtifact } from './qr/engine'
import { validateTextPayload, validateUrlPayload } from './payloads/validate'

type ContentKind = 'url' | 'text'

const initialUrl = 'https://example.com'

export function QRStudioApp() {
  const [kind, setKind] = useState<ContentKind>('url')
  const [url, setUrl] = useState(initialUrl)
  const [text, setText] = useState('')

  const value = kind === 'url' ? url : text
  const preview = useMemo(() => {
    const validation = kind === 'url' ? validateUrlPayload(value) : validateTextPayload(value)
    if (!validation.valid) return { validation, artifact: null, error: null }
    try {
      return { validation, artifact: createQrArtifact(validation.payload), error: null }
    } catch {
      return { validation, artifact: null, error: 'This content is too long for a QR code. Shorten it and try again.' }
    }
  }, [kind, value])
  const { validation, artifact, error } = preview
  const fieldError = validation.valid ? error : validation.message

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <header className="topbar">
          <a className="brand" href="#main">
            <span className="brand-mark" aria-hidden="true"><BrandMark /></span>
            <span className="brand-name">QR Studio</span>
            <span className="brand-divider" aria-hidden="true" />
            <span className="brand-by">by <strong>Maginova Lab</strong></span>
          </a>
          <div className="privacy-badge"><LockKeyhole size={14} strokeWidth={2.2} aria-hidden="true" /><span>Stays in your browser</span></div>
        </header>

        <main id="main" className="workspace">
          <section className="intro" aria-labelledby="page-title">
            <div className="eyebrow"><span className="eyebrow-dot" /> YOUR IDEAS, IN A SCAN</div>
            <h1 id="page-title">A little code.<br /><span>A lot of possibility.</span></h1>
            <p className="intro-copy">Turn a link or a thought into a QR code, right here on your device.</p>
          </section>

          <div className="editor-grid">
            <FadeUp className="content-panel" yOffset={12} duration={0.42}>
              <div className="panel-kicker"><span>01</span> CONTENT</div>
              <div className="panel-heading-row">
                <div>
                  <h2>What should it open?</h2>
                  <p>Start with a link or a bit of text.</p>
                </div>
                <CircleHelp className="help-icon" size={19} aria-hidden="true" />
              </div>

              <fieldset className="type-fieldset">
                <legend>Content type</legend>
                <div className="type-selector" role="group" aria-label="QR content type">
                  <button className={`type-option ${kind === 'url' ? 'is-selected' : ''}`} type="button" aria-pressed={kind === 'url'} onClick={() => setKind('url')}>
                    {kind === 'url' && <span className="active-glide" aria-hidden="true" />}
                    <Link2 size={17} aria-hidden="true" /> <span>Website URL</span>
                  </button>
                  <button className={`type-option ${kind === 'text' ? 'is-selected' : ''}`} type="button" aria-pressed={kind === 'text'} onClick={() => setKind('text')}>
                    {kind === 'text' && <span className="active-glide" aria-hidden="true" />}
                    <FileText size={16} aria-hidden="true" /> <span>Plain text</span>
                  </button>
                </div>
              </fieldset>

              <div className="field-wrap">
                {kind === 'url' ? (
                  <>
                    <label className="field-label" htmlFor="qr-url">Website address <span>Required</span></label>
                    <Input
                      id="qr-url"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      spellCheck={false}
                      value={url}
                      onChange={(event) => setUrl(event.currentTarget.value)}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? 'field-feedback' : 'url-hint'}
                      placeholder="https://your-website.com"
                      data-testid="url-input"
                    />
                    <p className="field-hint" id="url-hint">Include <code>https://</code> or <code>http://</code>.</p>
                  </>
                ) : (
                  <>
                    <label className="field-label" htmlFor="qr-text">Your text <span>Required</span></label>
                    <textarea
                      id="qr-text"
                      value={text}
                      onChange={(event) => setText(event.currentTarget.value)}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? 'field-feedback' : 'text-hint'}
                      placeholder="Write a note, a short message, or anything worth sharing…"
                      rows={5}
                      data-testid="text-input"
                    />
                    <p className="field-hint" id="text-hint">Line breaks and Unicode are kept as entered.</p>
                  </>
                )}
                {fieldError && <p className="field-error" id="field-feedback" role="alert"><span aria-hidden="true">!</span>{fieldError}</p>}
              </div>

              <div className="local-note"><ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" /><span>Your content is processed locally and is never uploaded.</span></div>
              <div className="coming-soon" aria-label="More content types are planned">
                <span className="coming-soon-label">MORE TYPES SOON</span>
                <span>Email</span><i aria-hidden="true">·</i><span>Phone</span><i aria-hidden="true">·</i><span>Wi-Fi</span><i aria-hidden="true">·</i><span>vCard</span>
              </div>
            </FadeUp>

            <section className="preview-column" aria-label="QR code preview">
              <GlareHover className="preview-card" background="var(--surface)" borderColor="var(--line)" borderRadius="24px" glareColor="#bac5f7" glareOpacity={0.2} glareSize={26} softness={0.8} variant="sheen" rimGlint={false}>
                <div className="preview-card-inner">
                  <div className="preview-topline">
                    <div><div className="panel-kicker"><span>02</span> YOUR PREVIEW</div><h2>Made for the moment.</h2></div>
                    <span className={`preview-status ${artifact ? 'is-ready' : 'is-empty'}`} aria-live="polite">
                      <span className="status-dot" />{artifact ? 'Generated locally' : 'Waiting for content'}
                    </span>
                  </div>

                  <div className={`qr-stage ${artifact ? 'has-qr' : ''}`} data-testid="qr-preview">
                    {artifact ? (
                      <div className="qr-paper">
                        <img className="qr-image" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(artifact.svg)}`} alt="Generated QR code preview" data-testid="qr-image" />
                      </div>
                    ) : (
                      <div className="empty-preview">
                        <span className="empty-mark"><ScanLine size={34} strokeWidth={1.35} aria-hidden="true" /></span>
                        <strong>Your preview will appear here</strong>
                        <span>Enter valid content to make your code.</span>
                      </div>
                    )}
                  </div>

                  <div className="preview-caption">
                    <span><QrCode size={15} aria-hidden="true" /> {artifact ? `Version ${artifact.version} · ${artifact.errorCorrection} correction` : 'A crisp, high-contrast starting point'}</span>
                    <span className="quiet-zone-label">4-module quiet zone</span>
                  </div>
                  {error && <p className="preview-error" role="alert">{error}</p>}
                  <details className="payload-details">
                    <summary>Inspect encoded content <ChevronDown size={14} aria-hidden="true" /></summary>
                    <code>{validation.valid ? validation.payload : 'No valid content yet'}</code>
                  </details>
                </div>
              </GlareHover>

              <section className="design-prep" aria-labelledby="design-prep-title">
                <div className="design-icon"><Sparkles size={17} strokeWidth={1.8} aria-hidden="true" /></div>
                <div className="design-prep-copy">
                  <div className="design-prep-heading"><h2 id="design-prep-title">Make it yours</h2><span>IN THE WORKS</span></div>
                  <p>Color, shape, and logo controls are being shaped around scan quality.</p>
                </div>
              </section>
            </section>
          </div>
          <footer className="page-footer"><span>Made with care by <strong>Maginova Lab</strong></span><span>Static QR codes. No account. No tracking.</span></footer>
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
