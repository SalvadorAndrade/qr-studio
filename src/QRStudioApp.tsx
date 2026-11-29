import { useMemo, useRef, useState, type ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import { ChevronDown, CircleHelp, ContactRound, FileText, Link2, LockKeyhole, Mail, Phone, QrCode, ScanLine, ShieldCheck, Sparkles, Wifi } from 'lucide-react'
import { FadeUp } from './components/amicro/FadeUp'
import { Input } from './components/ui/Input'
import GlareHover from './components/react-bits/GlareHover'
import { buildPayload, payloadDefinitions } from './payloads/registry'
import { createInitialPayloadFields, type ContentKind, type FieldErrors, type PayloadFieldMap, type PayloadFieldsByKind } from './payloads/types'
import { createQrArtifact } from './qr/engine'

const kindIcons = {
  url: Link2,
  text: FileText,
  email: Mail,
  phone: Phone,
  wifi: Wifi,
  vcard: ContactRound,
} satisfies Record<ContentKind, typeof Link2>

export function QRStudioApp() {
  const [kind, setKind] = useState<ContentKind>('url')
  const [fieldsByKind, setFieldsByKind] = useState<PayloadFieldMap>(createInitialPayloadFields)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [sensitivePayloadRevealed, setSensitivePayloadRevealed] = useState(false)
  const payloadInspectorRef = useRef<HTMLDetailsElement>(null)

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
  const preview = useMemo(() => {
    if (!payloadResult?.valid) return { artifact: null, error: payloadEvaluation.serializationError }
    try {
      return { artifact: createQrArtifact(payloadResult.payload), error: null }
    } catch {
      return { artifact: null, error: 'This content is too long for a QR code. Shorten it and try again.' }
    }
  }, [payloadEvaluation])
  const errors: FieldErrors = payloadResult && !payloadResult.valid ? payloadResult.errors : {}
  const fieldError = Object.values(errors)[0] ?? preview.error
  const sensitiveKind = kind === 'email' || kind === 'phone' || kind === 'wifi' || kind === 'vcard'

  function closePayloadInspector() {
    if (payloadInspectorRef.current) payloadInspectorRef.current.open = false
  }

  function updateFields<K extends ContentKind>(target: K, patch: Partial<PayloadFieldsByKind[K]>) {
    closePayloadInspector()
    setSensitivePayloadRevealed(false)
    setFieldsByKind((current) => ({
      ...current,
      [target]: { ...current[target], ...patch },
    }) as PayloadFieldMap)
  }

  function selectKind(next: ContentKind) {
    closePayloadInspector()
    setKind(next)
    setPasswordVisible(false)
    setSensitivePayloadRevealed(false)
  }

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
            <p className="intro-copy">Make a QR for a link, a message, a contact, and more — privately on your device.</p>
          </section>

          <div className="editor-grid">
            <FadeUp className="content-panel" yOffset={12} duration={0.42}>
              <div className="panel-kicker"><span>01</span> CONTENT</div>
              <div className="panel-heading-row">
                <div>
                  <h2>What are you sharing?</h2>
                  <p>Choose a format, then fill in the details.</p>
                </div>
                <CircleHelp className="help-icon" size={19} aria-hidden="true" />
              </div>

              <fieldset className="type-fieldset">
                <legend>Content type</legend>
                <div className="type-selector" role="group" aria-label="QR content type">
                  {payloadDefinitions.map(({ kind: type, label }) => {
                    const Icon = kindIcons[type]
                    return (
                      <button
                        key={type}
                        className={`type-option ${kind === type ? 'is-selected' : ''}`}
                        type="button"
                        aria-pressed={kind === type}
                        data-testid={`type-${type}`}
                        onClick={() => selectKind(type)}
                      >
                        {kind === type && <span className="active-glide" aria-hidden="true" />}
                        <Icon size={16} aria-hidden="true" /> <span>{label}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <div className="form-fields">
                {kind === 'url' && (
                  <Field id="qr-url" label="Website address" required error={errors.url} hint="Include http:// or https://.">
                    <Input id="qr-url" type="url" inputMode="url" autoComplete="url" spellCheck={false} required value={fieldsByKind.url.url} onChange={(event) => updateFields('url', { url: event.currentTarget.value })} aria-invalid={Boolean(errors.url)} aria-describedby={errors.url ? 'qr-url-error' : 'qr-url-hint'} placeholder="https://your-website.com" data-testid="url-input" />
                  </Field>
                )}

                {kind === 'text' && (
                  <Field id="qr-text" label="Your text" required error={errors.text} hint="Line breaks and Unicode stay as entered.">
                    <textarea id="qr-text" required value={fieldsByKind.text.text} onChange={(event) => updateFields('text', { text: event.currentTarget.value })} aria-invalid={Boolean(errors.text)} aria-describedby={errors.text ? 'qr-text-error' : 'qr-text-hint'} placeholder="Write a note, a short message, or anything worth sharing…" rows={4} data-testid="text-input" />
                  </Field>
                )}

                {kind === 'email' && (
                  <>
                    <Field id="qr-email-recipient" label="To" required error={errors.recipient} hint="One address, such as hello@example.com.">
                      <Input id="qr-email-recipient" type="email" autoComplete="email" required value={fieldsByKind.email.recipient} onChange={(event) => updateFields('email', { recipient: event.currentTarget.value })} aria-invalid={Boolean(errors.recipient)} aria-describedby={errors.recipient ? 'qr-email-recipient-error' : 'qr-email-recipient-hint'} placeholder="hello@example.com" data-testid="email-recipient" />
                    </Field>
                    <Field id="qr-email-subject" label="Subject" error={errors.subject} hint="Optional. Keep it to one line.">
                      <Input id="qr-email-subject" value={fieldsByKind.email.subject} onChange={(event) => updateFields('email', { subject: event.currentTarget.value })} aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? 'qr-email-subject-error' : 'qr-email-subject-hint'} placeholder="A note for your recipient" data-testid="email-subject" />
                    </Field>
                    <Field id="qr-email-body" label="Message" error={errors.body} hint="Optional. Line breaks are preserved.">
                      <textarea id="qr-email-body" value={fieldsByKind.email.body} onChange={(event) => updateFields('email', { body: event.currentTarget.value })} aria-invalid={Boolean(errors.body)} aria-describedby={errors.body ? 'qr-email-body-error' : 'qr-email-body-hint'} placeholder="Add a short message…" rows={3} data-testid="email-body" />
                    </Field>
                  </>
                )}

                {kind === 'phone' && (
                  <Field id="qr-phone" label="Phone number" required error={errors.phone} hint="International format only, for example +14155550123.">
                    <Input id="qr-phone" type="tel" inputMode="tel" autoComplete="tel" required value={fieldsByKind.phone.phone} onChange={(event) => updateFields('phone', { phone: event.currentTarget.value })} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'qr-phone-error' : 'qr-phone-hint'} placeholder="+14155550123" data-testid="phone-input" />
                  </Field>
                )}

                {kind === 'wifi' && (
                  <>
                    <Field id="qr-wifi-ssid" label="Network name (SSID)" required error={errors.ssid} hint="Up to 32 UTF-8 bytes.">
                      <Input id="qr-wifi-ssid" autoComplete="off" required value={fieldsByKind.wifi.ssid} onChange={(event) => updateFields('wifi', { ssid: event.currentTarget.value })} aria-invalid={Boolean(errors.ssid)} aria-describedby={errors.ssid ? 'qr-wifi-ssid-error' : 'qr-wifi-ssid-hint'} placeholder="Your network name" data-testid="wifi-ssid" />
                    </Field>
                    <div className="field-wrap">
                      <label className="field-label" htmlFor="qr-wifi-security">Security</label>
                      <select id="qr-wifi-security" className="studio-input" value={fieldsByKind.wifi.security} onChange={(event) => {
                        setPasswordVisible(false)
                        updateFields('wifi', { security: event.currentTarget.value as 'WPA' | 'nopass' })
                      }} data-testid="wifi-security">
                        <option value="WPA">WPA / WPA2 Personal</option>
                        <option value="nopass">Open network</option>
                      </select>
                      <p className="field-hint" id="qr-wifi-security-hint">Enterprise and WEP networks are not supported.</p>
                    </div>
                    {fieldsByKind.wifi.security === 'WPA' && (
                      <Field id="qr-wifi-password" label="Network password" required error={errors.password} hint="Hidden by default. It stays on this device.">
                        <div className="password-control">
                          <Input id="qr-wifi-password" type={passwordVisible ? 'text' : 'password'} autoComplete="off" required value={fieldsByKind.wifi.password} onChange={(event) => updateFields('wifi', { password: event.currentTarget.value })} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'qr-wifi-password-error' : 'qr-wifi-password-hint'} placeholder="Enter network password" data-testid="wifi-password" />
                          <button className="password-toggle" type="button" aria-label={passwordVisible ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible((visible) => !visible)}>{passwordVisible ? 'Hide' : 'Show'}</button>
                        </div>
                      </Field>
                    )}
                    <label className="checkbox-field" htmlFor="qr-wifi-hidden">
                      <input id="qr-wifi-hidden" type="checkbox" checked={fieldsByKind.wifi.hidden} onChange={(event) => updateFields('wifi', { hidden: event.currentTarget.checked })} data-testid="wifi-hidden" />
                      <span className="checkbox-indicator" aria-hidden="true" />
                      <span>Hidden network</span>
                    </label>
                  </>
                )}

                {kind === 'vcard' && (
                  <>
                    <Field id="qr-vcard-full-name" label="Full name" required error={errors.fullName} hint="Shown as the contact’s display name.">
                      <Input id="qr-vcard-full-name" autoComplete="name" required value={fieldsByKind.vcard.fullName} onChange={(event) => updateFields('vcard', { fullName: event.currentTarget.value })} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'qr-vcard-full-name-error' : 'qr-vcard-full-name-hint'} placeholder="Ada Lovelace" data-testid="vcard-full-name" />
                    </Field>
                    <div className="field-pair">
                      <Field id="qr-vcard-first-name" label="First name" error={errors.firstName}>
                        <Input id="qr-vcard-first-name" autoComplete="given-name" value={fieldsByKind.vcard.firstName} onChange={(event) => updateFields('vcard', { firstName: event.currentTarget.value })} aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? 'qr-vcard-first-name-error' : undefined} placeholder="Ada" data-testid="vcard-first-name" />
                      </Field>
                      <Field id="qr-vcard-last-name" label="Last name" error={errors.lastName}>
                        <Input id="qr-vcard-last-name" autoComplete="family-name" value={fieldsByKind.vcard.lastName} onChange={(event) => updateFields('vcard', { lastName: event.currentTarget.value })} aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? 'qr-vcard-last-name-error' : undefined} placeholder="Lovelace" data-testid="vcard-last-name" />
                      </Field>
                    </div>
                    <Field id="qr-vcard-organization" label="Organization" error={errors.organization}>
                      <Input id="qr-vcard-organization" autoComplete="organization" value={fieldsByKind.vcard.organization} onChange={(event) => updateFields('vcard', { organization: event.currentTarget.value })} aria-invalid={Boolean(errors.organization)} aria-describedby={errors.organization ? 'qr-vcard-organization-error' : undefined} placeholder="Company or team" data-testid="vcard-organization" />
                    </Field>
                    <Field id="qr-vcard-phone" label="Phone" error={errors.phone} hint="Optional. Common phone punctuation is supported.">
                      <Input id="qr-vcard-phone" type="tel" autoComplete="tel" value={fieldsByKind.vcard.phone} onChange={(event) => updateFields('vcard', { phone: event.currentTarget.value })} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'qr-vcard-phone-error' : 'qr-vcard-phone-hint'} placeholder="+1 415 555 0123" data-testid="vcard-phone" />
                    </Field>
                    <Field id="qr-vcard-email" label="Email" error={errors.email}>
                      <Input id="qr-vcard-email" type="email" autoComplete="email" value={fieldsByKind.vcard.email} onChange={(event) => updateFields('vcard', { email: event.currentTarget.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'qr-vcard-email-error' : undefined} placeholder="ada@example.com" data-testid="vcard-email" />
                    </Field>
                    <Field id="qr-vcard-url" label="Website" error={errors.url}>
                      <Input id="qr-vcard-url" type="url" inputMode="url" autoComplete="url" value={fieldsByKind.vcard.url} onChange={(event) => updateFields('vcard', { url: event.currentTarget.value })} aria-invalid={Boolean(errors.url)} aria-describedby={errors.url ? 'qr-vcard-url-error' : undefined} placeholder="https://example.com" data-testid="vcard-url" />
                    </Field>
                  </>
                )}
              </div>

              <div className="local-note"><ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" /><span>Your content is processed locally and is never uploaded.</span></div>
            </FadeUp>

            <section className="preview-column" aria-label="QR code preview">
              <GlareHover className="preview-card" background="var(--surface)" borderColor="var(--line)" borderRadius="24px" glareColor="#bac5f7" glareOpacity={0.2} glareSize={26} softness={0.8} variant="sheen" rimGlint={false}>
                <div className="preview-card-inner">
                  <div className="preview-topline">
                    <div><div className="panel-kicker"><span>02</span> YOUR PREVIEW</div><h2>Made for the moment.</h2></div>
                    <span className={`preview-status ${preview.artifact ? 'is-ready' : 'is-empty'}`} aria-live="polite">
                      <span className="status-dot" />{preview.artifact ? 'Generated locally' : 'Waiting for content'}
                    </span>
                  </div>

                  <div className={`qr-stage ${preview.artifact ? 'has-qr' : ''}`} data-testid="qr-preview" aria-label={preview.artifact ? 'Generated QR code preview' : 'QR preview is empty'}>
                    {preview.artifact ? (
                      <div className="qr-paper">
                        <img className="qr-image" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.artifact.svg)}`} alt="Generated QR code preview" data-testid="qr-image" />
                      </div>
                    ) : (
                      <div className="empty-preview">
                        <span className="empty-mark"><ScanLine size={34} strokeWidth={1.35} aria-hidden="true" /></span>
                        <strong>{fieldError ? 'Update your content to continue' : 'Your preview will appear here'}</strong>
                        <span>{fieldError ? 'The previous QR is cleared while an error is present.' : 'Enter valid content to make your code.'}</span>
                      </div>
                    )}
                  </div>

                  <div className="preview-caption">
                    <span><QrCode size={15} aria-hidden="true" /> {preview.artifact ? `Version ${preview.artifact.version} · ${preview.artifact.errorCorrection} correction` : 'A crisp, high-contrast starting point'}</span>
                    <span className="quiet-zone-label">4-module quiet zone</span>
                  </div>
                  {preview.error && <p className="preview-error" role="alert">{preview.error}</p>}
                  <details ref={payloadInspectorRef} className="payload-details" data-testid="payload-details">
                    <summary>Inspect encoded content <ChevronDown size={14} aria-hidden="true" /></summary>
                    {payloadResult?.valid ? (
                      sensitiveKind ? (
                        sensitivePayloadRevealed ? (
                          <>
                            <p className="sensitive-note"><LockKeyhole size={13} aria-hidden="true" /> This payload can contain private contact or network information.</p>
                            <button className="reveal-payload" type="button" onClick={() => setSensitivePayloadRevealed(false)}>Hide sensitive payload</button>
                            <code data-testid="encoded-payload">{payloadResult.payload}</code>
                          </>
                        ) : (
                          <>
                            <p className="sensitive-note"><LockKeyhole size={13} aria-hidden="true" /> The encoded content can contain private information.</p>
                            <button className="reveal-payload" type="button" onClick={() => setSensitivePayloadRevealed(true)}>Reveal sensitive payload</button>
                          </>
                        )
                      ) : <code data-testid="encoded-payload">{payloadResult.payload}</code>
                    ) : <code>No valid content yet</code>}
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

interface FieldProps {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}

function Field({ id, label, required = false, error, hint, children }: FieldProps) {
  return (
    <div className="field-wrap">
      <label className="field-label" htmlFor={id}>{label}{required && <span>Required</span>}</label>
      {children}
      {hint && !error && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`} role="alert"><span aria-hidden="true">!</span>{error}</p>}
    </div>
  )
}

function BrandMark() {
  return <svg viewBox="0 0 32 32" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4z" fill="currentColor" />
    <path d="M19 19h3v3h-3zM25 19h3v3h-3zM19 25h3v3h-3zM25 25h3v3h-3z" fill="currentColor" />
    <path d="M8 8h2v2H8zM22 8h2v2h-2zM8 22h2v2H8z" fill="var(--surface)" />
  </svg>
}
