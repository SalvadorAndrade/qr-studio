export const CONTENT_KINDS = ['url', 'text', 'email', 'phone', 'wifi', 'vcard'] as const

export type ContentKind = (typeof CONTENT_KINDS)[number]

export interface UrlFields { url: string }
export interface TextFields { text: string }
export interface EmailFields { recipient: string; subject: string; body: string }
export interface PhoneFields { phone: string }
export interface WifiFields { ssid: string; security: 'WPA' | 'nopass'; password: string; hidden: boolean }
export interface VCardFields {
  fullName: string
  firstName: string
  lastName: string
  organization: string
  phone: string
  email: string
  url: string
}

export interface PayloadFieldsByKind {
  url: UrlFields
  text: TextFields
  email: EmailFields
  phone: PhoneFields
  wifi: WifiFields
  vcard: VCardFields
}

export type PayloadFieldMap = { [K in ContentKind]: PayloadFieldsByKind[K] }
export type FieldErrors = Record<string, string>
export type PayloadBuildResult =
  | { valid: true; payload: string }
  | { valid: false; errors: FieldErrors }

export function createInitialPayloadFields(): PayloadFieldMap {
  return {
    url: { url: 'https://example.com' },
    text: { text: '' },
    email: { recipient: '', subject: '', body: '' },
    phone: { phone: '' },
    wifi: { ssid: '', security: 'WPA', password: '', hidden: false },
    vcard: { fullName: '', firstName: '', lastName: '', organization: '', phone: '', email: '', url: '' },
  }
}
