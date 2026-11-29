import { buildEmailPayload } from './email'
import { buildPhonePayload } from './phone'
import { buildTextPayload } from './text'
import { buildUrlPayload } from './url'
import type { ContentKind, PayloadBuildResult, PayloadFieldMap, PayloadFieldsByKind } from './types'
import { buildVCardPayload } from './vcard'
import { buildWifiPayload } from './wifi'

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
  switch (kind) {
    case 'url': return buildUrlPayload(fields.url)
    case 'text': return buildTextPayload(fields.text)
    case 'email': return buildEmailPayload(fields.email)
    case 'phone': return buildPhonePayload(fields.phone)
    case 'wifi': return buildWifiPayload(fields.wifi)
    case 'vcard': return buildVCardPayload(fields.vcard)
  }
}
