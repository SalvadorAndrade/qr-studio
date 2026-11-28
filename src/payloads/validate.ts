export type PayloadValidation =
  | { valid: true; payload: string }
  | { valid: false; message: string }

export function validateUrlPayload(value: string): PayloadValidation {
  if (!value) return { valid: false, message: 'Enter a website address to create a QR code.' }
  // Control characters must never enter a navigable URL payload.
  // eslint-disable-next-line no-control-regex
  if (value !== value.trim() || /[\u0000-\u0020\u007f]/u.test(value)) {
    return { valid: false, message: 'Remove spaces and control characters from the address.' }
  }
  const authority = /^https?:\/\/([^/?#]+)/iu.exec(value)?.[1]
  if (!authority) {
    return { valid: false, message: 'Use a complete http:// or https:// website address.' }
  }
  try {
    const parsed = new URL(value)
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || value.includes('\\')) {
      return { valid: false, message: 'Use a complete http:// or https:// website address.' }
    }
  } catch {
    return { valid: false, message: 'Use a complete http:// or https:// website address.' }
  }
  return { valid: true, payload: value }
}

export function validateTextPayload(value: string): PayloadValidation {
  if (!value.trim()) return { valid: false, message: 'Enter some text to create a QR code.' }
  return { valid: true, payload: value }
}
