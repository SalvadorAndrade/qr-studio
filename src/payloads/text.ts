import { failure, success } from './shared'
import type { PayloadBuildResult, TextFields } from './types'

export function buildTextPayload(fields: TextFields): PayloadBuildResult {
  if (!fields.text.trim()) return failure({ text: 'Enter some text to create a QR code.' })
  return success(fields.text)
}
