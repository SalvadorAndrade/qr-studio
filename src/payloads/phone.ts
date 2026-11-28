import { failure, success } from './shared'
import type { PayloadBuildResult, PhoneFields } from './types'

const E164_CANONICAL = /^\+[1-9]\d{1,14}$/u

export function buildPhonePayload(fields: PhoneFields): PayloadBuildResult {
  if (!E164_CANONICAL.test(fields.phone)) {
    return failure({ phone: 'Use + followed by 2–15 digits, with no spaces or punctuation.' })
  }
  return success(`tel:${fields.phone}`)
}
