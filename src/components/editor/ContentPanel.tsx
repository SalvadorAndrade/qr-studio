import { useEffect, useState, type ReactNode } from 'react'
import { ContactRound, Eye, EyeOff, FileText, Link2, Mail, Phone, ShieldCheck, Wifi } from 'lucide-react'
import { Input } from '../ui/Input'
import { payloadDefinitions } from '../../payloads/registry'
import type { ContentKind, FieldErrors, PayloadFieldMap, PayloadFieldsByKind } from '../../payloads/types'

const kindIcons = {
  url: Link2,
  text: FileText,
  email: Mail,
  phone: Phone,
  wifi: Wifi,
  vcard: ContactRound,
} satisfies Record<ContentKind, typeof Link2>

interface ContentPanelProps {
  kind: ContentKind
  fields: PayloadFieldMap
  errors: FieldErrors
  onSelectKind: (kind: ContentKind) => void
  onUpdateFields: <K extends ContentKind>(kind: K, patch: Partial<PayloadFieldsByKind[K]>) => void
}

export function ContentPanel({ kind, fields, errors, onSelectKind, onUpdateFields }: ContentPanelProps) {
  const [passwordVisible, setPasswordVisible] = useState(false)

  useEffect(() => setPasswordVisible(false), [kind, fields.wifi.security])

  return (
    <section className="content-panel workbench-panel" id="content-section" aria-labelledby="content-title">
      <div className="panel-kicker"><span>01</span> CONTENT</div>
      <div className="panel-heading-row">
        <div>
          <h2 id="content-title">What are you sharing?</h2>
          <p>Pick a format. Your details stay right here.</p>
        </div>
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
                onClick={() => onSelectKind(type)}
              >
                {kind === type && <span className="active-glide" aria-hidden="true" />}
                <Icon size={15} aria-hidden="true" /><span>{label}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="form-fields">
        {kind === 'url' && (
          <Field id="qr-url" label="Website address" required error={errors.url} hint="Include http:// or https://.">
            <Input id="qr-url" type="url" inputMode="url" autoComplete="url" spellCheck={false} required value={fields.url.url} onChange={(event) => onUpdateFields('url', { url: event.currentTarget.value })} aria-invalid={Boolean(errors.url)} aria-describedby={errors.url ? 'qr-url-error' : 'qr-url-hint'} placeholder="https://your-website.com" data-testid="url-input" />
          </Field>
        )}

        {kind === 'text' && (
          <Field id="qr-text" label="Your text" required error={errors.text} hint="Line breaks and Unicode stay as entered.">
            <textarea id="qr-text" required value={fields.text.text} onChange={(event) => onUpdateFields('text', { text: event.currentTarget.value })} aria-invalid={Boolean(errors.text)} aria-describedby={errors.text ? 'qr-text-error' : 'qr-text-hint'} placeholder="Write a note, a short message, or anything worth sharing…" rows={4} data-testid="text-input" />
          </Field>
        )}

        {kind === 'email' && (
          <>
            <Field id="qr-email-recipient" label="To" required error={errors.recipient} hint="One address, such as hello@example.com.">
              <Input id="qr-email-recipient" type="email" autoComplete="email" required value={fields.email.recipient} onChange={(event) => onUpdateFields('email', { recipient: event.currentTarget.value })} aria-invalid={Boolean(errors.recipient)} aria-describedby={errors.recipient ? 'qr-email-recipient-error' : 'qr-email-recipient-hint'} placeholder="hello@example.com" data-testid="email-recipient" />
            </Field>
            <Field id="qr-email-subject" label="Subject" error={errors.subject} hint="Optional. Keep it to one line.">
              <Input id="qr-email-subject" value={fields.email.subject} onChange={(event) => onUpdateFields('email', { subject: event.currentTarget.value })} aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? 'qr-email-subject-error' : 'qr-email-subject-hint'} placeholder="A note for your recipient" data-testid="email-subject" />
            </Field>
            <Field id="qr-email-body" label="Message" error={errors.body} hint="Optional. Line breaks are preserved.">
              <textarea id="qr-email-body" value={fields.email.body} onChange={(event) => onUpdateFields('email', { body: event.currentTarget.value })} aria-invalid={Boolean(errors.body)} aria-describedby={errors.body ? 'qr-email-body-error' : 'qr-email-body-hint'} placeholder="Add a short message…" rows={3} data-testid="email-body" />
            </Field>
          </>
        )}

        {kind === 'phone' && (
          <Field id="qr-phone" label="Phone number" required error={errors.phone} hint="International format, for example +14155550123.">
            <Input id="qr-phone" type="tel" inputMode="tel" autoComplete="tel" required value={fields.phone.phone} onChange={(event) => onUpdateFields('phone', { phone: event.currentTarget.value })} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'qr-phone-error' : 'qr-phone-hint'} placeholder="+14155550123" data-testid="phone-input" />
          </Field>
        )}

        {kind === 'wifi' && (
          <>
            <Field id="qr-wifi-ssid" label="Network name (SSID)" required error={errors.ssid} hint="Up to 32 UTF-8 bytes.">
              <Input id="qr-wifi-ssid" autoComplete="off" required value={fields.wifi.ssid} onChange={(event) => onUpdateFields('wifi', { ssid: event.currentTarget.value })} aria-invalid={Boolean(errors.ssid)} aria-describedby={errors.ssid ? 'qr-wifi-ssid-error' : 'qr-wifi-ssid-hint'} placeholder="Your network name" data-testid="wifi-ssid" />
            </Field>
            <Field id="qr-wifi-security" label="Security" hint="Enterprise and WEP networks are not supported.">
              <select id="qr-wifi-security" className="studio-input" value={fields.wifi.security} onChange={(event) => { setPasswordVisible(false); onUpdateFields('wifi', { security: event.currentTarget.value as 'WPA' | 'nopass' }) }} data-testid="wifi-security">
                <option value="WPA">WPA / WPA2 Personal</option>
                <option value="nopass">Open network</option>
              </select>
            </Field>
            {fields.wifi.security === 'WPA' && (
              <Field id="qr-wifi-password" label="Network password" required error={errors.password} hint="Hidden by default. It stays on this device.">
                <div className="password-control">
                  <Input id="qr-wifi-password" type={passwordVisible ? 'text' : 'password'} autoComplete="off" required value={fields.wifi.password} onChange={(event) => onUpdateFields('wifi', { password: event.currentTarget.value })} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'qr-wifi-password-error' : 'qr-wifi-password-hint'} placeholder="Enter network password" data-testid="wifi-password" />
                  <button className="password-toggle" type="button" aria-label={passwordVisible ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible((visible) => !visible)}>{passwordVisible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}</button>
                </div>
              </Field>
            )}
            <label className="checkbox-field" htmlFor="qr-wifi-hidden">
              <input id="qr-wifi-hidden" type="checkbox" checked={fields.wifi.hidden} onChange={(event) => onUpdateFields('wifi', { hidden: event.currentTarget.checked })} data-testid="wifi-hidden" />
              <span className="checkbox-indicator" aria-hidden="true" />
              <span>Hidden network</span>
            </label>
          </>
        )}

        {kind === 'vcard' && (
          <>
            <Field id="qr-vcard-full-name" label="Full name" required error={errors.fullName} hint="Shown as the contact’s display name.">
              <Input id="qr-vcard-full-name" autoComplete="name" required value={fields.vcard.fullName} onChange={(event) => onUpdateFields('vcard', { fullName: event.currentTarget.value })} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'qr-vcard-full-name-error' : 'qr-vcard-full-name-hint'} placeholder="Ada Lovelace" data-testid="vcard-full-name" />
            </Field>
            <div className="field-pair">
              <Field id="qr-vcard-first-name" label="First name" error={errors.firstName}>
                <Input id="qr-vcard-first-name" autoComplete="given-name" value={fields.vcard.firstName} onChange={(event) => onUpdateFields('vcard', { firstName: event.currentTarget.value })} aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? 'qr-vcard-first-name-error' : undefined} placeholder="Ada" data-testid="vcard-first-name" />
              </Field>
              <Field id="qr-vcard-last-name" label="Last name" error={errors.lastName}>
                <Input id="qr-vcard-last-name" autoComplete="family-name" value={fields.vcard.lastName} onChange={(event) => onUpdateFields('vcard', { lastName: event.currentTarget.value })} aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? 'qr-vcard-last-name-error' : undefined} placeholder="Lovelace" data-testid="vcard-last-name" />
              </Field>
            </div>
            <Field id="qr-vcard-organization" label="Organization" error={errors.organization}>
              <Input id="qr-vcard-organization" autoComplete="organization" value={fields.vcard.organization} onChange={(event) => onUpdateFields('vcard', { organization: event.currentTarget.value })} aria-invalid={Boolean(errors.organization)} aria-describedby={errors.organization ? 'qr-vcard-organization-error' : undefined} placeholder="Company or team" data-testid="vcard-organization" />
            </Field>
            <Field id="qr-vcard-phone" label="Phone" error={errors.phone} hint="Optional. Common phone punctuation is supported.">
              <Input id="qr-vcard-phone" type="tel" autoComplete="tel" value={fields.vcard.phone} onChange={(event) => onUpdateFields('vcard', { phone: event.currentTarget.value })} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'qr-vcard-phone-error' : 'qr-vcard-phone-hint'} placeholder="+1 415 555 0123" data-testid="vcard-phone" />
            </Field>
            <Field id="qr-vcard-email" label="Email" error={errors.email}>
              <Input id="qr-vcard-email" type="email" autoComplete="email" value={fields.vcard.email} onChange={(event) => onUpdateFields('vcard', { email: event.currentTarget.value })} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'qr-vcard-email-error' : undefined} placeholder="ada@example.com" data-testid="vcard-email" />
            </Field>
            <Field id="qr-vcard-url" label="Website" error={errors.url}>
              <Input id="qr-vcard-url" type="url" inputMode="url" autoComplete="url" value={fields.vcard.url} onChange={(event) => onUpdateFields('vcard', { url: event.currentTarget.value })} aria-invalid={Boolean(errors.url)} aria-describedby={errors.url ? 'qr-vcard-url-error' : undefined} placeholder="https://example.com" data-testid="vcard-url" />
            </Field>
          </>
        )}
      </div>

      <div className="local-note"><ShieldCheck size={15} aria-hidden="true" /><span>Your content is processed locally and is never uploaded.</span></div>
    </section>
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
