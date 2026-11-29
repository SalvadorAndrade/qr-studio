import { encodeUriComponent, failure, hasForbiddenControl, hasMalformedUnicode, isValidEmailAddress, normalizeCrLf, success } from './shared'
import type { EmailFields, PayloadBuildResult } from './types'

export function buildEmailPayload(fields: EmailFields): PayloadBuildResult {
  const errors: Record<string, string> = {}
  if (!isValidEmailAddress(fields.recipient)) errors.recipient = 'Enter one valid email address using an ASCII or punycode domain.'
  if (hasMalformedUnicode(fields.recipient)) errors.recipient = 'Use valid Unicode characters in the address.'
  if (hasMalformedUnicode(fields.subject)) errors.subject = 'Use valid Unicode characters in the subject.'
  if (hasMalformedUnicode(fields.body)) errors.body = 'Use valid Unicode characters in the message.'
  if (hasForbiddenControl(fields.subject)) errors.subject = 'Remove control characters and keep the subject on one line.'
  if (hasForbiddenControl(fields.body, true)) errors.body = 'Remove unsupported control characters from the message.'
  if (Object.keys(errors).length) return failure(errors)

  // RFC 6068 treats the recipient separately from the query fields. Encoding
  // its local part prevents address punctuation from becoming URI delimiters.
  const separator = fields.recipient.lastIndexOf('@')
  const recipient = `${encodeUriComponent(fields.recipient.slice(0, separator))}@${fields.recipient.slice(separator + 1)}`
  const headers: string[] = []
  if (fields.subject) headers.push(`subject=${encodeUriComponent(fields.subject)}`)
  if (fields.body) headers.push(`body=${encodeUriComponent(normalizeCrLf(fields.body))}`)
  return success(`mailto:${recipient}${headers.length ? `?${headers.join('&')}` : ''}`)
}
