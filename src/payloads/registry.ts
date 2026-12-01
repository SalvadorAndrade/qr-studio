import { buildEmailPayload } from './email'
import { buildPhonePayload } from './phone'
import { buildTextPayload } from './text'
import { buildUrlPayload } from './url'
import type { ContentKind, PayloadBuildResult, PayloadFieldMap, PayloadFieldsByKind } from './types'
import { buildVCardPayload } from './vcard'
import { buildWifiPayload } from './wifi'
import { utf8Length } from './shared'

/**
 * qrcode@1.5.4 was measured up to version 40. Its largest automatic-mode
 * payload is 7,089 ASCII digits at correction L; no QR mode can carry more
 * UTF-16 code units or UTF-8 bytes than that bound. Per-ECC/mode capacities
 * are verified separately in engine tests; the encoder remains authoritative.
 */
export const MAX_QR_INPUT_SIZE = 7_089

const capacityField: Record<ContentKind, string> = {
  url: 'url',
  text: 'text',
  email: 'body',
  phone: 'phone',
  wifi: 'ssid',
  vcard: 'fullName',
}

function inputStrings(kind: ContentKind, fields: PayloadFieldMap): string[] {
  switch (kind) {
    case 'url': return [fields.url.url]
    case 'text': return [fields.text.text]
    case 'email': return [fields.email.recipient, fields.email.subject, fields.email.body]
    case 'phone': return [fields.phone.phone]
    case 'wifi': return [fields.wifi.ssid, ...(fields.wifi.security === 'WPA' ? [fields.wifi.password] : [])]
    case 'vcard': return Object.values(fields.vcard)
  }
}

function capacityErrorField(kind: ContentKind, fields: PayloadFieldMap): string {
  switch (kind) {
    case 'email': return fields.email.body.length >= fields.email.subject.length ? 'body' : 'subject'
    case 'wifi': return fields.wifi.security === 'WPA' && fields.wifi.password.length > fields.wifi.ssid.length ? 'password' : 'ssid'
    case 'vcard': {
      const longest = Object.entries(fields.vcard).reduce((current, entry) => entry[1].length > current[1].length ? entry : current)
      return longest[0]
    }
    default: return capacityField[kind]
  }
}

function capacityFailure(kind: ContentKind, fields: PayloadFieldMap): PayloadBuildResult {
  return { valid: false, errors: { [capacityErrorField(kind, fields)]: 'This content exceeds the largest QR payload limit. Shorten it and review the preview.' } }
}

interface PayloadDefinition<K extends ContentKind> {
  kind: K
  label: string
  build: (fields: PayloadFieldsByKind[K]) => PayloadBuildResult
}

export const payloadRegistry = {
  url: { kind: 'url', label: 'Website URL', build: buildUrlPayload },
  text: { kind: 'text', label: 'Plain text', build: buildTextPayload },
  email: { kind: 'email', label: 'Email', build: buildEmailPayload },
  phone: { kind: 'phone', label: 'Phone', build: buildPhonePayload },
  wifi: { kind: 'wifi', label: 'Wi-Fi', build: buildWifiPayload },
  vcard: { kind: 'vcard', label: 'vCard', build: buildVCardPayload },
} satisfies { [K in ContentKind]: PayloadDefinition<K> }

export const payloadDefinitions = [
  payloadRegistry.url,
  payloadRegistry.text,
  payloadRegistry.email,
  payloadRegistry.phone,
  payloadRegistry.wifi,
  payloadRegistry.vcard,
] as const

export function buildPayload(kind: ContentKind, fields: PayloadFieldMap): PayloadBuildResult {
  const inputs = inputStrings(kind, fields)
  const inputCodeUnits = inputs.reduce((total, value) => total + value.length, 0)
  // Check string lengths before UTF-8 allocation, escaping, or vCard folding.
  if (inputCodeUnits > MAX_QR_INPUT_SIZE) return capacityFailure(kind, fields)
  if (inputs.reduce((total, value) => total + utf8Length(value), 0) > MAX_QR_INPUT_SIZE) return capacityFailure(kind, fields)

  let result: PayloadBuildResult
  switch (kind) {
    case 'url': result = buildUrlPayload(fields.url); break
    case 'text': result = buildTextPayload(fields.text); break
    case 'email': result = buildEmailPayload(fields.email); break
    case 'phone': result = buildPhonePayload(fields.phone); break
    case 'wifi': result = buildWifiPayload(fields.wifi); break
    case 'vcard': result = buildVCardPayload(fields.vcard); break
  }
  if (!result.valid) return result

  // Serializers can expand reserved bytes (for example, RFC 6068 percent escapes).
  // Keep that work bounded too, and let qrcode decide the ECC-specific capacity.
  if (result.payload.length > MAX_QR_INPUT_SIZE || utf8Length(result.payload) > MAX_QR_INPUT_SIZE) {
    return capacityFailure(kind, fields)
  }
  return result
}
