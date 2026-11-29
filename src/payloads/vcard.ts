import { failure, hasForbiddenControl, hasMalformedUnicode, isValidEmailAddress, success } from './shared'
import { buildUrlPayload } from './url'
import type { PayloadBuildResult, VCardFields } from './types'

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/gu, '\\\\')
    .replace(/,/gu, '\\,')
    .replace(/;/gu, '\\;')
    .replace(/\r\n|\r|\n/gu, '\\n')
}

function foldLine(line: string): string {
  const encoder = new TextEncoder()
  let output = ''
  let current = ''
  let currentBytes = 0

  for (const character of line) {
    const characterBytes = encoder.encode(character).length
    if (currentBytes + characterBytes > 75 && current) {
      output += `${current}\r\n `
      current = character
      currentBytes = 1 + characterBytes
    } else {
      current += character
      currentBytes += characterBytes
    }
  }
  return output + current
}

function isValidVCardPhone(value: string): boolean {
  if (value.length > 40 || value !== value.trim()) return false
  const token = String.raw`(?:\d+|\(\d+\))`
  const separator = String.raw`(?: +(?:[.-] *)?|[.-] *)`
  const pattern = new RegExp(`^\\+?${token}(?:${separator}${token})*$`, 'u')
  return pattern.test(value) && (!value.startsWith('+') || /^\+\d/u.test(value))
}

export function buildVCardPayload(fields: VCardFields): PayloadBuildResult {
  const errors: Record<string, string> = {}
  if (!fields.fullName.trim()) errors.fullName = 'Enter the contact’s full name.'

  const textEntries: Array<[keyof VCardFields, string]> = [
    ['fullName', fields.fullName], ['firstName', fields.firstName], ['lastName', fields.lastName], ['organization', fields.organization],
  ]
  for (const [field, value] of textEntries) {
    if (hasForbiddenControl(value, true)) errors[field] = 'Remove unsupported control characters.'
  }
  const unicodeEntries: Array<[keyof VCardFields, string]> = [
    ['fullName', fields.fullName], ['firstName', fields.firstName], ['lastName', fields.lastName],
    ['organization', fields.organization], ['phone', fields.phone], ['email', fields.email], ['url', fields.url],
  ]
  for (const [field, value] of unicodeEntries) {
    if (hasMalformedUnicode(value)) errors[field] = 'Use valid Unicode characters.'
  }
  if (fields.phone && !errors.phone && !isValidVCardPhone(fields.phone)) errors.phone = 'Use digits and common phone punctuation only.'
  if (fields.email && !isValidEmailAddress(fields.email)) errors.email = 'Enter one valid email address.'
  if (fields.url && !errors.url) {
    const urlResult = buildUrlPayload({ url: fields.url })
    if (!urlResult.valid) errors.url = 'Enter a complete http:// or https:// web address.'
  }
  if (Object.keys(errors).length) return failure(errors)

  const structuredName = fields.firstName || fields.lastName
    ? `${escapeVCardText(fields.lastName)};${escapeVCardText(fields.firstName)};;;`
    : `;${escapeVCardText(fields.fullName)};;;`
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(fields.fullName)}`,
    `N:${structuredName}`,
  ]
  if (fields.organization) lines.push(`ORG:${escapeVCardText(fields.organization)}`)
  if (fields.phone) lines.push(`TEL;TYPE=CELL:${fields.phone}`)
  if (fields.email) lines.push(`EMAIL;TYPE=INTERNET:${fields.email}`)
  if (fields.url) lines.push(`URL:${fields.url}`)
  lines.push('END:VCARD')

  return success(`${lines.map(foldLine).join('\r\n')}\r\n`)
}
