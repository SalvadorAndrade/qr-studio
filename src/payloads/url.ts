import { failure, hasMalformedUnicode, success } from './shared'
import type { PayloadBuildResult, UrlFields } from './types'

export function buildUrlPayload(fields: UrlFields): PayloadBuildResult {
  const value = fields.url
  if (!value) return failure({ url: 'Enter a website address to create a QR code.' })
  if (hasMalformedUnicode(value)) return failure({ url: 'Use valid Unicode characters in the address.' })
  // Control characters and whitespace must never enter a navigable URL payload.
  // eslint-disable-next-line no-control-regex
  if (value !== value.trim() || /[\u0000-\u0020\u007f]/u.test(value)) {
    return failure({ url: 'Remove spaces and control characters from the address.' })
  }
  const authority = /^https?:\/\/([^/?#]+)/iu.exec(value)?.[1]
  if (!authority) return failure({ url: 'Use a complete http:// or https:// website address.' })

  try {
    const parsed = new URL(value)
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || value.includes('\\')) {
      return failure({ url: 'Use a complete http:// or https:// website address.' })
    }
  } catch {
    return failure({ url: 'Use a complete http:// or https:// website address.' })
  }
  return success(value)
}
