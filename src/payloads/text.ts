import { failure, hasMalformedUnicode, success } from './shared'
import type { PayloadBuildResult, TextFields } from './types'

export function buildTextPayload(fields: TextFields): PayloadBuildResult {
  if (!fields.text.trim()) return failure({ text: 'Enter some text to create a QR code.' })
  if (hasMalformedUnicode(fields.text)) return failure({ text: 'Use valid Unicode characters in the text.' })
  return success(fields.text)
}
